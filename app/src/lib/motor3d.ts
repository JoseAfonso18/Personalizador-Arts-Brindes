// Ponte com o motor 3D (public/provador3d, mesma origem): o iframe expõe window.artsMotor.
import { useEffect, useState, type RefObject } from 'react'

export type CorMotor = { nome: string; hex: string; inox?: boolean }

export type MedidasMotor = {
  aviso: string
  tom: 'ok' | 'alerta' | 'erro' | 'neutro'
  semRotativoAte: number
  lines: string[]
  h: number
  lenMm: number
  blockH: number
  d: number
  deg: number
  rotary: boolean
  logo: { w: number; h: number; d: number; side: string; fromBase: number } | null
}

export type EstadoMotor = {
  produto: string
  cor: CorMotor
  fonte: number
  linha1: string
  linha2: string
  altura: number
  posicao: number
  largura: number | null
  logo: boolean
  logoLargura: number
  logoAltura: number
  logoPosicao: number
  logoLado: number
  logoInverter: boolean
  alturaMax: number
  logoLarguraMax: number
  medidas: MedidasMotor | null
}

export type MudancaMotor = Partial<Omit<EstadoMotor, 'cor' | 'logo' | 'medidas' | 'alturaMax' | 'logoLarguraMax'>> & { cor?: Partial<CorMotor> & { nome: string } }

export type Motor = {
  PRODUTOS: { id: string; nome: string; sub: string }[]
  CORES: CorMotor[]
  FONTES: { nome: string; familia: string; peso: number }[]
  estado: () => EstadoMotor
  ouvir: (fn: (e: EstadoMotor) => void) => () => void
  definir: (m: MudancaMotor) => void
  importarLogo: (url: string) => Promise<void>
  tirarLogo: () => void
  vista: (graus: number) => void
  girar: (sim: boolean) => void
  salvar: () => Promise<{ hash: string; titulo: string; desc: string; produto: string; cor: string; medidas: string }>
}

/** Espera o motor do iframe ficar pronto e acompanha o estado dele. */
export function useMotor(ref: RefObject<HTMLIFrameElement | null>) {
  const [motor, setMotor] = useState<Motor | null>(null)
  const [estado, setEstado] = useState<EstadoMotor | null>(null)

  useEffect(() => {
    let parar: (() => void) | undefined
    let vivo = true
    const tentar = () => {
      const m = (ref.current?.contentWindow as (Window & { artsMotor?: Motor }) | null)?.artsMotor
      if (!m || !vivo) return false
      parar?.()
      setMotor(m)
      parar = m.ouvir((e) => vivo && setEstado(e))
      return true
    }
    const aoMensagem = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === ref.current?.contentWindow && (e.data as { tipo?: string })?.tipo === 'arts-motor-pronto') tentar()
    }
    window.addEventListener('message', aoMensagem)
    tentar()
    return () => {
      vivo = false
      parar?.()
      window.removeEventListener('message', aoMensagem)
    }
  }, [ref])

  return { motor, estado }
}

const FONTES_URL =
  'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Dancing+Script:wght@600&family=Allura&family=Satisfy&family=Cinzel:wght@600&family=Playfair+Display:wght@600&family=Bebas+Neue&family=Oswald:wght@500&family=Montserrat:wght@600&family=Righteous&family=Lobster&family=Pacifico&display=swap'

/** Carrega no sistema as fontes da gravação, para os botões de fonte mostrarem o desenho de cada uma. */
export function carregarFontesGravacao() {
  if (document.getElementById('fontes-gravacao')) return
  const l = document.createElement('link')
  l.id = 'fontes-gravacao'
  l.rel = 'stylesheet'
  l.href = FONTES_URL
  document.head.appendChild(l)
}

export const fmtMm = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR')
