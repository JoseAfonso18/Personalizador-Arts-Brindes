import { beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { comoUsuario, criarBanco } from './banco'

let db: PGlite

async function comoVisitante<T>(fn: () => Promise<T>) {
  await db.exec(`set role anon`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role`)
  }
}

beforeEach(async () => {
  db = await criarBanco()
})

describe('trabalhos feitos', () => {
  it('site vê só foto e legenda dos publicados, na ordem escolhida', async () => {
    await comoUsuario(db, () =>
      db.exec(`insert into trabalhos (foto, legenda, ordem, publicado) values
        ('b.jpg', 'Copos da formatura', 2, true),
        ('a.jpg', 'Canetas da empresa X', 1, true),
        ('c.jpg', 'Escondido', 0, false)`),
    )
    const r = await comoVisitante(() => db.query<{ p: unknown }>(`select portfolio_publico() as p`))
    expect(r.rows[0].p).toEqual([
      { foto: 'a.jpg', legenda: 'Canetas da empresa X' },
      { foto: 'b.jpg', legenda: 'Copos da formatura' },
    ])
  })

  it('visitante não lê a tabela direto', async () => {
    await comoUsuario(db, () => db.exec(`insert into trabalhos (foto) values ('a.jpg')`))
    const r = await comoVisitante(() => db.query(`select * from trabalhos`).catch((e: Error) => e))
    expect(r instanceof Error || (r as { rows: unknown[] }).rows.length === 0).toBe(true)
  })

  it('legenda curta (até 140 letras)', async () => {
    await expect(comoUsuario(db, () => db.query(`insert into trabalhos (foto, legenda) values ('a.jpg', $1)`, ['x'.repeat(141)]))).rejects.toThrow()
  })

  it('sem nada publicado devolve lista vazia', async () => {
    const r = await comoVisitante(() => db.query<{ p: unknown }>(`select portfolio_publico() as p`))
    expect(r.rows[0].p).toEqual([])
  })
})
