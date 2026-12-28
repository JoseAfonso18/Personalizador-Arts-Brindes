import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, Eye, EyeOff, ImagePlus, Images, Loader2, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { linkAnexo } from '@/lib/anexos'
import { numeroPedido } from '@/lib/orcamento'
import {
  adicionarTrabalho,
  apagarTrabalho,
  atualizarTrabalho,
  ENDERECO_SITE,
  fotoDoAnexo,
  gravarOrdem,
  listarFotosDePedidos,
  listarTrabalhos,
  urlTrabalho,
  type FotoDePedido,
  type Trabalho,
} from '@/lib/portfolio'
import { cn } from '@/lib/utils'

type Escolhida = { blob: Blob; previa: string; pedidoId?: string | null; nome: string }

export function Portfolio() {
  const [lista, setLista] = useState<Trabalho[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function recarregar() {
    try {
      setLista(await listarTrabalhos())
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  useEffect(() => {
    void recarregar()
  }, [])

  async function mudar(t: Trabalho, m: Partial<Trabalho>) {
    setLista((l) => l?.map((x) => (x.id === t.id ? { ...x, ...m } : x)) ?? null)
    try {
      await atualizarTrabalho(t.id, m)
    } catch (e) {
      setErro((e as Error).message)
      void recarregar()
    }
  }

  async function mover(i: number, d: -1 | 1) {
    if (!lista) return
    const j = i + d
    if (j < 0 || j >= lista.length) return
    const nova = [...lista]
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
    setLista(nova.map((t, k) => ({ ...t, ordem: k })))
    try {
      await gravarOrdem(nova)
    } catch (e) {
      setErro((e as Error).message)
    }
    void recarregar()
  }

  const publicados = lista?.filter((t) => t.publicado).length ?? 0

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titulo-pagina">Trabalhos feitos</h1>
          <p className="text-muted-foreground text-sm">Fotos de peças prontas que aparecem no site da loja. {lista ? `${publicados} no site agora.` : ''}</p>
        </div>
        <Button variant="outline" asChild>
          <a href={`${ENDERECO_SITE}#trabalhos`} target="_blank" rel="noopener">
            <ExternalLink /> Ver no site
          </a>
        </Button>
      </header>

      <NovaFoto primeiraOrdem={lista?.[0]?.ordem ?? 0} aoAdicionar={recarregar} />

      {erro && <p className="text-destructive text-sm">{erro}</p>}
      {!lista && !erro && (
        <div className="flex justify-center py-12">
          <Loader2 className="text-primary size-7 animate-spin" />
        </div>
      )}
      {lista && lista.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-center">
          <Images className="text-primary size-9" />
          <p>Nenhum trabalho ainda.</p>
          <p className="max-w-sm text-sm">Enquanto não tiver nenhum, a parte "Trabalhos feitos" fica escondida no site.</p>
        </div>
      )}
      {lista && lista.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {lista.map((t, i) => (
            <CartaoTrabalho
              key={t.id}
              t={t}
              primeiro={i === 0}
              ultimo={i === lista.length - 1}
              onMover={(d) => mover(i, d)}
              onMudar={(m) => mudar(t, m)}
              onApagar={async () => {
                try {
                  await apagarTrabalho(t)
                  setLista((l) => l?.filter((x) => x.id !== t.id) ?? null)
                } catch (e) {
                  setErro((e as Error).message)
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function CartaoTrabalho({
  t,
  primeiro,
  ultimo,
  onMover,
  onMudar,
  onApagar,
}: {
  t: Trabalho
  primeiro: boolean
  ultimo: boolean
  onMover: (d: -1 | 1) => void
  onMudar: (m: Partial<Trabalho>) => void
  onApagar: () => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  return (
    <article className={cn('bg-card overflow-hidden rounded-xl border', !t.publicado && 'opacity-70')}>
      <div className="bg-muted relative aspect-square">
        <img src={urlTrabalho(t.foto)} alt={t.legenda ?? 'Trabalho feito'} className="size-full object-cover" loading="lazy" />
        {!t.publicado && <span className="bg-background/90 absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-medium">Fora do site</span>}
      </div>
      <div className="space-y-2 p-2">
        <Input
          aria-label="Legenda"
          placeholder="Legenda (opcional)"
          maxLength={140}
          defaultValue={t.legenda ?? ''}
          onBlur={(e) => e.target.value.trim() !== (t.legenda ?? '') && onMudar({ legenda: e.target.value.trim() || null })}
          className="h-8 text-sm"
        />
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className="size-8" disabled={primeiro} onClick={() => onMover(-1)} aria-label="Mover para antes">
            <ChevronLeft />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-8" disabled={ultimo} onClick={() => onMover(1)} aria-label="Mover para depois">
            <ChevronRight />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-8"
            onClick={() => onMudar({ publicado: !t.publicado })}
            title={t.publicado ? 'Tirar do site' : 'Mostrar no site'}
          >
            {t.publicado ? <EyeOff /> : <Eye />} {t.publicado ? 'Tirar' : 'Mostrar'}
          </Button>
          {confirmar ? (
            <Button type="button" variant="destructive" size="sm" className="h-8" onClick={onApagar} onBlur={() => setConfirmar(false)} autoFocus>
              Apagar?
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="icon" className="text-muted-foreground size-8" onClick={() => setConfirmar(true)} aria-label="Apagar">
              <Trash2 />
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

function NovaFoto({ primeiraOrdem, aoAdicionar }: { primeiraOrdem: number; aoAdicionar: () => void }) {
  const [escolhida, setEscolhida] = useState<Escolhida | null>(null)
  const [legenda, setLegenda] = useState('')
  const [publicar, setPublicar] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [verPedidos, setVerPedidos] = useState(false)

  function limpar() {
    if (escolhida) URL.revokeObjectURL(escolhida.previa)
    setEscolhida(null)
    setLegenda('')
    setPublicar(true)
  }

  async function adicionar() {
    if (!escolhida) return
    setSalvando(true)
    setErro(null)
    try {
      await adicionarTrabalho(escolhida.blob, { legenda, publicado: publicar, pedidoId: escolhida.pedidoId, primeiraOrdem })
      limpar()
      aoAdicionar()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nova foto</CardTitle>
        <CardDescription>Foto da peça pronta, de preferência com fundo limpo. Só publique logo de empresa se o cliente deixar.</CardDescription>
      </CardHeader>
      {!escolhida ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <label className="hover:bg-accent flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium">
              <ImagePlus className="size-4" /> Escolher foto do aparelho
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) setEscolhida({ blob: f, previa: URL.createObjectURL(f), nome: f.name })
                }}
              />
            </label>
            <Button type="button" variant="outline" onClick={() => setVerPedidos((v) => !v)} aria-expanded={verPedidos}>
              <Images /> Usar foto de um pedido
            </Button>
          </div>
          {verPedidos && (
            <FotosDePedidos
              onEscolher={async (a) => {
                setErro(null)
                try {
                  const blob = await fotoDoAnexo(a)
                  setEscolhida({ blob, previa: URL.createObjectURL(blob), pedidoId: a.pedido_id, nome: a.nome })
                  setVerPedidos(false)
                } catch (e) {
                  setErro((e as Error).message)
                }
              }}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="bg-muted relative aspect-square w-40 shrink-0 overflow-hidden rounded-lg border">
            <img src={escolhida.previa} alt="Foto escolhida" className="size-full object-cover" />
            <button type="button" onClick={limpar} className="bg-background/90 absolute top-1 right-1 rounded-full p-1 shadow" aria-label="Trocar foto">
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex-1 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="legenda-nova">Legenda (opcional)</Label>
              <Input id="legenda-nova" maxLength={140} placeholder="Ex.: Copos para a formatura do 3º ano" value={legenda} onChange={(e) => setLegenda(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-primary size-4" checked={publicar} onChange={(e) => setPublicar(e.target.checked)} />
              Mostrar no site agora
            </label>
            <div className="flex gap-2">
              <Button type="button" onClick={adicionar} disabled={salvando}>
                {salvando && <Loader2 className="animate-spin" />} Adicionar
              </Button>
              <Button type="button" variant="ghost" onClick={limpar}>
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
      {erro && <p className="text-destructive text-sm">{erro}</p>}
    </Card>
  )
}

function FotosDePedidos({ onEscolher }: { onEscolher: (a: FotoDePedido) => void }) {
  const [fotos, setFotos] = useState<(FotoDePedido & { url?: string })[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    listarFotosDePedidos()
      .then(async (l) => setFotos(await Promise.all(l.map(async (a) => ({ ...a, url: await linkAnexo(a).catch(() => undefined) })))))
      .catch((e: Error) => setErro(e.message))
  }, [])
  if (erro) return <p className="text-destructive text-sm">{erro}</p>
  if (!fotos) return <Loader2 className="text-muted-foreground size-5 animate-spin" />
  if (!fotos.length) return <p className="text-muted-foreground text-sm">Nenhuma foto nos arquivos dos pedidos ainda.</p>
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
      {fotos.map((a) => (
        <button key={a.id} type="button" onClick={() => onEscolher(a)} className="group bg-muted overflow-hidden rounded-lg border text-left" title={a.nome}>
          <div className="aspect-square">{a.url && <img src={a.url} alt={a.nome} className="size-full object-cover transition-transform group-hover:scale-105" loading="lazy" />}</div>
          <p className="truncate px-1.5 py-1 text-[11px]">
            {a.pedido ? numeroPedido(a.pedido.numero) : ''} {a.pedido?.cliente?.nome ?? ''}
          </p>
        </button>
      ))}
    </div>
  )
}
