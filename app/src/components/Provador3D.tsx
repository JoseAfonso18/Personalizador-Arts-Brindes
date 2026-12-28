import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Box, Check, ImagePlus, Info, Loader2, Minus, Plus, RotateCw, Ruler, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { linhasMedidas, urlMotor, type Mockup } from '@/lib/mockup'
import { carregarFontesGravacao, fmtMm, useMotor, type EstadoMotor, type Motor, type MudancaMotor } from '@/lib/motor3d'
import { cn } from '@/lib/utils'

/** Onde a peça aparece: o motor 3D sem botões, sobre um fundo do próprio sistema (claro ou escuro). */
function Palco({
  mockup,
  className,
  children,
  aoCarregar,
}: {
  mockup?: Mockup | null
  className?: string
  children?: (m: { motor: Motor | null; estado: EstadoMotor | null }) => ReactNode
  aoCarregar?: (m: Motor) => void
}) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [src] = useState(() => urlMotor(mockup))
  const { motor, estado } = useMotor(ref)
  const avisado = useRef(false)
  useEffect(() => {
    if (motor && !avisado.current) {
      avisado.current = true
      aoCarregar?.(motor)
    }
  }, [motor, aoCarregar])
  return (
    <div className={cn('relative overflow-hidden bg-[radial-gradient(120%_90%_at_50%_35%,var(--card)_0%,var(--muted)_75%)]', className)}>
      {!motor && (
        <div className="absolute inset-0 grid place-items-center">
          <Loader2 className="text-primary size-7 animate-spin" />
        </div>
      )}
      {/* colorScheme igual dos dois lados: senão o navegador pinta um fundo opaco atrás do iframe no tema escuro */}
      <iframe
        ref={ref}
        src={src}
        title="Peça em 3D"
        style={{ colorScheme: 'normal' }}
        className={cn('size-full border-0 transition-opacity', motor ? 'opacity-100' : 'opacity-0')}
      />
      {children?.({ motor, estado })}
    </div>
  )
}

const VISTAS = [
  { graus: 0, texto: 'Frente' },
  { graus: 90, texto: 'Lado' },
  { graus: 180, texto: 'Costas' },
]

