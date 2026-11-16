#!/usr/bin/env node
/**
 * Alterna o provider do Prisma entre sqlite (dev) e postgresql (produção).
 * Uso: node scripts/set-db-provider.mjs postgresql
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = resolve(__dirname, "../prisma/schema.prisma");
const target = (process.argv[2] || "").toLowerCase();

if (!["sqlite", "postgresql"].includes(target)) {
  console.error("Uso: node scripts/set-db-provider.mjs <sqlite|postgresql>");
  process.exit(1);
}

let schema = readFileSync(schemaPath, "utf8");
schema = schema.replace(/provider = "(sqlite|postgresql)"/, `provider = "${target}"`);

if (target === "postgresql") {
  // Supabase exige conexão direta para migrations (porta 5432).
  if (!schema.includes("directUrl")) {
    schema = schema.replace(
      /url\s+=\s+env\("DATABASE_URL"\)/,
      'url       = env("DATABASE_URL")\n  directUrl = env("DIRECT_URL")',
    );
  }
} else {
  schema = schema.replace(/\n\s*directUrl\s+=\s+env\("DIRECT_URL"\)/, "");
}

writeFileSync(schemaPath, schema);
console.log(`✅ Provider do Prisma alterado para: ${target}`);
if (target === "postgresql") {
  console.log("   Configure DATABASE_URL (pooler 6543) e DIRECT_URL (5432) e rode: npx prisma db push");
} else {
  console.log('   Configure DATABASE_URL="file:./dev.db" no .env');
}
