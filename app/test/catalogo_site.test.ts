import { beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { comoUsuario, criarBanco } from './banco'

let db: PGlite

async function salvar(p: object) {
  return comoUsuario(db, async () => {
    const r = await db.query<{ id: string }>(`select salvar_produto($1::jsonb) as id`, [JSON.stringify(p)])
    return r.rows[0].id
  })
}
async function catalogoComoVisitante() {
  await db.exec(`set role anon`)
  try {
    const r = await db.query<{ c: Record<string, unknown>[] }>(`select catalogo_publico() as c`)
    return r.rows[0].c
  } finally {
    await db.exec(`reset role`)
  }
}

const copo = {
  nome: 'Copo Stanley 473 ml',
  nome_site: 'Copo Térmico 473 ml',
  tipo: 'produto',
  categoria: 'copos_garrafas',
  mostrar_site: true,
  descricao_site: 'Mantém gelado por horas.',
  medidas: '473 ml · Ø 72–86 mm',
  observacao: 'fornecedor X, custo 40',
  faixas: [{ qtd_min: 1, qtd_max: null, preco: 150 }],
  variacoes: [
    { nome: 'Preto', estoque: 5, estoque_minimo: 2, cor_hex: '#111111' },
    { nome: 'Rosa', estoque: 0, estoque_minimo: 0, ativo: false },
  ],
}

beforeEach(async () => {
  db = await criarBanco()
})

describe('catálogo do site', () => {
  it('visitante vê só o que pode: nome do site, cores ativas e fotos, sem preço, estoque nem observação', async () => {
    const id = await salvar(copo)
    await comoUsuario(db, () => db.query(`insert into produto_fotos (produto_id, caminho, ordem) values ($1, 'b.jpg', 2), ($1, 'a.jpg', 1)`, [id]))
    const c = await catalogoComoVisitante()
    expect(c).toHaveLength(1)
    expect(c[0]).toEqual({
      slug: 'copo-termico-473-ml',
      nome: 'Copo Térmico 473 ml',
      categoria: 'copos_garrafas',
      descricao: 'Mantém gelado por horas.',
      medidas: '473 ml · Ø 72–86 mm',
      cores: [{ nome: 'Preto', hex: '#111111' }],
      fotos: ['a.jpg', 'b.jpg'],
    })
    expect(JSON.stringify(c)).not.toMatch(/150|fornecedor|Stanley|estoque/)
  })

  it('não mostra produto desmarcado, inativo ou serviço', async () => {
    await salvar({ ...copo, nome: 'A', nome_site: '', mostrar_site: false })
    await salvar({ ...copo, nome: 'B', nome_site: '', ativo: false })
    await salvar({ nome: 'Gravação a laser', tipo: 'servico_gravacao', mostrar_site: true, categoria: 'outros', faixas: [] })
    expect(await catalogoComoVisitante()).toEqual([])
  })

  it('mostrar no site exige categoria', async () => {
    await expect(salvar({ ...copo, categoria: null })).rejects.toThrow(/site_precisa_categoria/)
  })

  it('cria endereço sem acento e único', async () => {
    const a = await salvar({ ...copo, nome: 'Caneca Térmica', nome_site: '' })
    const b = await salvar({ ...copo, nome: 'Caneca térmica!', nome_site: '' })
    const r = await db.query<{ id: string; slug: string }>(`select id, slug from produtos`)
    const slug = (id: string) => r.rows.find((x) => x.id === id)!.slug
    expect(slug(a)).toBe('caneca-termica')
    expect(slug(b)).toBe('caneca-termica-2')
    // editar sem mudar o nome mantém o endereço
    await salvar({ ...copo, id: a, nome: 'Caneca Térmica', nome_site: '', medidas: '710 ml' })
    const depois = await db.query<{ slug: string }>(`select slug from produtos where id = $1`, [a])
    expect(depois.rows[0].slug).toBe('caneca-termica')
  })

  it('guarda a cor em hex e recusa valor inválido', async () => {
    const id = await salvar(copo)
    const r = await db.query<{ cor_hex: string }>(`select cor_hex from variacoes where produto_id = $1 and nome = 'Preto'`, [id])
    expect(r.rows[0].cor_hex).toBe('#111111')
    await expect(salvar({ ...copo, nome: 'X', nome_site: '', variacoes: [{ nome: 'Azul', cor_hex: 'azul' }] })).rejects.toThrow()
  })

  it('visitante não lê as tabelas direto', async () => {
    await salvar(copo)
    await db.exec(`set role anon`)
    try {
      const r = await db.query(`select * from produtos`).catch((e: Error) => e)
      expect(r instanceof Error || (r as { rows: unknown[] }).rows.length === 0).toBe(true)
    } finally {
      await db.exec(`reset role`)
    }
  })
})
