// Site da Art's Brindes: lê o catálogo e os trabalhos publicados no sistema (Supabase), só o que é público.
const SUPABASE = 'https://skromhxltromjjtzgefz.supabase.co'
const CHAVE_PUBLICA = 'sb_publishable_JCEMgnnfjPfjS669O3eJng_4wuCEIqH' // chave pública (feita para ficar no site)
const WHATSAPP = '5542998245720'

export const CATEGORIAS = {
  copos_garrafas: 'Copos e garrafas',
  canecas: 'Canecas',
  canetas: 'Canetas',
  chaveiros_abridores: 'Chaveiros e abridores',
  canivetes_facas: 'Canivetes e facas',
  outros: 'Outros',
}

// Quando o produto ainda não tem foto, mostra a peça desenhada em 3D mais parecida
const RENDER = { copos_garrafas: 'assets/img/peca-copo.webp', canecas: 'assets/img/peca-caneca.webp' }

export async function rpc(nome, corpo = {}) {
  const r = await fetch(`${SUPABASE}/rest/v1/rpc/${nome}`, {
    method: 'POST',
    headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  })
  if (!r.ok) throw new Error(`Falha ao carregar (${r.status})`)
  return r.json()
}

export const urlFoto = (pasta, caminho) => `${SUPABASE}/storage/v1/object/public/${pasta}/${caminho.split('/').map(encodeURIComponent).join('/')}`

export function linkZap(texto) {
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`
}

export function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

export function capa(p) {
  if (p.fotos?.length) return { src: urlFoto('produtos', p.fotos[0]), render: false }
  return { src: RENDER[p.categoria] ?? 'assets/img/peca-garrafa.webp', render: true }
}

export function bolinhas(cores, max = 6) {
  const lista = cores.slice(0, max).map((c) => `<i title="${esc(c.nome)}" style="background:${c.hex ? esc(c.hex) : 'var(--linha)'}"></i>`).join('')
  const resto = cores.length > max ? `<span style="font-size:12px;color:var(--texto-3)">+${cores.length - max}</span>` : ''
  return lista + resto
}

/* ---------- página inicial: catálogo com filtro por categoria ---------- */
async function montarCatalogo() {
  const alvo = document.getElementById('catalogo')
  const filtros = document.getElementById('filtros')
  if (!alvo) return
  let lista = []
  try {
    lista = await rpc('catalogo_publico')
  } catch {
    lista = null
  }
  if (!lista || lista.length === 0) {
    filtros.hidden = true
    alvo.innerHTML = `
      <div class="vazio">
        <p>${lista ? 'Estamos fotografando os produtos. Enquanto isso, veja o que gravamos e peça o seu pelo WhatsApp:' : 'Não conseguimos carregar o catálogo agora. Veja o que gravamos e peça pelo WhatsApp:'}</p>
        <div class="categorias-fixas">${Object.values(CATEGORIAS).filter((c) => c !== 'Outros').map((c) => `<span>${c}</span>`).join('')}</div>
        <a class="botao botao-zap" href="${linkZap('Olá! Vi o site da Art\'s Brindes e queria um orçamento.')}" target="_blank" rel="noopener">Pedir orçamento no WhatsApp</a>
      </div>`
    return
  }
  const usadas = Object.keys(CATEGORIAS).filter((c) => lista.some((p) => p.categoria === c))
  let atual = 'todas'
  const desenhar = () => {
    filtros.innerHTML = ['todas', ...usadas]
      .map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === atual}">${c === 'todas' ? 'Todos' : CATEGORIAS[c]}</button>`)
      .join('')
    alvo.innerHTML = `<div class="grade">${lista
      .filter((p) => atual === 'todas' || p.categoria === atual)
      .map((p) => {
        const c = capa(p)
        return `<a class="cartao" href="produto.html?p=${encodeURIComponent(p.slug)}">
          <div class="foto"><img src="${esc(c.src)}" alt="${esc(p.nome)}" loading="lazy" class="${c.render ? 'render' : ''}"></div>
          <div class="corpo">
            <span class="categoria">${esc(CATEGORIAS[p.categoria] ?? '')}</span>
            <h3>${esc(p.nome)}</h3>
            ${p.medidas ? `<span class="medida">${esc(p.medidas)}</span>` : ''}
            ${p.cores.length ? `<div class="bolinhas" aria-label="${p.cores.length} cores">${bolinhas(p.cores)}</div>` : ''}
          </div>
        </a>`
      })
      .join('')}</div>`
  }
  filtros.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-c]')
    if (!b) return
    atual = b.dataset.c
    desenhar()
  })
  desenhar()
}

