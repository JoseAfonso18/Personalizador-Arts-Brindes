import { describe, expect, it } from 'vitest'
import { linhasMedidas, lerMockup, modeloDoProduto, textoInicial, urlMotor } from '@/lib/mockup'

describe('mockup 3D', () => {
  it('escolhe o modelo pelo nome do produto', () => {
    expect(modeloDoProduto('Copo Stanley 473 ml')).toBe('copo')
    expect(modeloDoProduto('Caneca Térmica 709ml')).toBe('caneca')
    expect(modeloDoProduto('Garrafa Inox 1L')).toBe('garrafa')
    expect(modeloDoProduto('Garrafa slim 500 ml')).toBe('slim')
    expect(modeloDoProduto(null)).toBe('copo')
  })
  it('usa só a primeira linha curta como texto', () => {
    expect(textoInicial('Maria Eduarda\nlogo atrás')).toBe('Maria Eduarda')
    expect(textoInicial('x'.repeat(41))).toBeUndefined()
    expect(textoInicial('')).toBeUndefined()
  })
  it('monta o endereço do motor, com ou sem mockup', () => {
    expect(urlMotor()).toBe('/provador3d/index.html?motor=1')
    expect(urlMotor({ hash: '#p=zABC', titulo: 'Copo', desc: 'logo' })).toBe('/provador3d/index.html?motor=1#p=zABC')
  })
  it('só aceita mockup válido e guarda as medidas', () => {
    expect(lerMockup(null)).toBeNull()
    expect(lerMockup({ hash: 'qualquer' })).toBeNull()
    expect(lerMockup({ hash: '#p=z1', titulo: 'T' })?.titulo).toBe('T')
    expect(lerMockup({ hash: '#p=z1', medidas: 'Altura da letra: 10 mm' })?.medidas).toBe('Altura da letra: 10 mm')
    expect(lerMockup({ hash: '#p=z1', medidas: '  ' })?.medidas).toBeUndefined()
  })
  it('separa as medidas em rótulo e valor', () => {
    expect(linhasMedidas('Produto: Copo (Preto)\nAltura da letra: 10 mm · comprimento 52 mm\n')).toEqual([
      { rotulo: 'Produto', valor: 'Copo (Preto)' },
      { rotulo: 'Altura da letra', valor: '10 mm · comprimento 52 mm' },
    ])
    expect(linhasMedidas(undefined)).toEqual([])
  })
})
