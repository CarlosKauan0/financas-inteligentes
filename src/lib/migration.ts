import { prisma } from "./prisma";
import { settingKey } from "./settings";

/**
 * Migração suave do modelo single-user para multiusuário.
 *
 * Os dados antigos têm `userId = null`. O PRIMEIRO usuário cadastrado no sistema
 * reivindica esses registros. A operação é protegida por advisory lock no
 * PostgreSQL e por uma checagem de contagem dentro da transação, evitando que
 * dois cadastros simultâneos reivindiquem os mesmos dados.
 */
export async function claimLegacyData(userId: string): Promise<boolean> {
  const isPostgres = (process.env.DATABASE_URL || "").startsWith("postgres");

  return prisma.$transaction(async (tx) => {
    if (isPostgres) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(918273645)`;
    }

    const users = await tx.user.findMany({ select: { id: true }, take: 2 });
    if (users.length !== 1 || users[0]?.id !== userId) return false;

    await tx.person.updateMany({ where: { userId: null }, data: { userId } });
    await tx.card.updateMany({ where: { userId: null }, data: { userId } });
    await tx.transaction.updateMany({ where: { userId: null }, data: { userId } });
    await tx.monthlyCycle.updateMany({ where: { userId: null }, data: { userId } });
    await tx.auditLog.updateMany({ where: { userId: null }, data: { userId } });

    // Perfil legado (id "me"): associa ao primeiro usuário (removendo eventual perfil vazio criado antes).
    const legacyProfiles = await tx.userProfile.findMany({ where: { userId: null } });
    if (legacyProfiles.length > 0) {
      const existingProfile = await tx.userProfile.findUnique({ where: { userId } });
      if (existingProfile && existingProfile.id !== legacyProfiles[0]!.id) {
        await tx.userProfile.delete({ where: { id: existingProfile.id } });
      }
      await tx.userProfile.update({ where: { id: legacyProfiles[0]!.id }, data: { userId } });
    }

    // Configurações legadas: renomeia as chaves para o formato por usuário.
    const legacySettings = await tx.setting.findMany({ where: { userId: null } });
    for (const setting of legacySettings) {
      const targetKey = settingKey(userId, setting.key);
      const exists = await tx.setting.findUnique({ where: { key: targetKey } });
      if (exists) {
        await tx.setting.delete({ where: { key: setting.key } });
      } else {
        await tx.setting.update({
          where: { key: setting.key },
          data: { key: targetKey, userId },
        });
      }
    }

    // Conexões Pluggy definidas por variável de ambiente pertencem ao dono legado.
    const envItems = (process.env.PLUGGY_ITEM_ID || "")
      .split(/[,;\n]+/)
      .map((value) => value.trim())
      .filter(Boolean);
    for (const itemId of envItems) {
      try {
        await tx.pluggyConnection.upsert({
          where: { itemId },
          update: { userId },
          create: { userId, itemId, connectorName: "Pluggy (legado)" },
        });
      } catch {
        // Se o item já pertencer a outro usuário, mantém como está.
      }
    }

    await tx.auditLog.create({
      data: { userId, action: "LEGACY_CLAIM", detail: "Dados do modo single-user vinculados à primeira conta." },
    });

    return true;
  });
}

/** Garante que o usuário tenha um perfil financeiro. */
export async function ensureUserProfile(userId: string, fallbackName = "Você") {
  const existing = await prisma.userProfile.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.userProfile.create({
    data: { userId, name: fallbackName },
  });
}
