// Gera app/public/provador3d/index.html a partir do Personalizador (personalizador/index.html).
// O original continua no GitHub Pages, em /personalizador/. A cópia vira só o "motor" 3D do sistema:
//   /provador3d/index.html?motor=1            peça 3D sozinha, fundo transparente, sem nenhum botão
//   /provador3d/index.html?motor=1#p=...      já abre com um mockup salvo
// Os botões ficam no sistema (React), que controla a peça por window.artsMotor (mesma origem).
// Rodar de novo sempre que mudar o index.html da raiz:  node app/scripts/gerar-provador.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const origem = resolve(aqui, '../../personalizador/index.html')
const destino = resolve(aqui, '../public/provador3d/index.html')

let html = readFileSync(origem, 'utf8')

function trocar(de, para) {
  const n = html.split(de).length - 1
  if (n !== 1) throw new Error(`Esperava achar 1 vez (achei ${n}): ${de.slice(0, 80)}`)
  html = html.replace(de, para)
}

// Cabeçalho: sem manifest/ícones do app antigo (o sistema já é o app instalado)
trocar('<link rel="manifest" href="manifest.json">\n', '')
trocar('<link rel="icon" type="image/png" href="icon-192.png">', '<link rel="icon" type="image/svg+xml" href="/favicon.svg">')
trocar('<link rel="apple-touch-icon" href="apple-touch-icon.png">\n', '')

// Modo motor: só a peça, ocupando a janela toda, com fundo transparente (o sistema pinta o fundo)
trocar(
  '@media (prefers-reduced-motion: reduce) { .bar i { transition: none; } }',
  `@media (prefers-reduced-motion: reduce) { .bar i { transition: none; } }
/* ---- motor 3D do sistema de gestão ---- */
/* color-scheme normal: senão o navegador pinta um fundo escuro opaco atrás do iframe */
html.motor { color-scheme: normal !important; }
html.motor, html.motor body { background: transparent !important; padding: 0 !important; margin: 0 !important; overflow: hidden; height: 100%; }
html.motor .top, html.motor .panel, html.motor .foot, html.motor #installBtn, html.motor #installHelp,
html.motor .views, html.motor .viewer-card, html.motor .item-nav, html.motor .stage > :not(canvas):not(.fail) { display: none !important; }
html.motor .layout { display: block !important; max-width: none !important; padding: 0 !important; margin: 0 !important; }
html.motor .stage-wrap { position: static !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; background: transparent !important; }
html.motor .stage { height: 100vh !important; border: 0 !important; border-radius: 0 !important; background: transparent !important; }`,
)

trocar(
  '/* ---------- dados (exemplo) ---------- */',
  `/* ---------- motor do sistema ---------- */
const MOTOR = new URLSearchParams(location.search).get('motor') === '1';
if (MOTOR) document.documentElement.classList.add('motor');

/* ---------- dados (exemplo) ---------- */`,
)

// Guarda o aviso "cabe / não cabe" junto com as medidas, para o sistema mostrar
trocar(
  '  lastSpecs = { lines, font: FONTS[state.font].name,',
  `  const tom = { 'var(--ok)': 'ok', 'var(--warn)': 'alerta', 'var(--bad)': 'erro' }[color] || 'neutro';
  lastSpecs = { aviso: msg, tom, semRotativoAte: Math.round(flatZone), lines, font: FONTS[state.font].name,`,
)

// No motor não salva no aparelho: avisa o sistema que algo mudou
trocar(
  "if (restoring || document.body.classList.contains('viewer')) return;",
  "if (MOTOR) { avisarMotor(); return; }\n  if (restoring || document.body.classList.contains('viewer')) return;",
)

// Inicialização do motor
trocar(
  'if (shared && shared.length) { enterViewer(shared); resize(); showViewerItem(0); }\nelse {',
  `if (MOTOR) {
  if (shared && shared.length) applyConfig(shared[0]); else { buildProduct(); loadFontThenDraw(); }
  resize();
  setView(0, null, true);
  iniciarPonte();
}
else if (shared && shared.length) { enterViewer(shared); resize(); showViewerItem(0); }
else {`,
)

