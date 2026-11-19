import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPlan, cleanDescription } from "@/lib/finance";
import { addMonths, currentMonthKey, isValidMonthKey } from "@/lib/months";
import { resolveCategoryId } from "@/lib/categorize";
import type { ParsedEntry } from "../import-text/route";

export type BulkImportRequest = {
  entries: ParsedEntry[];
  month: string; // "2026-12"
  cardMap: Record<string, string>; // cardHint (lowercase) -> cardId
  personMap: Record<string, string>; // personName (uppercase) -> personId
};

export type BulkImportResponse =
  | { ok: true; created: number; errors: string[] }
  | { ok: false; error: string };

async function syncInstallments(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction) return;
  const plan = buildPlan({
    amount: transaction.amount,
    installmentsTotal: transaction.installmentsTotal,
    ownership: transaction.ownership,
    splitMinePercent: transaction.splitMinePercent,
    firstReferenceMonth: transaction.firstReferenceMonth,
  });
  const months = plan.map((item) => item.referenceMonth);
  await prisma.installment.deleteMany({ where: { transactionId, referenceMonth: { notIn: months } } });
  for (const item of plan) {
    await prisma.installment.upsert({
      where: { transactionId_referenceMonth: { transactionId, referenceMonth: item.referenceMonth } },
      update: { number: item.number, total: item.total, amount: item.amount, mineAmount: item.mineAmount, thirdAmount: item.thirdAmount },
      create: { transactionId, ...item },
    });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as BulkImportRequest;
    const { entries, cardMap = {}, personMap = {} } = body;
    const month = isValidMonthKey(body.month) ? body.month : currentMonthKey();

    if (!Array.isArray(entries) || entries.length === 0) {
      return NextResponse.json<BulkImportResponse>({ ok: false, error: "Nenhuma entrada para importar." }, { status: 400 });
    }

    let created = 0;
    const errors: string[] = [];

    for (const entry of entries) {
      try {
        if (!entry.description || !entry.amount || entry.amount <= 0) continue;

        const kind = (["EXPENSE", "PIX_CREDIT", "INCOME"].includes(entry.kind) ? entry.kind : "EXPENSE") as
          | "EXPENSE"
          | "PIX_CREDIT"
          | "INCOME";
        const ownership = (["MINE", "THIRD", "SPLIT"].includes(entry.ownership ?? "") ? entry.ownership : "MINE") as
          | "MINE"
          | "THIRD"
          | "SPLIT";

        // Resolve cartão pelo hint
        let cardId: string | null = null;
        if (entry.cardHint) {
          const hint = entry.cardHint.toLowerCase();
          cardId = Object.entries(cardMap).find(([k]) => k.toLowerCase().includes(hint) || hint.includes(k.toLowerCase()))?.[1] ?? null;
        }

        // Resolve pessoa pelo nome
        let personId: string | null = null;
        if (entry.personName) {
          const pName = entry.personName.toUpperCase();
          personId =
            Object.entries(personMap).find(([k]) => k.toUpperCase() === pName || pName.includes(k.toUpperCase()))?.[1] ?? null;
          // Se não achou no mapa, tenta criar/buscar no DB
          if (!personId) {
            const existing = await prisma.person.findFirst({ where: { name: { equals: entry.personName, mode: "insensitive" } } });
            if (existing) {
              personId = existing.id;
            } else {
              const created_ = await prisma.person.create({
                data: { name: entry.personName, color: "#a855f7", emoji: "👤" },
              });
              personId = created_.id;
            }
          }
        }

        const deferredToNext = Boolean(entry.deferredToNext);
        const targetMonth = deferredToNext ? addMonths(month, 1) : month;
        const installmentsTotal = Math.min(48, Math.max(1, entry.installmentsTotal ?? 1));
        const installmentNumber =
          entry.installmentNumber && entry.installmentNumber >= 1
            ? Math.min(installmentsTotal, entry.installmentNumber)
            : 1;

        // Se for compra parcelada em andamento (ex: parcela 11 de 12 a R$ 137,50):
        // O valor digitado é o valor da parcela mensal, e a 1ª parcela começou meses atrás.
        const firstReferenceMonth =
          installmentsTotal > 1
            ? addMonths(targetMonth, -(installmentNumber - 1))
            : targetMonth;

        const totalAmount =
          installmentsTotal > 1
            ? Math.round(Math.abs(entry.amount) * installmentsTotal * 100) / 100
            : Math.abs(entry.amount);

        const splitMinePercent = Math.min(100, Math.max(0, entry.splitMinePercent ?? 100));

        const cleanDesc = cleanDescription(entry.description, entry.personName);
        const categoryId = await resolveCategoryId(prisma, cleanDesc || entry.description, kind);

        const transaction = await prisma.transaction.create({
          data: {
            description: (cleanDesc || entry.description).slice(0, 180),
            kind,
            amount: totalAmount,
            purchaseDate: new Date(),
            firstReferenceMonth,
            installmentsTotal: kind === "INCOME" ? 1 : installmentsTotal,
            ownership,
            splitMinePercent,
            cardId: kind === "INCOME" ? null : cardId,
            personId,
            categoryId,
            source: "MANUAL",
            status: "CONFIRMED",
            recurring: false,
            deferredToNext,
            notes: entry.notes || null,
          },
        });

        await syncInstallments(transaction.id);
        created++;
      } catch (err) {
        errors.push(`"${entry.description}": ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return NextResponse.json<BulkImportResponse>({ ok: true, created, errors });
  } catch (error) {
    console.error("[bulk-import]", error);
    return NextResponse.json<BulkImportResponse>({ ok: false, error: "Erro interno ao importar." }, { status: 500 });
  }
}

