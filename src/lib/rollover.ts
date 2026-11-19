import { prisma } from "./prisma";
import { buildPlan, computeShares } from "./finance";
import { addMonths } from "./months";
import { getActiveMonthFor, settingKey } from "./settings";

/**
 * Motor automático de parcelas (rollover), executado por usuário.
 *
 * As parcelas já são materializadas mês a mês na criação da compra — isso torna
 * a "virada" determinística (6 de 12 vira 7 de 12 simplesmente porque o mês
 * mudou) e evita inconsistências. O rollover:
 *   1. arquiva os planos cuja última parcela já passou;
 *   2. cria a parcela do próximo mês para receitas/despesas recorrentes;
 *   3. garante lançamentos "somente no próximo mês";
 *   4. fecha o ciclo atual e abre o próximo.
 */
export async function runRollover(activeMonth?: string, userId?: string) {
  if (!userId) throw new Error("runRollover requer userId.");

  const active = activeMonth ?? (await getActiveMonthFor(userId));
  const next = addMonths(active, 1);
  const now = new Date();
  let archived = 0;
  let recurringCreated = 0;

  await prisma.$transaction(async (db) => {
    const transactions = await db.transaction.findMany({
      where: { userId },
      select: {
        id: true,
        firstReferenceMonth: true,
        installmentsTotal: true,
        recurring: true,
        status: true,
      },
    });

    const endedIds = transactions
      .filter(
        (tx) =>
          !tx.recurring &&
          tx.status !== "PENDING_TRIAGE" &&
          addMonths(tx.firstReferenceMonth, tx.installmentsTotal - 1) <= active,
      )
      .map((tx) => tx.id);

    if (endedIds.length > 0) {
      const result = await db.installment.updateMany({
        where: { transactionId: { in: endedIds }, archived: false },
        data: { archived: true },
      });
      archived = result.count;
    }

    const recurring = await db.transaction.findMany({
      where: { userId, recurring: true, status: "CONFIRMED" },
    });

    if (recurring.length > 0) {
      const existingNext = await db.installment.findMany({
        where: {
          referenceMonth: next,
          transactionId: { in: recurring.map((tx) => tx.id) },
        },
        select: { transactionId: true },
      });
      const existingSet = new Set(existingNext.map((row) => row.transactionId));
      const toCreate = recurring
        .filter((tx) => !existingSet.has(tx.id))
        .map((tx) => {
          const shares = computeShares(tx.amount, tx.ownership, tx.splitMinePercent);
          return {
            transactionId: tx.id,
            referenceMonth: next,
            number: 1,
            total: 1,
            amount: tx.amount,
            mineAmount: shares.mine,
            thirdAmount: shares.third,
          };
        });

      if (toCreate.length > 0) {
        await db.installment.createMany({ data: toCreate });
        recurringCreated += toCreate.length;
      }
    }

    const deferred = await db.transaction.findMany({
      where: {
        userId,
        deferredToNext: true,
        status: "CONFIRMED",
        firstReferenceMonth: next,
      },
      include: { installments: true },
    });

    for (const tx of deferred) {
      if (tx.installments.length > 0) continue;
      const plan = buildPlan({
        amount: tx.amount,
        installmentsTotal: tx.installmentsTotal,
        ownership: tx.ownership,
        splitMinePercent: tx.splitMinePercent,
        firstReferenceMonth: tx.firstReferenceMonth,
      });
      await db.installment.createMany({
        data: plan.map((item) => ({ transactionId: tx.id, ...item })),
      });
      recurringCreated += 1;
    }

    await db.monthlyCycle.upsert({
      where: { userId_month: { userId, month: active } },
      update: { status: "CLOSED", closedAt: now },
      create: { userId, month: active, status: "CLOSED", closedAt: now },
    });
    await db.monthlyCycle.upsert({
      where: { userId_month: { userId, month: next } },
      update: { status: "OPEN", closedAt: null },
      create: { userId, month: next, status: "OPEN" },
    });

    const activeMonthKey = settingKey(userId, "activeMonth");
    const lastRolloverKey = settingKey(userId, "lastRollover");
    await db.setting.upsert({
      where: { key: activeMonthKey },
      update: { value: next, userId },
      create: { key: activeMonthKey, value: next, userId },
    });
    await db.setting.upsert({
      where: { key: lastRolloverKey },
      update: { value: now.toISOString(), userId },
      create: { key: lastRolloverKey, value: now.toISOString(), userId },
    });
    await db.auditLog.create({
      data: {
        userId,
        action: "ROLLOVER",
        detail: `${active} → ${next} | ${archived} parcelas arquivadas | ${recurringCreated} recorrências criadas`,
      },
    });
  });

  return { from: active, to: next, archived, recurringCreated };
}

export type RolloverAllResult = {
  userId: string;
  email: string;
  ok: boolean;
  result?: { from: string; to: string; archived: number; recurringCreated: number };
  error?: string;
};

/** Executa a virada para todos os usuários (usado pelo cron da Vercel). */
export async function runRolloverForAllUsers(): Promise<RolloverAllResult[]> {
  const users = await prisma.user.findMany({ select: { id: true, email: true } });
  const results: RolloverAllResult[] = [];

  for (const user of users) {
    try {
      const result = await runRollover(undefined, user.id);
      results.push({ userId: user.id, email: user.email, ok: true, result });
    } catch (error) {
      results.push({
        userId: user.id,
        email: user.email,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return results;
}
