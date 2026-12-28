// Mockup 3D do item: guardado em orcamento_itens.mockup / pedido_itens.mockup (jsonb).
// O desenho fica todo no `hash` (#p=...), o mesmo formato do link do Personalizador.

export type Mockup = {
  hash: string
  titulo: string
  desc: string
  produto?: string
  cor?: string
  /** Medidas para o EzCad (altura da letra, comprimento, diâmetro, rotativo, logo) */
  medidas?: string
}

export const CAMINHO_MOTOR = '/provador3d/index.html'

export function lerMockup(m: unknown): Mockup | null {
  if (!m || typeof m !== 'object') return null
  const o = m as Record<string, unknown>
  if (typeof o.hash !== 'string' || !o.hash.startsWith('#p=')) return null
  return {
    hash: o.hash,
    titulo: typeof o.titulo === 'string' ? o.titulo : 'Mockup 3D',
    desc: typeof o.desc === 'string' ? o.desc : '',
    produto: typeof o.produto === 'string' ? o.produto : undefined,
    cor: typeof o.cor === 'string' ? o.cor : undefined,
    medidas: typeof o.medidas === 'string' && o.medidas.trim() ? o.medidas : undefined,
  }
}

/** Qual modelo 3D usar para um produto do cadastro (pelo nome). */
export function modeloDoProduto(nome: string | null | undefined): string {
  const n = (nome ?? '').toLowerCase()
  if (n.includes('caneca')) return 'caneca'
  if (n.includes('garrafa') || n.includes('squeeze')) return /500|slim/.test(n) ? 'slim' : 'garrafa'
  return 'copo'
}

/** Primeira linha curta do "o que gravar" vira o texto inicial do provador. */
export function textoInicial(detalhe: string | null | undefined): string | undefined {
  const linha = (detalhe ?? '').split('\n')[0].trim()
  return linha && linha.length <= 40 ? linha : undefined
}

/** Endereço do motor 3D (só a peça, sem botões). Com mockup, já abre com ele. */
export function urlMotor(mockup?: Mockup | null): string {
  return `${CAMINHO_MOTOR}?motor=1${mockup?.hash ?? ''}`
}

/** Medidas em linhas "Rótulo: valor", para mostrar em lista. */
export function linhasMedidas(medidas: string | undefined): { rotulo: string; valor: string }[] {
  return (medidas ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(':')
      return i === -1 ? { rotulo: '', valor: l } : { rotulo: l.slice(0, i).trim(), valor: l.slice(i + 1).trim() }
    })
}
