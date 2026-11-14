#!/usr/bin/env bash
# Inicializa el repo de Barbecho a partir del pack. Idempotente: se puede volver a correr.
# Uso: descomprime el pack en la carpeta del proyecto y ejecuta ./init.sh desde ahí.
set -euo pipefail

cd "$(dirname "$0")"

say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
ok() { printf '  ✓ %s\n' "$1"; }
warn() { printf '  ! %s\n' "$1"; }

say "Comprobando herramientas"
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$NODE_MAJOR" -ge 22 ]; then ok "node $(node -v)"; else warn "node $(node -v): se recomienda 22 o superior (ver .nvmrc)"; fi
else
  warn "node no encontrado. Instala Node LTS (https://nodejs.org) o usa nvm: nvm install"
fi

if command -v pnpm >/dev/null 2>&1; then
  ok "pnpm $(pnpm -v)"
else
  warn "pnpm no encontrado. Instálalo con: corepack enable && corepack prepare pnpm@latest --activate"
fi

if command -v git >/dev/null 2>&1; then ok "git $(git --version | cut -d' ' -f3)"; else warn "git no encontrado"; fi
if command -v claude >/dev/null 2>&1; then ok "claude (Claude Code) disponible"; else warn "claude no encontrado: instala Claude Code antes de la primera sesión"; fi

say "Comprobando el pack"
for f in CLAUDE.md .claude/settings.json .claude/rules/sim.md .claude/skills/retro/SKILL.md \
         packages/tools/hooks/guard-paths.mjs packages/tools/hooks/check-file.mjs \
         docs/gdd.md docs/tecnica.md docs/plan.md docs/PRIMER-PROMPT.md docs/adr/0001-stack.md; do
  if [ -f "$f" ]; then ok "$f"; else warn "falta $f"; fi
done

say "Validando hooks y configuración"
node --check packages/tools/hooks/guard-paths.mjs && ok "guard-paths.mjs sintaxis OK"
node --check packages/tools/hooks/check-file.mjs && ok "check-file.mjs sintaxis OK"
node -e 'JSON.parse(require("fs").readFileSync(".claude/settings.json","utf8")); JSON.parse(require("fs").readFileSync("package.json","utf8"))' && ok "settings.json y package.json son JSON válidos"

say "Inicializando git"
if [ -d .git ]; then
  ok "ya es un repo git"
else
  git init -q
  ok "git init"
fi
if git rev-parse --verify HEAD >/dev/null 2>&1; then
  ok "ya hay commits; no se crea el inicial"
else
  git add -A
  git -c user.useConfigOnly=false commit -q -m "chore: starter kit de Barbecho (CLAUDE.md, reglas, skills, hooks, docs)" || warn "no se pudo hacer el commit inicial (¿git user.name/email sin configurar?)"
  ok "commit inicial"
fi

say "Listo. Siguientes pasos"
cat <<'EOF'
  1. Revisa CLAUDE.md y .claude/rules/*.md; ajusta lo que no te guste antes de la primera sesión.
  2. Abre Claude Code en esta carpeta:  claude
  3. Pega el contenido del bloque de docs/PRIMER-PROMPT.md.
  4. Sigue docs/plan.md tarea a tarea. Una tarea = una sesión. /clear entre sesiones, /retro al cerrar.
EOF