/* ---------- trabalhos feitos (passo 4) ---------- */
async function montarTrabalhos() {
  const secao = document.getElementById('trabalhos')
  if (!secao) return
  let lista = []
  try {
    lista = await rpc('portfolio_publico')
  } catch {
    lista = []
  }
  if (!lista.length) return // sem trabalhos publicados: a seção fica escondida
  secao.querySelector('.trabalhos').innerHTML = lista
    .map(
      (t) => `<figure>
        <img src="${esc(urlFoto('portfolio', t.foto))}" alt="${esc(t.legenda || 'Trabalho feito pela Art\'s Brindes')}" loading="lazy">
        ${t.legenda ? `<figcaption>${esc(t.legenda)}</figcaption>` : ''}
      </figure>`,
    )
    .join('')
  secao.hidden = false
  document.querySelectorAll('[data-link-trabalhos]').forEach((a) => (a.hidden = false))
}

/* ---------- página do produto ---------- */
async function montarProduto() {
  const alvo = document.getElementById('produto')
  if (!alvo) return
  const slug = new URLSearchParams(location.search).get('p')
  let p = null
  try {
    p = (await rpc('catalogo_publico')).find((x) => x.slug === slug) ?? null
  } catch {
    /* sem conexão */
  }
  if (!p) {
    alvo.innerHTML = `<div class="vazio" style="margin:40px 0"><p>Não achamos esse produto. Ele pode ter saído do catálogo.</p><a class="botao botao-claro" href="./#produtos">Ver todos os produtos</a></div>`
    return
  }
  document.title = `${p.nome} personalizado · Art's Brindes – Pitanga`
  document.querySelector('meta[name="description"]')?.setAttribute('content', `${p.nome} com gravação a laser na Art's Brindes, em Pitanga – PR. ${p.descricao ?? ''}`.trim())
  const fotos = p.fotos.length ? p.fotos.map((f) => ({ src: urlFoto('produtos', f), render: false })) : [capa(p)]
  const zap = linkZap(`Olá! Vi no site o ${p.nome} e queria um orçamento personalizado.`)
  alvo.innerHTML = `
    <p class="migalha"><a href="./">Início</a> › <a href="./#produtos">Produtos</a> › ${esc(p.nome)}</p>
    <div class="produto">
      <div class="galeria">
        <div class="principal"><img id="foto-principal" src="${esc(fotos[0].src)}" alt="${esc(p.nome)}" class="${fotos[0].render ? 'render' : ''}"></div>
        ${fotos.length > 1 ? `<div class="miniaturas">${fotos.map((f, i) => `<button type="button" data-i="${i}" aria-current="${i === 0}" aria-label="Foto ${i + 1}"><img src="${esc(f.src)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      </div>
      <div>
        <span class="sobretitulo">${esc(CATEGORIAS[p.categoria] ?? '')}</span>
        <h1>${esc(p.nome)}</h1>
        ${p.descricao ? `<p class="descricao">${esc(p.descricao)}</p>` : ''}
        ${p.medidas ? `<div class="bloco"><h2>Medidas</h2><p>${esc(p.medidas)}</p></div>` : ''}
        ${p.cores.length ? `<div class="bloco"><h2>Cores</h2><div class="cores">${p.cores.map((c) => `<span><i style="background:${c.hex ? esc(c.hex) : 'var(--linha)'}"></i>${esc(c.nome)}</span>`).join('')}</div></div>` : ''}
        <div class="bloco"><h2>Gravação</h2><p>Nome, frase ou logo gravados a laser. Antes de gravar, você recebe a prévia em 3D para aprovar.</p></div>
        <div class="acoes">
          <a class="botao botao-zap" href="${zap}" target="_blank" rel="noopener">${ICONE_ZAP} Pedir orçamento</a>
          <span id="acao-3d"></span>
        </div>
        <p class="nota">O preço depende da quantidade e da gravação. Respondemos rapidinho no WhatsApp.</p>
      </div>
    </div>`
  alvo.querySelector('.miniaturas')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]')
    if (!b) return
    const f = fotos[Number(b.dataset.i)]
    const img = document.getElementById('foto-principal')
    img.src = f.src
    img.className = f.render ? 'render' : ''
    alvo.querySelectorAll('.miniaturas button').forEach((x) => x.setAttribute('aria-current', String(x === b)))
  })
  document.dispatchEvent(new CustomEvent('produto-carregado', { detail: p }))
}

export const ICONE_ZAP =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>'

// Links de WhatsApp montados com a mensagem certa
document.querySelectorAll('[data-zap]').forEach((a) => {
  a.href = linkZap(a.dataset.zap || "Olá! Vi o site da Art's Brindes e queria um orçamento.")
  a.target = '_blank'
  a.rel = 'noopener'
})
document.querySelectorAll('[data-ano]').forEach((el) => (el.textContent = String(new Date().getFullYear())))

// Botão flutuante do WhatsApp só aparece depois que a capa sai da tela
const flutuante = document.querySelector('.zap-flutuante')
const capaEl = document.querySelector('.capa')
if (flutuante && capaEl && 'IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => flutuante.classList.toggle('visivel', !e.isIntersecting), { rootMargin: '-80px 0px 0px 0px' }).observe(capaEl)
} else flutuante?.classList.add('visivel')

montarCatalogo()
montarTrabalhos()
montarProduto()
