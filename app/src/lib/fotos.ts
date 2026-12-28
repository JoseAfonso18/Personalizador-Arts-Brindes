import { supabase } from '@/lib/supabase'
import type { Foto } from '@/lib/produtos'

// Fotos dos produtos: pasta pública "produtos" (o site mostra sem login).
const BUCKET = 'produtos'
const LADO_MAX = 1600

export function urlFoto(caminho: string) {
  return supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl
}

/** Calcula o tamanho final mantendo a proporção, sem passar de `max` no maior lado. */
export function tamanhoReduzido(largura: number, altura: number, max = LADO_MAX) {
  const escala = Math.min(1, max / Math.max(largura, altura))
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) }
}

/** Foto do celular (5–10 MB) vira JPEG de ~300 KB, já de pé (respeita a rotação da câmera). */
export async function comprimirFoto(arquivo: Blob & { name?: string }): Promise<Blob> {
  if (!arquivo.type.startsWith('image/')) throw new Error(`"${arquivo.name ?? 'Arquivo'}" não é uma imagem.`)
  const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  const { largura, altura } = tamanhoReduzido(bmp.width, bmp.height)
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff' // PNG transparente fica com fundo branco
  ctx.fillRect(0, 0, largura, altura)
  ctx.drawImage(bmp, 0, 0, largura, altura)
  bmp.close()
  return new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error('Não foi possível ler a foto.'))), 'image/jpeg', 0.85))
}

export type FotoCampo = { chave: string; id?: string; caminho?: string; arquivo?: File; previa: string }

/** Depois de salvar o produto: apaga as que saíram, envia as novas e grava a ordem. */
export async function sincronizarFotos(produtoId: string, antes: Foto[], agora: FotoCampo[]) {
  const ficam = new Set(agora.filter((f) => f.id).map((f) => f.id))
  const saem = antes.filter((f) => !ficam.has(f.id))
  if (saem.length) {
    const { error } = await supabase.from('produto_fotos').delete().in('id', saem.map((f) => f.id))
    if (error) throw new Error(error.message)
    await supabase.storage.from(BUCKET).remove(saem.map((f) => f.caminho))
  }
  for (const [ordem, f] of agora.entries()) {
    if (f.id) {
      const original = antes.find((a) => a.id === f.id)
      if (original && original.ordem !== ordem) {
        const { error } = await supabase.from('produto_fotos').update({ ordem }).eq('id', f.id)
        if (error) throw new Error(error.message)
      }
      continue
    }
    if (!f.arquivo) continue
    const blob = await comprimirFoto(f.arquivo)
    const caminho = `${produtoId}/${crypto.randomUUID()}.jpg`
    const up = await supabase.storage.from(BUCKET).upload(caminho, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (up.error) throw new Error(`Não foi possível enviar a foto: ${up.error.message}`)
    const { error } = await supabase.from('produto_fotos').insert({ produto_id: produtoId, caminho, ordem })
    if (error) {
      await supabase.storage.from(BUCKET).remove([caminho])
      throw new Error(error.message)
    }
  }
}

/** Ao excluir o produto, as linhas somem sozinhas (cascade); aqui some o arquivo. */
export async function apagarArquivosFotos(fotos: Foto[]) {
  if (fotos.length) await supabase.storage.from(BUCKET).remove(fotos.map((f) => f.caminho))
}
