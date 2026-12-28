-- 0014 — Catálogo do site: categoria, nome/descrição/medidas para o site, fotos públicas,
-- cor da bolinha (hex) e a chave "mostrar no site". O site lê só por catalogo_publico().

alter table public.produtos
  add column if not exists categoria text
    check (categoria in ('copos_garrafas', 'canecas', 'canetas', 'chaveiros_abridores', 'canivetes_facas', 'outros')),
  add column if not exists mostrar_site boolean not null default false,
  add column if not exists nome_site text,
  add column if not exists descricao_site text,
  add column if not exists medidas text,
  add column if not exists slug text;

alter table public.produtos drop constraint if exists site_precisa_categoria;
alter table public.produtos add constraint site_precisa_categoria
  check (not mostrar_site or (categoria is not null and tipo = 'produto'));

create unique index if not exists produtos_slug on public.produtos (slug) where slug is not null;

alter table public.variacoes
  add column if not exists cor_hex text check (cor_hex is null or cor_hex ~ '^#[0-9A-Fa-f]{6}$');

-- Endereço amigável do produto no site: "copo-termico-473-ml" (sem acento, único)
create or replace function public.gerar_slug(t text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(
    lower(translate(coalesce(t, ''),
      'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
      'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')),
    '[^a-z0-9]+', '-', 'g'))
$$;

create or replace function public.produto_slug()
returns trigger language plpgsql set search_path = public as $$
declare
  base text := nullif(gerar_slug(coalesce(nullif(trim(new.nome_site), ''), new.nome)), '');
  candidato text;
  n int := 1;
begin
  if base is null then
    new.slug := null;
    return new;
  end if;
  candidato := base;
  while exists (select 1 from produtos where slug = candidato and id <> new.id) loop
    n := n + 1;
    candidato := base || '-' || n;
  end loop;
  new.slug := candidato;
  return new;
end $$;

drop trigger if exists produto_slug on public.produtos;
create trigger produto_slug before insert or update of nome, nome_site on public.produtos
  for each row execute function public.produto_slug();
revoke all on function public.produto_slug() from public, anon, authenticated;

update public.produtos set nome = nome where slug is null;

-- Fotos: pasta pública (o site mostra sem login); só quem está logado envia/apaga
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true;

drop policy if exists "produtos: logados enviam" on storage.objects;
create policy "produtos: logados enviam" on storage.objects for insert to authenticated with check (bucket_id = 'produtos');
drop policy if exists "produtos: logados apagam" on storage.objects;
create policy "produtos: logados apagam" on storage.objects for delete to authenticated using (bucket_id = 'produtos');

create table if not exists public.produto_fotos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos (id) on delete cascade,
  caminho text not null,
  ordem integer not null default 0,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
create index if not exists produto_fotos_produto on public.produto_fotos (produto_id, ordem);

drop trigger if exists auditoria on public.produto_fotos;
create trigger auditoria before insert or update on public.produto_fotos
  for each row execute function public.preencher_auditoria();

alter table public.produto_fotos enable row level security;
drop policy if exists "logados: tudo" on public.produto_fotos;
create policy "logados: tudo" on public.produto_fotos for all to authenticated using (true) with check (true);

