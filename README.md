# 💰 Finanças Inteligentes

App pessoal de finanças open-source para **cartões compartilhados, parcelas e valores a receber de terceiros** — com simulador preditivo, insights automáticos, Open Finance (Pluggy), PWA instalável e APK Android via Capacitor.

> Feito para uso **multiusuário**: cada conta tem login próprio (e-mail/senha ou Google) e dados financeiros 100% isolados por `userId`. Todos os valores são tratados em **BRL (pt-BR)**.
> Regra central: a fatura mostra o valor **cheio**, mas o seu custo real é apenas a **sua parte**. A parte de terceiros vira cobrança automaticamente.

---

## ✨ O que o app faz

| Módulo | O que resolve |
|---|---|
| **Dashboard** | Saldo líquido do mês, faturas brutas × sua parte, a receber, risco de terceiros, histórico e projeção de 12 meses. |
| **Triagem (Inbox)** | Gastos capturados pelo Open Finance ou lançados rapidamente. Um toque atribui para você, para uma pessoa, divide (split) ou ignora. Auto-tag por regras. |
| **Valores a Receber** | Cobranças agrupadas por pessoa/mês, com itens, status pago/pendente, "marcar tudo pago", mensagem de WhatsApp e chave Pix. |
| **Despesas a Pagar** | Faturas por cartão (total × sua parte), terceiros expandíveis, avulsos, compras retidas para o próximo mês e virada do mês. |
| **Cartões** | Limite, fechamento, vencimento, comprometimento futuro e detalhamento por lançamento. |
| **Consultor & Simulador** | "Posso gastar?", melhor mês para comprar, alívio das parcelas nos próximos 12 meses, fôlego por mês e insights de risco/vazamento. |
| **IA opcional** | Análise do mês via Gemini ou OpenAI. Sem chave, o motor de heurísticas local assume — o app continua 100% funcional. |
| **Gráficos** | Evolução de fatura, sua parte, a receber e saldo. |
| **Ajustes** | Perfil/Pix, renda, margem de segurança, pessoas, cartões, categorias, integrações (Open Finance), exportação CSV e sessões. |
| **PWA + APK** | Instalável no celular pelo navegador; shell Android (Capacitor) carregando o mesmo site/banco. |
| **Automação** | Rollover mensal manual e por Vercel Cron (para todos os usuários); webhook do Pluggy importa novas transações para a triagem. |

---

## 🧠 Regra de negócio (double-entry-lite)

Cada compra tem uma **titularidade**:

| Ownership | Fatura bruta | "Minha parte" | "A receber" |
|---|---:|---:|---:|
| `MINE` | valor cheio | valor cheio | — |
| `THIRD` | valor cheio | R$ 0 | valor cheio para a pessoa |
| `SPLIT` | valor cheio | `valor × splitMinePercent` | restante para a pessoa |

- O valor integral **sempre** entra na fatura do cartão (é o que o banco cobra).
- Apenas `mineAmount` entra no seu custo real.
- `thirdAmount` gera uma cobrança por pessoa e por mês. Marcar como pago **não** altera a fatura; apenas muda o caixa.
- Parcelas são **materializadas mês a mês** na criação da compra. `6 de 12` vira `7 de 12` naturalmente quando o mês muda.
- Compras de terceiros também ocupam limite do cartão — o app mostra esse risco.

### Fórmulas do resumo

```
minhaParteTotal   = Σ mineAmount (cartões + avulsos)
faturaTotal       = Σ amount dos lançamentos em cartão (inclui terceiros)
aReceberTotal     = Σ thirdAmount + receitas recorrentes de terceiros
aReceberPendente  = aReceberTotal − aReceberPago

saldoLiquido   = rendaPrópria + recebidos − faturaTotal − avulsosTotal
saldoProjetado = rendaBase + despesasDeTerceiros − faturaTotal − avulsosTotal
                 (equivale a: rendaBase − suaParteTotal, se todos pagarem)

riscoTerceiros = terceirosNosCartões / rendaBase
reserva        = rendaBase × margemSegurança%
```

No simulador:

