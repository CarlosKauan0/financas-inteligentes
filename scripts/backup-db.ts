/**
 * Backup somente-leitura das tabelas atuais para JSON (inclui tabelas multiusuário).
 * Uso: npx tsx scripts/backup-db.ts
 * O arquivo é gravado em backups/ e não deve ser commitado.
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

async function main() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(process.cwd(), "backups");
  fs.mkdirSync(dir, { recursive: true });

  const [
    users,
    userProfiles,
    persons,
    cards,
    categories,
    transactions,
    installments,
    monthlyCycles,
    settings,
    auditLogs,
    pluggyConnections,
  ] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        googleId: true,
        avatarUrl: true,
        emailVerified: true,
        sessionVersion: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.userProfile.findMany(),
    prisma.person.findMany(),
    prisma.card.findMany(),
    prisma.category.findMany(),
    prisma.transaction.findMany(),
    prisma.installment.findMany(),
    prisma.monthlyCycle.findMany(),
    prisma.setting.findMany(),
    prisma.auditLog.findMany(),
    prisma.pluggyConnection.findMany(),
  ]);

  const payload: Record<string, unknown[]> = {
    User: users,
    UserProfile: userProfiles,
    Person: persons,
    Card: cards,
    Category: categories,
    Transaction: transactions,
    Installment: installments,
    MonthlyCycle: monthlyCycles,
    Setting: settings,
    AuditLog: auditLogs,
    PluggyConnection: pluggyConnections,
  };

  const file = path.join(dir, `backup-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
  console.log(`Backup gravado em ${file}`);
  for (const [table, rows] of Object.entries(payload)) {
    console.log(` - ${table}: ${rows.length} registros`);
  }
}

main()
  .catch((error) => {
    console.error("Falha no backup:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