const ponte = `
/* ---------- ponte com o sistema (window.artsMotor) ---------- */
const motorOuvintes = new Set();
let motorAviso = 0;
function estadoMotor() {
  const s = snapshot();
  return {
    produto: s.product, cor: { nome: s.color.name, hex: s.color.hex, inox: !!s.color.inox }, fonte: s.font,
    linha1: s.line1, linha2: s.line2, altura: s.h, posicao: s.vpos, largura: s.textW,
    logo: !!s.logo, logoLargura: s.logoW, logoAltura: s.logoH, logoPosicao: s.logoV, logoLado: s.logoA, logoInverter: s.logoInv,
    alturaMax: Number($('hSlider').max), logoLarguraMax: maxLogoW(),
    medidas: lastSpecs ? JSON.parse(JSON.stringify(lastSpecs)) : null,
  };
}
function avisarMotor() {
  if (motorAviso) return;
  motorAviso = requestAnimationFrame(() => {
    motorAviso = 0;
    const e = estadoMotor();
    motorOuvintes.forEach((fn) => { try { fn(e); } catch (err) { console.error(err); } });
  });
}
function iniciarPonte() {
  window.artsMotor = {
    PRODUTOS: PRODUCTS.map((p) => ({ id: p.id, nome: p.label, sub: p.sub })),
    CORES: COLORS.map((c) => ({ nome: c.name, hex: c.hex, inox: !!c.inox })),
    FONTES: FONTS.map((f) => ({ nome: f.name, familia: f.fam, peso: f.wt })),
    estado: estadoMotor,
    ouvir(fn) { motorOuvintes.add(fn); fn(estadoMotor()); return () => motorOuvintes.delete(fn); },
    definir(m) {
      let produto = false, cor = false, fonte = false, logo = false;
      if (m.produto != null && m.produto !== state.product && PRODUCTS.some((p) => p.id === m.produto)) { state.product = m.produto; produto = true; }
      if (m.cor) {
        const nome = String(m.cor.nome || '').toLowerCase();
        const achada = COLORS.find((c) => c.name.toLowerCase() === nome && (!m.cor.hex || c.hex.toLowerCase() === m.cor.hex.toLowerCase()))
          || (!m.cor.hex && COLORS.find((c) => c.name.toLowerCase() === nome));
        if (achada) state.color = achada;
        else if (m.cor.hex) state.color = { name: m.cor.nome || 'Personalizada', hex: m.cor.hex, inox: !!m.cor.inox };
        cor = true;
      }
      if (m.fonte != null && FONTS[m.fonte] && m.fonte !== state.font) { state.font = m.fonte; fonte = true; }
      if (m.linha1 != null) state.line1 = m.linha1;
      if (m.linha2 != null) state.line2 = m.linha2;
      if (m.altura != null) state.h = Math.min(Number($('hSlider').max), Math.max(3, Math.round(m.altura * 2) / 2));
      if (m.posicao != null) state.vpos = Math.min(90, Math.max(10, m.posicao));
      if (m.largura !== undefined) state.textW = m.largura ? Math.min(m.largura, maxLogoW()) : null;
      if (m.logoLargura != null) state.logoW = m.logoLargura;
      if (m.logoAltura != null) state.logoH = m.logoAltura;
      if (m.logoPosicao != null) state.logoV = Math.min(98, Math.max(2, m.logoPosicao));
      if (m.logoInverter != null && m.logoInverter !== state.logoInv) { state.logoInv = m.logoInverter; logo = true; }
      if (m.logoLado != null && m.logoLado !== state.logoA) { state.logoA = m.logoLado; setView(state.logoA); }
      if (state.logo) clampLogo();
      if (logo) rebuildLogoCanvas();
      if (produto) buildProduct();
      else if (cor) applyColor();
      if (fonte) loadFontThenDraw(); else drawText();
    },
    async importarLogo(url) {
      const blob = await (await fetch(url)).blob();
      const img = await fileToImage(blob);
      state.logo = maskFromImage(img);
      state.logoInv = false;
      rebuildLogoCanvas();
      state.logoH = Math.round(state.logoW * state.logo.h / state.logo.w * 10) / 10;
      clampLogo();
      const linhas = [state.line1, state.line2].filter((t) => t.trim()).length;
      if (band && linhas) {
        const lh = state.logoH, textH = state.h + (linhas - 1) * state.h * 1.25;
        const base = Math.max(4, band.bandH / 2 - (lh + 6 + textH) / 2);
        state.vpos = Math.min(90, Math.max(10, (base + textH / 2) / band.bandH * 100));
        state.logoV = Math.min(90, Math.max(10, (base + textH + 6 + lh / 2) / band.bandH * 100));
      }
      drawText();
    },
    tirarLogo() { state.logo = null; state.target = 'text'; logoCanvas = null; drawText(); },
    vista(graus) { setView(graus); },
    girar(sim) { state.spin = !!sim; controls.autoRotate = state.spin && !reduce; },
    async salvar() {
      const url = await buildShareUrl();
      const s = snapshot(), d = describe(s);
      return { hash: url.slice(url.indexOf('#')), titulo: d.title, desc: d.desc, produto: s.product, cor: s.color.name, medidas: lastSpecs ? specsText(lastSpecs) : '' };
    },
  };
  window.dispatchEvent(new Event('arts-motor-pronto'));
  try { if (parent !== window) parent.postMessage({ tipo: 'arts-motor-pronto' }, location.origin); } catch (e) { /* aberto sozinho */ }
}
`

// A ponte entra logo antes da parte "salvar projetos" (as funções são içadas, então podem ser usadas antes)
trocar('/* ---------- salvar projetos (neste aparelho) ---------- */', ponte + '\n/* ---------- salvar projetos (neste aparelho) ---------- */')

// Sem service worker / botão instalar do app antigo
const i = html.lastIndexOf("<script>\nif ('serviceWorker' in navigator)")
if (i === -1) throw new Error('Não achei o script do service worker')
html = html.slice(0, i) + html.slice(html.indexOf('</script>', i) + '</script>'.length)

mkdirSync(dirname(destino), { recursive: true })
writeFileSync(destino, html.replace('<!doctype html>\n', '<!doctype html>\n<!-- Gerado por app/scripts/gerar-provador.mjs a partir do index.html da raiz. Não edite aqui. -->\n'))
console.log('ok:', destino)