```
parcela        = splitAmount(valor, parcelas)
margemDoMês    = livreProjetadoDoMês − parcela − reserva
🟢 seguro      → margem ≥ 0
🟡 atenção     → margem < 0, mas ainda dentro da reserva
🔴 compromete  → margem < −reserva
```

O "melhor mês" é o primeiro mês em que a compra fica segura; se já estiver segura hoje, recomenda o mês atual.

---

## 🧱 Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS** com UI própria no estilo shadcn (dark nativo, mobile-first)
- **Prisma 6** + **SQLite** no desenvolvimento e **PostgreSQL/Supabase** (ou Neon) em produção
- **Server Actions** para mutações; **Route Handlers** para API/webhooks
- **Autenticação multiusuário** com e-mail/senha (`scrypt`), **Google OAuth 2.0 + PKCE**, cookie **HMAC-SHA-256** versionado no banco e Edge Middleware
- **Capacitor 7** para o shell Android
- **Pluggy** para Open Finance por usuário (opcional)
- **Gemini/OpenAI** para análise por IA (opcional)

---

## 🚀 Rodar localmente

### Pré-requisitos

- **Node.js 20+** (recomendado 22 LTS) e npm 10+
- Git

### Passos

```bash
# 1. Instalar dependências (o postinstall já roda prisma generate)
npm install

# 2. Criar o .env local
#    Copie .env.example e ajuste os valores
cp .env.example .env

# 3. Criar o banco SQLite e popular com os dados de demonstração
npm run setup

# 4. Subir o app
npm run dev
```

Abra **http://localhost:3000/register** para criar a primeira conta informando o `SETUP_TOKEN` definido no `.env` (fallback: `APP_PASSWORD`, padrão local `financas2026`). A primeira conta reivindica automaticamente os dados de demonstração. Contas seguintes podem ser criadas normalmente com e-mail/senha ou **Entrar com Google**.