-- salvar_produto passa a gravar os campos do site e a cor (hex)
create or replace function public.salvar_produto(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
  v_tipo text := coalesce(p ->> 'tipo', 'produto');
  v_variacoes jsonb := coalesce(p -> 'variacoes', '[]'::jsonb);
  v_site boolean := coalesce((p ->> 'mostrar_site')::boolean, false) and coalesce(p ->> 'tipo', 'produto') = 'produto';
begin
  if p ->> 'id' is null then
    insert into produtos (nome, tipo, ativo, observacao, categoria, mostrar_site, nome_site, descricao_site, medidas)
    values (trim(p ->> 'nome'), v_tipo, coalesce((p ->> 'ativo')::boolean, true), nullif(trim(p ->> 'observacao'), ''),
            nullif(p ->> 'categoria', ''), v_site, nullif(trim(p ->> 'nome_site'), ''), nullif(trim(p ->> 'descricao_site'), ''),
            nullif(trim(p ->> 'medidas'), ''))
    returning id into v_id;
  else
    v_id := (p ->> 'id')::uuid;
    if v_tipo <> 'produto' then
      delete from variacoes where produto_id = v_id;
    end if;
    update produtos
       set nome = trim(p ->> 'nome'),
           tipo = v_tipo,
           ativo = coalesce((p ->> 'ativo')::boolean, true),
           observacao = nullif(trim(p ->> 'observacao'), ''),
           categoria = nullif(p ->> 'categoria', ''),
           mostrar_site = v_site,
           nome_site = nullif(trim(p ->> 'nome_site'), ''),
           descricao_site = nullif(trim(p ->> 'descricao_site'), ''),
           medidas = nullif(trim(p ->> 'medidas'), '')
     where id = v_id;
    if not found then
      raise exception 'Produto não encontrado';
    end if;
  end if;

  delete from faixas_preco where produto_id = v_id;
  insert into faixas_preco (produto_id, qtd_min, qtd_max, preco)
  select v_id, (f ->> 'qtd_min')::int, nullif(f ->> 'qtd_max', '')::int, (f ->> 'preco')::numeric
  from jsonb_array_elements(coalesce(p -> 'faixas', '[]'::jsonb)) f;

  if v_tipo = 'produto' then
    delete from variacoes
     where produto_id = v_id
       and id not in (select (v ->> 'id')::uuid from jsonb_array_elements(v_variacoes) v where v ->> 'id' is not null);

    update variacoes t
       set nome = trim(v ->> 'nome'),
           acrescimo = coalesce((v ->> 'acrescimo')::numeric, 0),
           estoque = coalesce((v ->> 'estoque')::int, 0),
           estoque_minimo = coalesce((v ->> 'estoque_minimo')::int, 0),
           ativo = coalesce((v ->> 'ativo')::boolean, true),
           cor_hex = nullif(v ->> 'cor_hex', '')
      from jsonb_array_elements(v_variacoes) v
     where v ->> 'id' is not null and t.id = (v ->> 'id')::uuid and t.produto_id = v_id;

    insert into variacoes (produto_id, nome, acrescimo, estoque, estoque_minimo, ativo, cor_hex)
    select v_id, trim(v ->> 'nome'), coalesce((v ->> 'acrescimo')::numeric, 0), coalesce((v ->> 'estoque')::int, 0),
           coalesce((v ->> 'estoque_minimo')::int, 0), coalesce((v ->> 'ativo')::boolean, true), nullif(v ->> 'cor_hex', '')
    from jsonb_array_elements(v_variacoes) v
    where v ->> 'id' is null;
  end if;

  return v_id;
end $$;

-- O que o site pode ver: só produtos ativos marcados, sem preço, estoque nem observação
create or replace function public.catalogo_publico()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(item order by item ->> 'categoria', item ->> 'nome'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'slug', p.slug,
      'nome', coalesce(p.nome_site, p.nome),
      'categoria', p.categoria,
      'descricao', p.descricao_site,
      'medidas', p.medidas,
      'cores', coalesce((select jsonb_agg(jsonb_build_object('nome', v.nome, 'hex', v.cor_hex) order by v.nome)
                         from variacoes v where v.produto_id = p.id and v.ativo), '[]'::jsonb),
      'fotos', coalesce((select jsonb_agg(f.caminho order by f.ordem, f.created_at)
                         from produto_fotos f where f.produto_id = p.id), '[]'::jsonb)
    ) as item
    from produtos p
    where p.ativo and p.mostrar_site and p.tipo = 'produto'
  ) x
$$;
revoke all on function public.catalogo_publico() from public;
grant execute on function public.catalogo_publico() to anon, authenticated;
