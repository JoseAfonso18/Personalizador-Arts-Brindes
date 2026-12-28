-- 0015 — Trabalhos feitos (portfólio): fotos publicadas pela loja e mostradas no site.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true;

drop policy if exists "portfolio: logados enviam" on storage.objects;
create policy "portfolio: logados enviam" on storage.objects for insert to authenticated with check (bucket_id = 'portfolio');
drop policy if exists "portfolio: logados apagam" on storage.objects;
create policy "portfolio: logados apagam" on storage.objects for delete to authenticated using (bucket_id = 'portfolio');

create table if not exists public.trabalhos (
  id uuid primary key default gen_random_uuid(),
  foto text not null,
  legenda text check (legenda is null or char_length(legenda) <= 140),
  publicado boolean not null default true,
  ordem integer not null default 0,
  pedido_id uuid references public.pedidos (id) on delete set null,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
create index if not exists trabalhos_ordem on public.trabalhos (publicado, ordem, created_at desc);

drop trigger if exists auditoria on public.trabalhos;
create trigger auditoria before insert or update on public.trabalhos
  for each row execute function public.preencher_auditoria();

alter table public.trabalhos enable row level security;
drop policy if exists "logados: tudo" on public.trabalhos;
create policy "logados: tudo" on public.trabalhos for all to authenticated using (true) with check (true);

-- O que o site vê: só foto e legenda dos publicados (nada do pedido nem do cliente)
create or replace function public.portfolio_publico()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('foto', t.foto, 'legenda', t.legenda) order by t.ordem, t.created_at desc), '[]'::jsonb)
  from (select * from trabalhos where publicado order by ordem, created_at desc limit 48) t
$$;
revoke all on function public.portfolio_publico() from public;
grant execute on function public.portfolio_publico() to anon, authenticated;