> No Windows, se o PowerShell bloquear `npm.ps1`, use `npm.cmd` / `npx.cmd` ou rode `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
> O PowerShell pode reportar exit code 1 mesmo quando o npm termina com sucesso; confira a saída.

### Resetar os dados de demonstração

```bash
npm run db:seed
```

O seed **apaga** os dados existentes e recria o cenário completo usando o mês atual como referência.

### Scripts úteis

| Comando | Função |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | `prisma generate` + build de produção |
| `npm start` | Servir o build |
| `npm run setup` | Generate + `db push` + seed |
| `npm run db:push` | Aplicar o schema no banco |
| `npm run db:seed` | Recriar dados de demonstração |
| `npm run db:studio` | Prisma Studio |
| `npm run db:provider postgresql` | Trocar o provider do schema para Postgres |
| `npm run db:provider sqlite` | Voltar o schema para SQLite |
| `npm test` | Testes de sessão, senha, redirect, e-mail, CSV e CSRF |
| `npm run test:security` | Auditoria estática de rotas, cookies, escopo e segredos |
| `npm run test:all` | Executa testes unitários e auditoria de segurança |
| `npm run icons` | Regerar ícones do PWA |
| `npm run cap:add` | Adicionar a plataforma Android |
| `npm run apk` | Gerar APK debug |

---

## 🌱 Dados de demonstração

O seed reproduz o cenário completo e cria **33 transações / 75 parcelas** (valores de referência em nov/2026, pois o seed é relativo ao mês atual).

- **Perfil:** Carlos · renda R$ 3.200 · Pix `carlos@exemplo.com` · margem 20%
- **Pessoas:** Mãe, Junior, Raquel, Michely e Pai (receita fixa)
- **Cartões:** PicPay (R$ 1.800) · Nubank (R$ 5.000) · Renner (R$ 1.200)

| Lançamento | Valor | Parcelas | Titularidade |
|---|---:|---:|---|
| Ração | R$ 160,00 | 5x | Minha |
| Compra Shopee | R$ 75,00 | 6x | Minha |
| Academia | R$ 1.200,00 | 10x | Minha |
| Bola | R$ 45,00 | 3x | Minha |
| Kit camisetas | R$ 200,00 | 4x | Minha |
| Calzone / Estacionamento | R$ 42,90 / R$ 12,00 | à vista | Minha |
| Real Debrid | R$ 19,90 | recorrente | Minha |
| Lourem - ingresso | R$ 17,00 | avulso | Minha |
| Celular | R$ 1.650,00 | 12x | Junior |
| Mercado | R$ 240,00 | 3x | Mãe (1 parcela paga) |
| Curso de inglês | R$ 1.080,00 | 6x | Mãe |
| Pix no crédito | R$ 241,54 | 2x | Junior |
| Fralda | R$ 36,99 | à vista | Michely |
| Presente | R$ 120,00 | 2x | Split 50/50 com Michely |
| Remédio | R$ 45,00 | avulso | Raquel |
| Sandália | R$ 150,00 | 3x | Raquel |
| Tênis (retido) | R$ 37,50 | próximo mês | Minha |
| iFood / Pix Mãe / Farmácia | R$ 58,70 / R$ 90,00 / R$ 24,90 | — | Fila de triagem |

**Resumo esperado em nov/2026:** faturas brutas **R$ 969,56** · minha parte **R$ 351,30** · a receber **R$ 1.005,26** (R$ 80,00 pago) · saldo líquido **R$ 2.248,44** · projetado se todos pagarem **R$ 3.173,70** · renda base **R$ 3.525,00** (salário + pensão).

> Como o seed usa o mês corrente, os rótulos de parcela e os totais podem variar se você rodá-lo em outro mês.

---

## 🗂️ Estrutura

```
financas-inteligentes/
├─ prisma/
│  ├─ schema.prisma          # modelo de dados multiusuário (SQLite/Postgres)
│  └─ seed.ts                # cenário de demonstração
├─ public/
│  ├─ manifest.webmanifest   # PWA
│  ├─ sw.js                  # service worker (network-first com versionamento)
│  └─ icons/                 # ícones gerados
├─ scripts/
│  ├─ set-db-provider.mjs    # alterna SQLite ↔ PostgreSQL
│  ├─ generate-icons.mjs     # gera PNG/ICO sem dependências
│  ├─ build-apk.mjs          # build Android debug
│  ├─ publish.ps1            # publica no GitHub (Windows)
│  └─ publish.sh             # publica no GitHub (Linux/macOS)
├─ src/
│  ├─ app/
│  │  ├─ page.tsx            # dashboard
│  │  ├─ error.tsx           # recuperação de erro de rota
│  │  ├─ global-error.tsx    # recuperação global
│  │  ├─ inbox/              # triagem
│  │  ├─ receber/            # valores a receber
│  │  ├─ despesas/           # despesas a pagar + rollover
│  │  ├─ cartoes/            # cartões
│  │  ├─ consultor/          # simulador + insights
│  │  ├─ graficos/           # gráficos
│  │  ├─ config/             # ajustes e conexões Open Finance
│  │  ├─ lancamento/[id]/    # edição de lançamento
│  │  ├─ login/ · register/ · offline/  # auth e fallback offline
│  │  └─ api/                # auth, summary, export, health, ai, pluggy, cron, admin
│  ├─ components/
│  ├─ lib/
│  │  ├─ finance.ts          # núcleo puro: resumo, projeção, simulador, insights, WhatsApp
│  │  ├─ queries.ts          # leituras isoladas por userId
│  │  ├─ actions.ts          # server actions com revalidação granular
│  │  ├─ rollover.ts         # virada de mês
│  │  ├─ pluggy.ts           # Open Finance (PluggyConnection)
│  │  ├─ ai.ts               # Gemini/OpenAI + fallback heurístico
│  │  ├─ categorize.ts       # auto-tag por palavras-chave
│  │  ├─ auth.ts             # sessões HMAC, scrypt, OAuth e requireUser()
│  │  └─ months.ts           # utilitários YYYY-MM
│  └─ middleware.ts          # proteção de rotas
├─ capacitor.config.ts
├─ vercel.json
└─ .github/workflows/android.yml
```

---

## 🔐 Variáveis de ambiente

Copie `.env.example` para `.env`. **Nunca** commite o `.env`.

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | ✅ | `file:./dev.db` no SQLite ou URL pooler do Postgres/Supabase. |
| `DIRECT_URL` | Postgres | Conexão direta (porta 5432) usada por `db push`/migrations. |
| `AUTH_SECRET` | ✅ | Segredo do cookie HMAC, 32+ caracteres aleatórios. |
| `SETUP_TOKEN` | Primeiro cadastro | Código exigido na primeira conta em `/register` para reivindicar dados legados (fallback: `APP_PASSWORD`). |
| `ADMIN_SECRET` | Opcional | Token para endpoints administrativos (`/api/admin/seed-categories`). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Opcional | Credenciais para login com Google (OAuth 2.0 + PKCE). |
| `GOOGLE_REDIRECT_URI` | Opcional | Sobrescreve o callback padrão (`/api/auth/google/callback`). |
| `AUTH_DISABLED` | — | `true` só em desenvolvimento local. Ignorado em produção. |
| `CRON_SECRET` | Deploy | Bearer token do Vercel Cron em `/api/cron/rollover`. |
| `NEXT_PUBLIC_APP_URL` | — | URL pública do site. |
| `PLUGGY_CLIENT_ID` / `PLUGGY_CLIENT_SECRET` | Opcional | Credenciais do Open Finance. |
| `PLUGGY_WEBHOOK_SECRET` | Opcional | Header `x-webhook-secret` do webhook. |
| `PLUGGY_ITEM_ID` | Legado | Conexão herdada na migração de bancos antigos para `PluggyConnection`. |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Opcional | Análise por IA (Google AI Studio). |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | Opcional | Alternativa à Gemini. |
| `APP_URL` | APK | URL que o shell Android carrega. |

> Gere segredos com `openssl rand -hex 32` (ou equivalente). **Não** reutilize senhas de outros serviços.

### Configuração do Google OAuth (opcional)

No Google Cloud Console, cadastre como Authorized Redirect URIs:
- Produção: `https://SEU-APP.vercel.app/api/auth/google/callback`
- Desenvolvimento: `http://localhost:3000/api/auth/google/callback`

