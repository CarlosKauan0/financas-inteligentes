#Requires -Version 5.1
<#
.SYNOPSIS
  Inicializa o repositório e publica o projeto no GitHub.

.DESCRIPTION
  Verifica git/gh, cria o commit do que estiver pendente e envia para o GitHub.
  Se o GitHub CLI (gh) não estiver instalado, mostra o passo a passo manual.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/publish.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/publish.ps1 -RepoName meu-financas -Visibility public
#>
[CmdletBinding()]
param(
  [string]$RepoName = "financas-inteligentes",
  [ValidateSet("private", "public")]
  [string]$Visibility = "private",
  [string]$Branch = "main",
  [string]$Message = "chore: publish project snapshot"
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

function Write-Step($text) {
  Write-Host ""
  Write-Host "==> $text" -ForegroundColor Cyan
}

function Write-Ok($text) {
  Write-Host "OK  $text" -ForegroundColor Green
}

function Write-Warn($text) {
  Write-Host "!   $text" -ForegroundColor Yellow
}

function Fail($text) {
  Write-Host ""
  Write-Host "ERRO: $text" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "Financas Inteligentes - publicar no GitHub" -ForegroundColor White
Write-Host "Pasta: $Root"

# ---------------------------------------------------------------- git
Write-Step "Verificando o Git"
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Fail "Git nao encontrado. Instale em https://git-scm.com/downloads e rode de novo."
}
Write-Ok "git encontrado"

$insideRepo = $false
git rev-parse --is-inside-work-tree 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { $insideRepo = $true }

if (-not $insideRepo) {
  Write-Step "Inicializando o repositorio"
  git init -b $Branch
  if ($LASTEXITCODE -ne 0) {
    git init
    git checkout -b $Branch
  }
  Write-Ok "repositorio criado (branch $Branch)"
} else {
  Write-Ok "repositorio git ja existe"
}

$userName = git config user.name
$userEmail = git config user.email
if ([string]::IsNullOrWhiteSpace($userName) -or [string]::IsNullOrWhiteSpace($userEmail)) {
  Fail "Configure seu nome/e-mail no Git antes de commitar:`n  git config user.name `"Seu Nome`"`n  git config user.email `"seu@email.com`""
}

$status = git status --porcelain
if ($status) {
  Write-Step "Criando commit"
  git add -A
  git commit -m $Message
  if ($LASTEXITCODE -ne 0) { Fail "Falha ao criar o commit." }
  Write-Ok "commit criado"
} else {
  Write-Ok "nada pendente para commitar"
}

# ---------------------------------------------------------------- remote
$origin = ""
try { $origin = (git remote get-url origin 2>$null) } catch { $origin = "" }

if ([string]::IsNullOrWhiteSpace($origin)) {
  # Sem remote ainda: precisamos do gh para criar o repositorio.
  Write-Step "Verificando o GitHub CLI"
  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Warn "GitHub CLI (gh) nao instalado."
    Write-Host ""
    Write-Host "Publique manualmente:" -ForegroundColor White
    Write-Host "  1. Crie o repositorio em https://github.com/new (vazio, sem README)."
    Write-Host "  2. Rode:"
    Write-Host "     git remote add origin https://github.com/SEU_USUARIO/$RepoName.git"
    Write-Host "     git push -u origin $Branch"
    Write-Host ""
    Write-Host "Ou instale o gh e rode este script novamente:"
    Write-Host "  winget install --id GitHub.cli"
    Write-Host "  gh auth login"
    exit 1
  }
  Write-Ok "gh encontrado"

  gh auth status 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Fail "Voce nao esta autenticado no GitHub. Rode: gh auth login"
  }
  Write-Ok "autenticado no GitHub"

  Write-Step "Criando repositorio remoto"
  gh repo view $RepoName 2>$null | Out-Null
  $repoExists = ($LASTEXITCODE -eq 0)

  if ($repoExists) {
    $url = gh repo view $RepoName --json url -q ".url"
    if ([string]::IsNullOrWhiteSpace($url)) { Fail "Nao foi possivel obter a URL do repositorio $RepoName." }
    git remote add origin $url
    Write-Ok "remote origin apontando para $url"
  } else {
    gh repo create $RepoName "--$Visibility" --source . --remote origin --push
    if ($LASTEXITCODE -ne 0) { Fail "Falha ao criar o repositorio remoto." }
    Write-Ok "repositorio criado e enviado"
  }
} else {
  Write-Ok "remote origin ja existe: $origin"
}

Write-Step "Enviando para o GitHub"
git push -u origin $Branch
if ($LASTEXITCODE -ne 0) { Fail "Falha no git push." }

$remote = (git remote get-url origin)
Write-Host ""
Write-Ok "Publicado com sucesso!"
Write-Host "Repositorio: $remote"
Write-Host ""
Write-Host "Proximos passos sugeridos:" -ForegroundColor White
Write-Host "  - Importe o repositorio na Vercel (https://vercel.com/new)."
Write-Host "  - Cadastre as variaveis de ambiente do README."
Write-Host "  - Rode o deploy e teste /api/health."
