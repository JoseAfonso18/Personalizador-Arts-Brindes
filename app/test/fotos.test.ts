import { describe, expect, it } from 'vitest'
import { tamanhoReduzido } from '@/lib/fotos'

describe('fotos dos produtos', () => {
  it('reduz a foto do celular para no máximo 1600 px, mantendo a proporção', () => {
    expect(tamanhoReduzido(4000, 3000)).toEqual({ largura: 1600, altura: 1200 })
    expect(tamanhoReduzido(3000, 4000)).toEqual({ largura: 1200, altura: 1600 })
  })
  it('não aumenta foto pequena', () => {
    expect(tamanhoReduzido(800, 600)).toEqual({ largura: 800, altura: 600 })
  })
})