---

## 🗄️ Banco: SQLite local → PostgreSQL em produção

O schema nasce com `provider = "sqlite"` para rodar sem instalar nada. Para produção:

```bash
# 1. Trocar o provider (adiciona directUrl)
npm run db:provider postgresql

# 2. Configurar DATABASE_URL (pooler 6543) e DIRECT_URL (5432) no .env
# 3. Aplicar o schema
npx prisma db push

# 4. Opcional: popular demonstração (APAGA os dados!)
npm run db:seed
```

No Supabase, use **Project Settings → Database → Connection string**:

- `DATABASE_URL`: pooler na porta `6543`, com `?pgbouncer=true&connection_limit=1`
- `DIRECT_URL`: conexão direta na porta `5432`
- Se a senha tiver caracteres especiais, faça URL-encode.

Para voltar ao SQLite local:

```bash
npm run db:provider sqlite
# e ajuste DATABASE_URL="file:./dev.db"
```

> ⚠️ O provider é estático no `schema.prisma`. Se você fizer deploy na Vercel com o schema em SQLite e um banco Postgres, o build/runtime falha. **O schema precisa estar em `postgresql` no commit que a Vercel vai buildar.**

### Migração de dados legados

Ao atualizar de uma base antiga, `prisma db push` adiciona as colunas `userId` e as tabelas `User` e `PluggyConnection`. Quando a primeira conta é criada em `/register` com `SETUP_TOKEN`, a rotina `claimLegacyData()` vincula os registros órfãos (`userId = null`), configurações e o `PLUGGY_ITEM_ID` legado ao proprietário — protegida por *advisory lock* no PostgreSQL.

---

## ☁️ Deploy grátis (Vercel Hobby + Supabase/Neon)

Custo-alvo: **R$ 0**. Vercel Hobby, Supabase free (ou Neon free), GitHub free. Limites podem mudar — confira os provedores.

### 1. Banco

