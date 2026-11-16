import { prisma } from "./prisma";
import { buildPlan, computeShares } from "./finance";
import { addMonths } from "./months";
import { getActiveMonth } from "./queries";

/**
 * Motor automático de parcelas (rollover).
 *
 * As parcelas já são materializadas mês a mês na criação da compra — isso torna
 * a "virada" determinística (6 de 12 vira 7 de 12 simplesmente porque o mês
 * mudou) e evita inconsistências. O rollover:
 *   1. arquiva os planos cuja última parcela já passou;
 *   2. cria a parcela do próximo mês para receitas/despesas recorrentes;
 *   3. garante lançamentos "somente no próximo mês";
 *   4. fecha o ciclo atual e abre o próximo.
 */
export async function runRollover(activeMonth?: string) {
  const active = activeMonth ?? (await getActiveMonth());
  const next = addMonths(active, 1);
  const now = new Date();
  let archived = 0;
  let recurringCreated = 0;

  await prisma.$transaction(async (db) => {
    const transactions = await db.transaction.findMany({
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
      where: { recurring: true, status: "CONFIRMED" },
    });

    for (const tx of recurring) {
      const exists = await db.installment.findUnique({
        where: {
          transactionId_referenceMonth: { transactionId: tx.id, referenceMonth: next },
        },
      });
      if (exists) continue;

      const shares = computeShares(tx.amount, tx.ownership, tx.splitMinePercent);
      await db.installment.create({
        data: {
          transactionId: tx.id,
          referenceMonth: next,
          number: 1,
          total: 1,
          amount: tx.amount,
          mineAmount: shares.mine,
          thirdAmount: shares.third,
        },
      });
      recurringCreated += 1;
    }

    const deferred = await db.transaction.findMany({
      where: {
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
      where: { month: active },
      update: { status: "CLOSED", closedAt: now },
      create: { month: active, status: "CLOSED", closedAt: now },
    });
    await db.monthlyCycle.upsert({
      where: { month: next },
      update: { status: "OPEN", closedAt: null },
      create: { month: next, status: "OPEN" },
    });
    await db.setting.upsert({
      where: { key: "activeMonth" },
      update: { value: next },
      create: { key: "activeMonth", value: next },
    });
    await db.setting.upsert({
      where: { key: "lastRollover" },
      update: { value: now.toISOString() },
      create: { key: "lastRollover", value: now.toISOString() },
    });
    await db.auditLog.create({
      data: {
        action: "ROLLOVER",
        detail: `${active} → ${next} | ${archived} parcelas arquivadas | ${recurringCreated} recorrências criadas`,
      },
    });
  });

  return { from: active, to: next, archived, recurringCreated };
}
