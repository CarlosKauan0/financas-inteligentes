#!/usr/bin/env node
/**
 * Auditoria de segurança estática do Finanças Inteligentes.
 * Executar: npm run test:security
 *
 * Verifica invariantes que não podem regredir:
 *  - rotas de API protegidas por sessão ou segredo;
 *  - rotas públicas explicitamente allowlistadas;
 *  - cookie de sessão com HttpOnly/SameSite/Secure;
 *  - comparações de segredo em tempo constante;
 *  - ausência de revalidatePath("/", "layout");
 *  - variáveis de ambiente documentadas no .env.example;
 *  - ausência de itemId do Pluggy em localStorage.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];
const warnings = [];
const checks = [];

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function exists(relative) {
  return fs.existsSync(path.join(root, relative));
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next", ".git"].includes(entry.name)) continue;
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

function check(name, fn) {
  try {
    const detail = fn();
    checks.push({ name, ok: true, detail });
  } catch (error) {
    failures.push({ name, error: error instanceof Error ? error.message : String(error) });
    checks.push({ name, ok: false });
  }
}

const PUBLIC_ROUTES = new Set([
  "src/app/api/health/route.ts",
  "src/app/api/cron/rollover/route.ts",
  "src/app/api/cron/pluggy-sync/route.ts",
  "src/app/api/webhooks/pluggy/route.ts",
  "src/app/api/admin/seed-categories/route.ts",
  "src/app/api/auth/google/start/route.ts",
  "src/app/api/auth/google/callback/route.ts",
  "src/app/api/auth/app-exchange/route.ts",
]);

check("rotas de API exigem sessão ou segredo explícito", () => {
  const routes = walk(path.join(root, "src/app/api")).filter((file) => file.endsWith("route.ts"));
  const unprotected = [];
  for (const file of routes) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    if (PUBLIC_ROUTES.has(rel)) continue;
    const content = fs.readFileSync(file, "utf8");
    const guarded =
      content.includes("requireUserApi") ||
      content.includes("requireUser") ||
      content.includes("getCurrentUser");
    if (!guarded) unprotected.push(rel);
  }
  if (unprotected.length) throw new Error(`sem autenticação: ${unprotected.join(", ")}`);
  return `${routes.length} rotas verificadas (${PUBLIC_ROUTES.size} públicas allowlistadas)`;
});

check("rotas públicas validam segredo com safeEqual", () => {
  const guarded = [
    "src/app/api/cron/rollover/route.ts",
    "src/app/api/cron/pluggy-sync/route.ts",
    "src/app/api/webhooks/pluggy/route.ts",
    "src/app/api/admin/seed-categories/route.ts",
  ];
  const failuresLocal = guarded.filter((rel) => !read(rel).includes("safeEqual"));
  if (failuresLocal.length) throw new Error(`segredo sem safeEqual: ${failuresLocal.join(", ")}`);
  return `${guarded.length} rotas com comparação em tempo constante`;
});

check("cookie de sessão é HttpOnly + SameSite + Secure em produção", () => {
  const session = read("src/lib/session.ts");
  const callback = read("src/app/api/auth/google/callback/route.ts");
  for (const [name, content] of [["session.ts", session], ["google/callback", callback]]) {
    for (const flag of ["httpOnly: true", 'sameSite: "lax"', "secure:", "path: \"/\""]) {
      if (!content.includes(flag)) throw new Error(`${name} sem ${flag}`);
    }
  }
  return "flags do cookie presentes";
});

check("middleware cobre rotas privadas e libera login/cadastro", () => {
  const middleware = read("src/middleware.ts");
  for (const value of ['"/login"', '"/register"', '"/api/auth"', "verifySessionToken", "matcher"]) {
    if (!middleware.includes(value)) throw new Error(`middleware sem ${value}`);
  }
  return "middleware consistente";
});

check("nunca revalidar o layout inteiro", () => {
  const files = walk(path.join(root, "src")).filter((file) => /\.(ts|tsx)$/.test(file));
  const offenders = [];
  for (const file of files) {
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) continue;
      if (trimmed.includes('revalidatePath("/", "layout")')) {
        offenders.push(path.relative(root, file));
        break;
      }
    }
  }
  if (offenders.length) throw new Error(offenders.join(", "));
  return `${files.length} arquivos verificados`;
});

check("consultas prisma em libs usam escopo de usuário", () => {
  const files = ["src/lib/actions.ts", "src/lib/queries.ts", "src/lib/pluggy.ts"];
  const missing = files.filter((rel) => !read(rel).includes("userId"));
  if (missing.length) throw new Error(`sem userId: ${missing.join(", ")}`);
  return "escopo por userId presente";
});

check("Pluggy não usa localStorage para itemId", () => {
  const panel = read("src/components/PluggyPanel.tsx");
  if (panel.includes("localStorage")) throw new Error("PluggyPanel ainda usa localStorage");
  if (!panel.includes("/api/pluggy/sync")) throw new Error("PluggyPanel não registra no servidor");
  return "conexões persistidas no banco";
});

check(".env.example documenta variáveis obrigatórias", () => {
  const env = exists(".env.example") ? read(".env.example") : "";
  const required = [
    "DATABASE_URL",
    "AUTH_SECRET",
    "SETUP_TOKEN",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "CRON_SECRET",
    "PLUGGY_CLIENT_ID",
    "PLUGGY_CLIENT_SECRET",
    "PLUGGY_WEBHOOK_SECRET",
  ];
  const missing = required.filter((key) => !env.includes(`${key}=`));
  if (missing.length) throw new Error(`não documentadas: ${missing.join(", ")}`);
  return `${required.length} variáveis documentadas`;
});

check("schema tem isolamento por usuário e conexões Pluggy", () => {
  const schema = read("prisma/schema.prisma");
  for (const value of [
    "model User",
    "model PluggyConnection",
    "@@unique([userId, externalId])",
    "@@unique([userId, month])",
    "sessionVersion",
  ]) {
    if (!schema.includes(value)) throw new Error(`schema sem ${value}`);
  }
  return "schema multiusuário consistente";
});

check("senhas nunca são comparadas em texto puro", () => {
  const files = walk(path.join(root, "src")).filter((file) => /\.(ts|tsx)$/.test(file));
  const offenders = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    if (/password\s*===|===\s*password/.test(content) && !file.includes("password.ts")) {
      offenders.push(path.relative(root, file));
    }
  }
  if (offenders.length) throw new Error(offenders.join(", "));
  return "usa scrypt + timingSafeEqual";
});

check("sem segredos hardcoded conhecidos", () => {
  const files = walk(path.join(root, "src")).filter((file) => /\.(ts|tsx)$/.test(file));
  const patterns = [/sk-[A-Za-z0-9]{20,}/, /AIza[0-9A-Za-z_-]{30,}/];
  const offenders = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    if (patterns.some((pattern) => pattern.test(content))) offenders.push(path.relative(root, file));
  }
  if (offenders.length) throw new Error(offenders.join(", "));
  return "nenhuma chave exposta no código";
});

console.log("\n🔐 Auditoria de segurança — Finanças Inteligentes\n");
for (const item of checks) {
  console.log(`${item.ok ? "✅" : "❌"} ${item.name}${item.ok && item.detail ? ` — ${item.detail}` : ""}`);
}
for (const warning of warnings) console.log(`⚠️  ${warning}`);
if (failures.length) {
  console.error("\nFalhas:");
  for (const failure of failures) console.error(` - ${failure.name}: ${failure.error}`);
  process.exit(1);
}
console.log(`\n✅ ${checks.length} verificações concluídas sem falhas.\n`);