1. Crie um projeto no [Supabase](https://supabase.com) (ou [Neon](https://neon.tech)).
2. Copie a URL do pooler e a URL direta.
3. Rode localmente, apontando para o banco de produção:

```bash
npm run db:provider postgresql
npx prisma db push
# opcional, apenas se quiser os dados de demonstração:
# npm run db:seed
```

> O free tier do Supabase pausa projetos após alguns dias sem atividade. Para uso pessoal diário isso raramente acontece; se pausar, restaure no painel. O Neon tem autosuspend com cold start rápido e é uma boa alternativa.

### 2. Vercel

**Opção A — GitHub + painel da Vercel (recomendado)**

1. Publique o repositório no GitHub (veja a seção abaixo).
2. Em [vercel.com/new](https://vercel.com/new), importe o repositório.
3. Framework: **Next.js** (detectado automaticamente). Build: `npm run build`.
4. Cadastre as variáveis de ambiente de produção:

```env
DATABASE_URL
DIRECT_URL
AUTH_SECRET
SETUP_TOKEN
CRON_SECRET
NEXT_PUBLIC_APP_URL=[https://seu-app.vercel.app](https://seu-app.vercel.app)
APP_URL=[https://seu-app.vercel.app](https://seu-app.vercel.app)
# opcionais:
ADMIN_SECRET
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
PLUGGY_CLIENT_ID
PLUGGY_CLIENT_SECRET
PLUGGY_WEBHOOK_SECRET
GEMINI_API_KEY
GEMINI_MODEL
```

5. Deploy. Abra `/register`, crie a primeira conta usando o `SETUP_TOKEN` e teste o login em `/login`.
6. Verifique `https://seu-app.vercel.app/api/health` → `{ "status": "ok" }`.

**Opção B — CLI**

```bash
npx vercel login
npx vercel --prod
# configure as envs no painel ou com:
npx vercel env add DATABASE_URL production
# ...
```

### 3. Cron de rollover

`vercel.json` já agenda:

```json
{ "crons": [{ "path": "/api/cron/rollover", "schedule": "0 3 1 * *" }] }
```

- Roda dia 1 de cada mês às 03:00 UTC e executa a virada mensal para **todos os usuários**.
- A Vercel envia `Authorization: Bearer $CRON_SECRET`; o endpoint também aceita `x-cron-secret`.
- No plano Hobby, crons têm limite de execução diária; um agendamento mensal está dentro do limite.
- O rollover também pode ser disparado manualmente em **Despesas → Fechar mês e avançar**.

### Checklist pós-deploy

- [ ] `/register` cria conta e `/login` autentica (e-mail/senha ou Google)
- [ ] Dashboard mostra o mês ativo correto
- [ ] `/api/health` responde `ok`
- [ ] Criar um lançamento de teste e apagar
- [ ] Exportar CSV
- [ ] Rodar o rollover manualmente e conferir o novo mês
- [ ] (Se usar Pluggy) conectar banco em **Ajustes → Open Finance** e testar sincronização/webhook
- [ ] Instalar o PWA no celular

---

## 🏦 Open Finance (Pluggy)

Cada usuário conecta e gerencia o próprio banco diretamente pela interface, com conexões isoladas na tabela `PluggyConnection`.

1. Crie uma conta em [dashboard.pluggy.ai](https://dashboard.pluggy.ai) e pegue `clientId`/`clientSecret`.
2. Preencha `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET` no ambiente.
3. No app, acesse **Ajustes → Open Finance**, clique em **Gerar connect token** e conclua a conexão no widget da Pluggy.
4. Clique em **Sincronizar transações** — os últimos 120 dias entram como `PENDING_TRIAGE`.
5. Configure o webhook no painel da Pluggy:

```
POST [https://seu-app.vercel.app/api/webhooks/pluggy](https://seu-app.vercel.app/api/webhooks/pluggy)
Header: x-webhook-secret: <PLUGGY_WEBHOOK_SECRET>
Body: { "event": "...", "itemId": "...", "transactionIds": ["..."] }
```

O webhook identifica o usuário dono da conexão em `PluggyConnection` e importa as transações para a triagem, com categoria sugerida e vínculo de cartão por `externalId`/nome.

> O app **não** movimenta dinheiro nem escreve no banco do Open Finance. A integração é somente leitura. Sem credenciais, o fluxo manual continua funcionando.

---

## 🤖 IA opcional

- **Gemini:** crie uma chave gratuita no Google AI Studio e defina `GEMINI_API_KEY` (modelo padrão `gemini-2.0-flash`).
- **OpenAI:** alternativa com `OPENAI_API_KEY` (`gpt-4o-mini`).
- A chave fica **somente no servidor** e nunca vai ao navegador.
- Sem chave, `/api/ai/insights` devolve a análise heurística local; a interface mostra "modo heurístico local".
- O endpoint de categorização (`/api/ai/categorize`) usa regras determinísticas, sem custo.

---

## 📱 PWA e APK Android

### PWA

Em produção (HTTPS), o service worker é registrado automaticamente. No Chrome Android: menu → **Adicionar à tela inicial**. No iPhone: Safari → Compartilhar → **Adicionar à Tela de Início**.

O service worker usa **network-first** para navegação (dados financeiros nunca ficam em cache), cache versionado para assets estáticos (com atualização automática a cada deploy) e fallback para `/offline`.

### APK (Capacitor)

O APK é um **shell WebView** que carrega a URL pública do site — o mesmo banco e as mesmas atualizações, sem recompilar o app a cada mudança.

Pré-requisitos: JDK 21 + Android SDK (Android Studio). Depois:

```bash
# 1. Adicionar a plataforma (uma vez)
npm run cap:add

# 2. Definir a URL do site publicado (no .env ou no ambiente)
# APP_URL=[https://seu-app.vercel.app](https://seu-app.vercel.app)

# 3. Sincronizar e compilar
npm run apk
```

Saída:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

Para testar no emulador local, use `APP_URL=http://10.0.2.2:3000`.

**Build na nuvem:** o workflow `.github/workflows/android.yml` roda manualmente (`workflow_dispatch`) ou em tags `apk-*`. Cadastre o secret `APP_URL` no GitHub. O artefato `financas-inteligentes-debug` fica disponível na execução.

> O APK gerado é **debug**, adequado para uso pessoal e instalação direta. Publicação na Play Store exige assinatura release, keystore e configuração adicionais.

---

## 🐙 Publicar no GitHub

O projeto já está pronto para ser versionado. Use um dos scripts:

```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File scripts/publish.ps1
```

```bash
# Linux/macOS
bash scripts/publish.sh
```

O script verifica `git` e `gh`, inicializa o repositório, faz commit do que estiver pendente, cria o repositório `financas-inteligentes` e envia para `origin`.

**Se o GitHub CLI não estiver instalado**, faça manualmente:

```bash
git init -b main
git add .
git commit -m "feat: finanças inteligentes"
# crie o repositório em [https://github.com/new](https://github.com/new) (sem README)
git remote add origin [https://github.com/SEU_USUARIO/financas-inteligentes.git](https://github.com/SEU_USUARIO/financas-inteligentes.git)
git push -u origin main
```

> O `.gitignore` já protege `.env`, `node_modules`, `.next`, `prisma/*.db` e `android/`. **Confira `git status` antes do primeiro push** e nunca force o commit de segredos.

---

## 🔌 API

| Rota | Método | Descrição |
|---|---|---|
| `/api/health` | GET | Healthcheck público (banco conectado). |
| `/api/auth/google/callback` | GET | Callback do Google OAuth 2.0 + PKCE. |
| `/api/summary?mes=YYYY-MM` | GET | Resumo completo do mês + projeção + insights. |
| `/api/export?mes=YYYY-MM` | GET | CSV do mês (UTF-8 BOM, separador `;`). |
| `/api/ai/insights` | POST | Análise do mês (IA ou fallback heurístico). Body: `{ "month": "YYYY-MM" }`. |
| `/api/ai/categorize` | POST | Categoria/titularidade sugeridas. Body: `{ "description": "..." }`. |
| `/api/pluggy/connect-token` | POST | Gera connect token do Pluggy para o usuário autenticado. |
| `/api/pluggy/sync` | POST | Sincroniza um item vinculado ao usuário. Body: `{ "itemId": "..." }`. |
| `/api/webhooks/pluggy` | POST | Webhook autenticado por `x-webhook-secret`. |
| `/api/cron/rollover` | GET/POST | Rollover mensal de todos os usuários (`Authorization: Bearer $CRON_SECRET`). |
| `/api/admin/seed-categories` | POST | Seed administrativo protegido por `ADMIN_SECRET`. |

Todas as rotas, exceto health/auth/webhook/cron/admin e assets públicos, exigem sessão válida.

---

## 🛡️ Multiusuário, segurança e privacidade

| Recurso | Como funciona |
|---|---|
| **Isolamento de dados** | Toda leitura/escrita passa por `requireUser()` e filtra por `userId`; IDs de outra conta retornam "não encontrado". |
| **Cadastro e senhas** | `/register` cria contas com e-mail e senha hasheada via `scrypt`. A primeira conta exige `SETUP_TOKEN` para reivindicar dados legados. |
| **Google OAuth** | `/login` suporta "Entrar com Google" via OAuth 2.0 + PKCE, com `id_token` validado contra o JWKS do Google. |
| **Sessão** | Cookie `fin_session` `HttpOnly`, `SameSite=Lax`, `Secure` em produção, assinado com HMAC-SHA-256 (`AUTH_SECRET`) e `sessionVersion` validada no banco. |
| **Sair de todos** | Incrementa `sessionVersion` no banco e invalida instantaneamente todas as sessões ativas. |
| **Proteções extras** | Login com throttle em memória (10 tentativas / 10 min por IP), webhooks autenticados por segredo, cron com Bearer token e headers de segurança em `next.config.mjs` (`nosniff`, `frame-options`, `referrer-policy`, `permissions-policy`). |
| **Privacidade** | Nenhuma chave de IA ou credencial de banco chega ao cliente. Não há telemetria própria; os dados ficam no seu banco (Supabase/Neon). |

### Limitações conhecidas

- **Contas independentes:** embora o app seja multiusuário, cada conta é isolada — ainda não há papéis (admin/membro) nem compartilhamento em tempo real de uma mesma carteira entre logins diferentes.
- Throttle de login em memória não é distribuído entre instâncias serverless.
- O APK é um shell remoto: sem internet, ele não abre o site (o PWA tem fallback offline limitado).
- A Pluggy importa os últimos **120 dias** por sincronização.
- IA é opcional e não substitui aconselhamento financeiro.
- O app não paga contas nem movimenta dinheiro.

---

## 🧪 Testes e verificações

```bash
# testes unitários (sessão, senha, redirect, e-mail, CSV e CSRF)
npm test

# auditoria estática de segurança (rotas, cookies, escopo e segredos)
npm run test:security

# rodar todos os testes
npm run test:all

# build de produção e healthcheck
npm run build
curl http://localhost:3000/api/health
```

Fluxo funcional para testar manualmente:

1. Crie uma conta em `/register` (ou entre em `/login`).
2. Em `/inbox`, atribua um gasto para uma pessoa.
3. Em `/receber`, confira a cobrança e clique em ✓ (pago).
4. Copie a mensagem de WhatsApp e confira parcelas + Pix.
5. Em `/consultor`, simule R$ 250 em 5x (verde) e R$ 5.000 à vista (vermelho).
6. Em `/despesas`, rode **Fechar mês e avançar** e confira o novo mês.
7. Para restaurar o demo: `npm run db:seed`.

---

## 🧭 Decisões de implementação

- **Parcelas materializadas** em vez de calculadas na leitura: histórico determinístico, rollover simples e consultas rápidas.
- **Valores derivados no servidor** e funções puras compartilhadas com o cliente, para o simulador usar exatamente as mesmas regras do dashboard.
- **Arquivamento não apaga:** planos concluídos ficam visíveis em meses anteriores.
- **Retenção/recorrência** replicadas no rollover; compras "somente no próximo mês" entram no mês seguinte.
- **Revalidação granular e resiliência de UI:** `revalidateApp()` revalida apenas as rotas necessárias sem desmontar o layout inteiro, Server Actions preservam `NEXT_REDIRECT` com tratamento amigável de erros e `error.tsx` / `global-error.tsx` fornecem telas de recuperação.
- **Sem dependências de UI pesadas:** Tailwind + componentes próprios, ícones gerados por script.
- **Open Finance e IA opcionais:** o app funciona completamente sem essas integrações.

---

## 📄 Licença

Distribuído sob a licença **MIT**. Veja o arquivo [LICENSE](./LICENSE) para mais detalhes.

> Aviso: este projeto é uma ferramenta de organização pessoal e não oferece garantia financeira — confira sempre os valores diretamente na fatura do seu banco.
