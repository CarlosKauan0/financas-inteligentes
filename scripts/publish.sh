#!/usr/bin/env bash
#
# Inicializa o repositório e publica o projeto no GitHub.
# Uso: bash scripts/publish.sh [nome-do-repo] [private|public]
#
set -euo pipefail

REPO_NAME="${1:-financas-inteligentes}"
VISIBILITY="${2:-private}"
BRANCH="${BRANCH:-main}"
MESSAGE="${MESSAGE:-chore: publish project snapshot}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

step() { printf '\n==> %s\n' "$1"; }
ok()   { printf 'OK  %s\n' "$1"; }
warn() { printf '!   %s\n' "$1"; }
fail() { printf '\nERRO: %s\n' "$1" >&2; exit 1; }

echo
echo "Financas Inteligentes - publicar no GitHub"
echo "Pasta: $ROOT"

if [ "$VISIBILITY" != "private" ] && [ "$VISIBILITY" != "public" ]; then
  fail "Visibilidade invalida: use private ou public."
fi

# ---------------------------------------------------------------- git
step "Verificando o Git"
command -v git >/dev/null 2>&1 || fail "Git nao encontrado. Instale em https://git-scm.com/downloads."
ok "git encontrado"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  step "Inicializando o repositorio"
  git init -b "$BRANCH" 2>/dev/null || { git init; git checkout -b "$BRANCH"; }
  ok "repositorio criado (branch $BRANCH)"
else
  ok "repositorio git ja existe"
fi

if [ -z "$(git config user.name || true)" ] || [ -z "$(git config user.email || true)" ]; then
  fail "Configure seu nome/e-mail no Git antes de commitar:
  git config user.name \"Seu Nome\"
  git config user.email \"seu@email.com\""
fi

if [ -n "$(git status --porcelain)" ]; then
  step "Criando commit"
  git add -A
  git commit -m "$MESSAGE"
  ok "commit criado"
else
  ok "nada pendente para commitar"
fi

# ---------------------------------------------------------------- remote
if ! git remote get-url origin >/dev/null 2>&1; then
  # Sem remote ainda: precisamos do gh para criar o repositorio.
  step "Verificando o GitHub CLI"
  if ! command -v gh >/dev/null 2>&1; then
    warn "GitHub CLI (gh) nao instalado."
    echo
    echo "Publique manualmente:"
    echo "  1. Crie o repositorio em https://github.com/new (vazio, sem README)."
    echo "  2. Rode:"
    echo "     git remote add origin https://github.com/SEU_USUARIO/$REPO_NAME.git"
    echo "     git push -u origin $BRANCH"
    echo
    echo "Ou instale o gh e rode este script novamente:"
    echo "  https://cli.github.com/"
    echo "  gh auth login"
    exit 1
  fi
  ok "gh encontrado"

  if ! gh auth status >/dev/null 2>&1; then
    fail "Voce nao esta autenticado no GitHub. Rode: gh auth login"
  fi
  ok "autenticado no GitHub"

  step "Criando repositorio remoto"
  if gh repo view "$REPO_NAME" >/dev/null 2>&1; then
    URL="$(gh repo view "$REPO_NAME" --json url -q .url)"
    [ -n "$URL" ] || fail "Nao foi possivel obter a URL do repositorio $REPO_NAME."
    git remote add origin "$URL"
    ok "remote origin apontando para $URL"
  else
    gh repo create "$REPO_NAME" "--$VISIBILITY" --source . --remote origin --push
    ok "repositorio criado e enviado"
  fi
else
  ok "remote origin ja existe: $(git remote get-url origin)"
fi

step "Enviando para o GitHub"
git push -u origin "$BRANCH"

echo
ok "Publicado com sucesso!"
echo "Repositorio: $(git remote get-url origin)"
echo
echo "Proximos passos sugeridos:"
echo "  - Importe o repositorio na Vercel (https://vercel.com/new)."
echo "  - Cadastre as variaveis de ambiente do README."
echo "  - Rode o deploy e teste /api/health."