function Vistas({ motor }: { motor: Motor | null }) {
  const [girando, setGirando] = useState(false)
  if (!motor) return null
  return (
    <div className="absolute inset-x-0 bottom-3 flex justify-center">
      <div className="bg-card/90 shadow-subtle flex gap-0.5 rounded-full border p-1 backdrop-blur">
        {VISTAS.map((v) => (
          <button
            key={v.graus}
            type="button"
            onClick={() => {
              setGirando(false)
              motor.girar(false)
              motor.vista(v.graus)
            }}
            className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-full px-3 py-1 text-xs font-medium"
          >
            {v.texto}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={girando}
          onClick={() => {
            motor.girar(!girando)
            setGirando(!girando)
          }}
          className={cn('flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium', girando ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}
        >
          <RotateCw className="size-3" /> Girar
        </button>
      </div>
    </div>
  )
}

/** Tela cheia para montar ou ajustar o mockup de um item do orçamento. */
export function Provador3DModal({
  titulo,
  produto,
  cor,
  texto,
  mockup,
  onSalvar,
  onFechar,
}: {
  titulo: string
  produto?: string
  cor?: { nome: string; hex?: string | null }
  texto?: string
  mockup?: Mockup | null
  onSalvar: (m: Mockup) => void
  onFechar: () => void
}) {
  const [salvando, setSalvando] = useState(false)
  const [motorPronto, setMotorPronto] = useState<Motor | null>(null)

  useEffect(() => {
    carregarFontesGravacao()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', esc)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = antes
    }
  }, [onFechar])

  // Mockup novo: começa com o produto, a cor e o texto do item
  const [inicial] = useState(() => (m: Motor) => {
    setMotorPronto(m)
    if (mockup) return
    const mud: MudancaMotor = {}
    if (produto) mud.produto = produto
    if (cor) mud.cor = { nome: cor.nome, ...(cor.hex ? { hex: cor.hex } : {}) }
    mud.linha1 = texto ?? ''
    mud.linha2 = ''
    m.definir(mud)
  })

  async function salvar() {
    if (!motorPronto) return
    setSalvando(true)
    try {
      onSalvar(await motorPronto.salvar())
    } finally {
      setSalvando(false)
    }
  }

  // vai direto no <body>: dentro do formulário o "fixed" ficaria preso ao layout
  return createPortal(
    <div className="bg-background fixed inset-0 z-[100] flex flex-col" role="dialog" aria-modal="true" aria-label={`Mockup 3D — ${titulo}`}>
      <header className="flex items-center gap-2 border-b px-3 py-2">
        <Box className="text-primary size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">Mockup 3D</p>
          <p className="text-muted-foreground truncate text-xs">{titulo}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={onFechar}>
          <X />
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <Palco mockup={mockup} aoCarregar={inicial} className="h-[42svh] shrink-0 border-b md:h-auto md:flex-1 md:border-r md:border-b-0">
          {({ motor, estado }) => (
            <>
              {estado?.medidas && <Encaixe estado={estado} />}
              <Vistas motor={motor} />
            </>
          )}
        </Palco>
        <PainelControles motor={motorPronto} />
      </div>

      <footer className="flex gap-2 border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:justify-end">
        <Button type="button" variant="outline" className="flex-1 md:flex-none" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="button" className="flex-[2] md:flex-none md:px-8" disabled={!motorPronto || salvando} onClick={salvar}>
          {salvando ? <Loader2 className="animate-spin" /> : <Check />} Salvar mockup
        </Button>
      </footer>
    </div>,
    document.body,
  )
}

/** Etiqueta em cima da peça: cabe ou não cabe. */
function Encaixe({ estado }: { estado: EstadoMotor }) {
  const m = estado.medidas!
  const Icone = m.tom === 'ok' ? Check : m.tom === 'neutro' ? Info : AlertTriangle
  return (
    <div
      className={cn(
        'shadow-subtle absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        m.tom === 'ok' && 'bg-success-soft text-success border-success/30',
        m.tom === 'alerta' && 'bg-warning-soft text-warning border-warning/30',
        m.tom === 'erro' && 'bg-destructive-soft text-destructive border-destructive/30',
        m.tom === 'neutro' && 'bg-card text-muted-foreground',
      )}
      aria-live="polite"
    >
      <Icone className="size-3.5 shrink-0" />
      <span className="truncate">{m.aviso}</span>
    </div>
  )
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b px-4 py-4 last:border-b-0">
      <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">{titulo}</h3>
      {children}
    </section>
  )
}

function Passo({ valor, unidade, onMenos, onMais, rotulo }: { valor: string; unidade: string; onMenos: () => void; onMais: () => void; rotulo: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={rotulo}>
      <Button type="button" variant="outline" size="icon" className="size-9" onClick={onMenos} aria-label={`Diminuir ${rotulo.toLowerCase()}`}>
        <Minus />
      </Button>
      <span className="w-20 text-center text-sm font-semibold tabular-nums">
        {valor} <span className="text-muted-foreground font-normal">{unidade}</span>
      </span>
      <Button type="button" variant="outline" size="icon" className="size-9" onClick={onMais} aria-label={`Aumentar ${rotulo.toLowerCase()}`}>
        <Plus />
      </Button>
    </div>
  )
}

function Faixa({ valor, onChange, rotulo, min = 10, max = 90 }: { valor: number; onChange: (v: number) => void; rotulo: string; min?: number; max?: number }) {
  return (
    <div className="space-y-1">
      <div className="text-muted-foreground flex justify-between text-xs">
        <span>Embaixo</span>
        <span>{rotulo}</span>
        <span>Em cima</span>
      </div>
      <input type="range" min={min} max={max} step={0.5} value={valor} onChange={(e) => onChange(Number(e.target.value))} className="accent-primary w-full" aria-label={rotulo} />
    </div>
  )
}

const LADOS = [
  { graus: 0, texto: 'Frente' },
  { graus: 90, texto: 'Direita' },
  { graus: 180, texto: 'Costas' },
  { graus: -90, texto: 'Esquerda' },
]

function PainelControles({ motor }: { motor: Motor | null }) {
  const [estado, setEstado] = useState<EstadoMotor | null>(null)
  const [erroLogo, setErroLogo] = useState<string | null>(null)
  useEffect(() => (motor ? motor.ouvir(setEstado) : undefined), [motor])

  if (!motor || !estado)
    return (
      <div className="grid flex-1 place-items-center md:w-[380px] md:flex-none">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
      </div>
    )

  const def = (m: MudancaMotor) => motor.definir(m)
  const med = estado.medidas
  const corAtual = motor.CORES.find((c) => c.nome === estado.cor.nome && c.hex.toLowerCase() === estado.cor.hex.toLowerCase())

  async function importar(arquivo: File | undefined) {
    if (!arquivo || !motor) return
    setErroLogo(null)
    const url = URL.createObjectURL(arquivo)
    try {
      await motor.importarLogo(url)
    } catch {
      setErroLogo('Não consegui abrir esse arquivo. Tente PNG, JPG ou SVG.')
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto md:w-[380px] md:flex-none">
      <Secao titulo="Peça">
        <div className="grid grid-cols-2 gap-2">
          {motor.PRODUTOS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => def({ produto: p.id })}
              aria-pressed={estado.produto === p.id}
              className={cn('rounded-lg border p-2.5 text-left', estado.produto === p.id ? 'border-primary bg-primary-soft' : 'hover:bg-accent')}
            >
              <span className={cn('block text-sm font-medium', estado.produto === p.id && 'text-primary-strong')}>{p.nome}</span>
              <span className="text-muted-foreground block text-xs">{p.sub}</span>
            </button>
          ))}
        </div>
        <div className="space-y-2">
          <p className="text-sm">
            Cor: <span className="font-medium">{estado.cor.nome}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {motor.CORES.map((c) => {
              const ativa = corAtual?.nome === c.nome
              return (
                <button
                  key={c.nome}
                  type="button"
                  title={c.nome}
                  aria-label={c.nome}
                  aria-pressed={ativa}
                  onClick={() => def({ cor: c })}
                  className={cn('size-8 rounded-full border-2 p-0.5', ativa ? 'border-primary' : 'border-transparent')}
                >
                  <span
                    className="block size-full rounded-full border border-black/10"
                    style={{ background: c.inox ? 'linear-gradient(135deg,#e6e8eb,#9a9ea5 55%,#d9dbde)' : c.hex }}
                  />
                </button>
              )
            })}
            <label
              title="Outra cor"
              className={cn('relative size-8 cursor-pointer rounded-full border-2 p-0.5', !corAtual ? 'border-primary' : 'border-transparent')}
            >
              <span
                className="block size-full rounded-full border border-black/10"
                style={{ background: !corAtual ? estado.cor.hex : 'conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#6366f1,#d946ef,#f43f5e)' }}
              />
              <input
                type="color"
                className="sr-only"
                aria-label="Outra cor"
                value={/^#[0-9a-f]{6}$/i.test(estado.cor.hex) ? estado.cor.hex : '#888888'}
                onChange={(e) => def({ cor: { nome: corAtual ? 'Personalizada' : estado.cor.nome, hex: e.target.value } })}
              />
            </label>
          </div>
        </div>
      </Secao>

      <Secao titulo="Texto">
        <div className="space-y-2">
          <Input placeholder="Linha 1 (ex.: nome)" value={estado.linha1} onChange={(e) => def({ linha1: e.target.value })} aria-label="Linha 1" />
          <Input placeholder="Linha 2 (opcional)" value={estado.linha2} onChange={(e) => def({ linha2: e.target.value })} aria-label="Linha 2" />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {motor.FONTES.map((f, i) => (
            <button
              key={f.nome}
              type="button"
              title={f.nome}
              aria-label={`Fonte ${f.nome}`}
              aria-pressed={estado.fonte === i}
              onClick={() => def({ fonte: i })}
              className={cn('h-11 truncate rounded-lg border px-1 text-lg leading-none', estado.fonte === i ? 'border-primary bg-primary-soft text-primary-strong' : 'hover:bg-accent')}
              style={{ fontFamily: `${f.familia}, cursive`, fontWeight: f.peso }}
            >
              {(estado.linha1.trim() || 'Maria').slice(0, 10)}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label>Altura da letra</Label>
          <Passo
            rotulo="Altura da letra"
            valor={fmtMm(estado.altura)}
            unidade="mm"
            onMenos={() => def({ altura: estado.altura - 0.5 })}
            onMais={() => def({ altura: Math.min(estado.alturaMax, estado.altura + 0.5) })}
          />
        </div>
        <Faixa rotulo="Posição do texto" valor={estado.posicao} onChange={(v) => def({ posicao: v })} />
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="largura-texto">
            Largura fixa <span className="text-muted-foreground font-normal">(opcional)</span>
          </Label>
          <div className="relative w-28">
            <Input
              id="largura-texto"
              inputMode="decimal"
              className="pr-9"
              placeholder={med?.lines.length ? fmtMm(med.lenMm) : 'auto'}
              key={estado.largura ?? 'auto'}
              defaultValue={estado.largura ? fmtMm(estado.largura) : ''}
              onBlur={(e) => {
                const v = parseFloat(e.target.value.replace(',', '.'))
                def({ largura: e.target.value.trim() && v > 0 ? v : null })
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
            <span className="text-muted-foreground absolute top-1/2 right-3 -translate-y-1/2 text-xs">mm</span>
          </div>
        </div>
      </Secao>

      <Secao titulo="Logo">
        {!estado.logo ? (
          <label className="text-muted-foreground hover:bg-accent hover:text-foreground flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-sm">
            <ImagePlus className="size-4" /> Importar logo (PNG, JPG ou SVG)
            <input type="file" accept="image/*,.svg" className="sr-only" onChange={(e) => (importar(e.target.files?.[0]), (e.target.value = ''))} />
          </label>
        ) : (
          <>
            <div className="flex gap-2">
              <label className="hover:bg-accent flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                <ImagePlus className="size-4" /> Trocar logo
                <input type="file" accept="image/*,.svg" className="sr-only" onChange={(e) => (importar(e.target.files?.[0]), (e.target.value = ''))} />
              </label>
              <Button type="button" variant="outline" onClick={() => motor.tirarLogo()}>
                <Trash2 /> Tirar
              </Button>
            </div>
            <div className="bg-muted grid grid-cols-4 gap-1 rounded-lg p-1">
              {LADOS.map((l) => (
                <button
                  key={l.graus}
                  type="button"
                  aria-pressed={estado.logoLado === l.graus}
                  onClick={() => def({ logoLado: l.graus })}
                  className={cn('rounded-md py-1.5 text-xs font-medium', estado.logoLado === l.graus ? 'bg-card shadow-subtle border' : 'text-muted-foreground')}
                >
                  {l.texto}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label>Largura da logo</Label>
              <Passo
                rotulo="Largura da logo"
                valor={fmtMm(estado.logoLargura)}
                unidade="mm"
                onMenos={() => def({ logoLargura: Math.max(3, estado.logoLargura - 1), logoAltura: Math.max(3, estado.logoAltura * (1 - 1 / estado.logoLargura)) })}
                onMais={() => def({ logoLargura: estado.logoLargura + 1, logoAltura: estado.logoAltura * (1 + 1 / estado.logoLargura) })}
              />
            </div>
            <Faixa rotulo="Posição da logo" valor={estado.logoPosicao} min={2} max={98} onChange={(v) => def({ logoPosicao: v })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-primary size-4" checked={estado.logoInverter} onChange={(e) => def({ logoInverter: e.target.checked })} />
              Inverter (gravar o fundo em vez do desenho)
            </label>
          </>
        )}
        {erroLogo && <p className="text-destructive text-sm">{erroLogo}</p>}
      </Secao>

      {med && (
        <Secao titulo="Medidas para gravar">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Dado rotulo="Texto (C × A)" valor={med.lines.length ? `${fmtMm(med.lenMm)} × ${fmtMm(med.blockH)} mm` : '–'} />
            <Dado rotulo="Diâmetro" valor={`Ø ${fmtMm(med.d)} mm`} />
            <Dado rotulo="Volta ocupada" valor={med.lines.length ? `${Math.round(med.deg)}°` : '–'} />
            <Dado rotulo="Rotativo" valor={!med.lines.length ? '–' : med.rotary ? 'Usar' : `Não precisa (até ~${med.semRotativoAte} mm)`} />
            {med.logo && <Dado rotulo="Logo" valor={`${fmtMm(med.logo.w)} × ${fmtMm(med.logo.h)} mm · ${med.logo.side}`} />}
          </dl>
        </Secao>
      )}
    </div>
  )
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="bg-muted/60 rounded-lg px-3 py-2">
      <dt className="text-muted-foreground text-xs">{rotulo}</dt>
      <dd className="font-medium tabular-nums">{valor}</dd>
    </div>
  )
}

/** Só para girar e ver (link do cliente, pedido). */
export function Visualizador3D({ mockup, className }: { mockup: Mockup; className?: string }) {
  return (
    <Palco mockup={mockup} className={cn('rounded-xl border', className)}>
      {({ motor }) => <Vistas motor={motor} />}
    </Palco>
  )
}

/** Botão "Ver em 3D" que abre a prévia embaixo do item. Com `medidas`, mostra também as medidas para o EzCad. */
export function BotaoVer3D({ mockup, aberto: inicial = false, medidas = false }: { mockup: Mockup; aberto?: boolean; medidas?: boolean }) {
  const [aberto, setAberto] = useState(inicial)
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={aberto ? 'secondary' : 'outline'} onClick={() => setAberto((a) => !a)}>
          <Box /> {aberto ? 'Fechar 3D' : 'Ver em 3D'}
        </Button>
      </div>
      {aberto && (
        <>
          <Visualizador3D mockup={mockup} className="h-80 sm:h-96" />
          <p className="text-muted-foreground text-xs">Arraste para girar · pinça para zoom. Prévia ilustrativa: tamanho e posição são conferidos antes da gravação.</p>
        </>
      )}
      {medidas && <MedidasEzcad mockup={mockup} />}
    </div>
  )
}

/** Medidas que o motor calculou ao salvar o mockup, para quem vai gravar. */
export function MedidasEzcad({ mockup }: { mockup: Mockup }) {
  const linhas = linhasMedidas(mockup.medidas)
  const [copiado, setCopiado] = useState(false)
  if (!linhas.length) return null
  return (
    <div className="bg-muted/50 rounded-lg border p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Ruler className="text-primary size-4" /> Medidas para o EzCad
        </p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            void navigator.clipboard?.writeText(mockup.medidas ?? '')
            setCopiado(true)
            setTimeout(() => setCopiado(false), 1500)
          }}
        >
          {copiado ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
      <dl className="space-y-1 text-sm">
        {linhas.map((l, i) => (
          <div key={i} className="grid grid-cols-[7.5rem_1fr] gap-2">
            <dt className="text-muted-foreground">{l.rotulo}</dt>
            <dd>{l.valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
