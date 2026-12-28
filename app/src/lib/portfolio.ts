import { supabase } from '@/lib/supabase'
import { comprimirFoto } from '@/lib/fotos'
import { linkAnexo, type Anexo } from '@/lib/anexos'

// Trabalhos feitos: fotos na pasta pública "portfolio", mostradas no site por portfolio_publico().
const BUCKET = 'portfolio'
export const ENDERECO_SITE = 'https://joseafonso18.github.io/personalizador-arts-brindes/'

export type Trabalho = { id: string; foto: string; legenda: string | null; publicado: boolean; ordem: number; pedido_id: string | null; created_at: string }
export type FotoDePedido = Anexo & { pedido: { numero: number; cliente: { nome: string } | null } | null }

export const urlTrabalho = (foto: string) => supabase.storage.from(BUCKET).getPublicUrl(foto).data.publicUrl

export async function listarTrabalhos(): Promise<Trabalho[]> {
  const { data, error } = await supabase.from('trabalhos').select('id, foto, legenda, publicado, ordem, pedido_id, created_at').order('ordem').order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data as Trabalho[]
}

/** Imagens enviadas nos pedidos (as mais recentes), para virar trabalho feito sem precisar baixar e subir de novo. */
export async function listarFotosDePedidos(): Promise<FotoDePedido[]> {
  const { data, error } = await supabase
    .from('anexos')
    .select('id, pedido_id, nome, caminho, tipo, tamanho, created_at, pedido:pedidos(numero, cliente:clientes(nome))')
    .like('tipo', 'image/%')
    .not('tipo', 'eq', 'image/svg+xml')
    .order('created_at', { ascending: false })
    .limit(40)
  if (error) throw new Error(error.message)
  const vistos = new Set<string>()
  return (data as unknown as FotoDePedido[]).filter((a) => (vistos.has(a.caminho) ? false : (vistos.add(a.caminho), true)))
}

export async function fotoDoAnexo(a: Anexo): Promise<Blob> {
  const r = await fetch(await linkAnexo(a))
  if (!r.ok) throw new Error('Não foi possível abrir a foto do pedido.')
  const b = await r.blob()
  // o tipo vem do cadastro do anexo (o download às vezes chega sem tipo)
  return b.type.startsWith('image/') ? b : new Blob([b], { type: a.tipo || 'image/jpeg' })
}

export async function adicionarTrabalho(origem: Blob, op: { legenda: string; publicado: boolean; pedidoId?: string | null; primeiraOrdem: number }) {
  const blob = await comprimirFoto(origem)
  const foto = `${crypto.randomUUID()}.jpg`
  const up = await supabase.storage.from(BUCKET).upload(foto, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (up.error) throw new Error(`Não foi possível enviar a foto: ${up.error.message}`)
  const { error } = await supabase
    .from('trabalhos')
    .insert({ foto, legenda: op.legenda.trim() || null, publicado: op.publicado, pedido_id: op.pedidoId ?? null, ordem: op.primeiraOrdem - 1 })
  if (error) {
    await supabase.storage.from(BUCKET).remove([foto])
    throw new Error(error.message)
  }
}

export async function atualizarTrabalho(id: string, mudanca: Partial<Pick<Trabalho, 'legenda' | 'publicado' | 'ordem'>>) {
  const { error } = await supabase.from('trabalhos').update(mudanca).eq('id', id)
  if (error) throw new Error(error.message)
}

/** Grava a ordem da lista como está na tela (0, 1, 2…). */
export async function gravarOrdem(lista: Trabalho[]) {
  await Promise.all(lista.map((t, i) => (t.ordem === i ? null : atualizarTrabalho(t.id, { ordem: i }))))
}

export async function apagarTrabalho(t: Trabalho) {
  const { error } = await supabase.from('trabalhos').delete().eq('id', t.id)
  if (error) throw new Error(error.message)
  await supabase.storage.from(BUCKET).remove([t.foto])
}
