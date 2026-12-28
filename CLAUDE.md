# Art's Brindes — Personalizador e Sistema de Gestão

Este repositório tem três coisas: o **site público da loja** (raiz: `index.html`, `produto.html`, `assets/`; publicado pelo GitHub Pages em joseafonso18.github.io/personalizador-arts-brindes, HTML/CSS/JS puro sem build, lê o Supabase só por funções públicas), o **Personalizador** antigo (`personalizador/`, também no Pages; links antigos `/#p=` são redirecionados para lá) e o **Sistema de Gestão** (`app/`, na Vercel). O motor 3D do sistema (`app/public/provador3d/index.html`, só a peça, controlada por `window.artsMotor`; os botões ficam em `app/src/components/Provador3D.tsx`) é gerado a partir de `personalizador/index.html`: depois de mexer no Personalizador, rode `node app/scripts/gerar-provador.mjs`. Plano: `docs/prd-sistema-gestao.md`. Glossário: `CONTEXT.md`. Visual: `docs/DESIGN.md` (tokens em `app/src/index.css`, tema claro/escuro). Converse com o usuário em português.

## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
