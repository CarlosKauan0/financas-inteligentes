import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPlan, cleanDescription } from "@/lib/finance";
import { addMonths, currentMonthKey, isValidMonthKey } from "@/lib/months";
import { resolveCategoryId } from "@/lib/categorize";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";
import type { ParsedEntry } from "@/lib/import-types";

export type BulkImportRequest = {
  entries: ParsedEntry[];
  month: string;
  cardMap?: Record<string, string>;
  personMap?: Record<string, string>;
};

export type BulkImportResponse =
  | { ok: true; created: number; errors: string[] }
  | { ok: false; error: string };

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await requireUserApi();
  if (!user) return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return NextResponse.json({ ok: false, error: "Origem inválida." }, { status: 403 });

  try {
    const body = (await request.json()) as BulkImportRequest;
    const month = isValidMonthKey(body.month) ? body.month : currentMonthKey();
    const entries = Array.isArray(body.entries) ? body.entries.slice(0, 200) : [];

    if (entries.length === 0) {
      return NextResponse.json<BulkImportResponse>({ ok: false, error: "Nenhuma entrada para importar." }, { status: 400 });
    }

    // Mapa confiável vem do servidor (nunca do cliente).
    const [userCards, userPersons] = await Promise.all([
      prisma.card.findMany({ where: { userId: user.id }, select: { id: true, name: true } }),
      prisma.person.findMany({ where: { userId: user.id }, select: { id: true, name: true } }),
    ]);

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

        let cardId: string | null = null;
        if (entry.cardHint) {
          const hint = entry.cardHint.toLowerCase();
          cardId =
            userCards.find(
              (card) =>
                card.name.toLowerCase().includes(hint) || hint.includes(card.name.toLowerCase()),
            )?.id ?? null;
        }

        let personId: string | null = null;
        if (entry.personName) {
          const personName = entry.personName.trim().slice(0, 80);
          const existing = userPersons.find(
            (person) =>
              person.name.toUpperCase() === personName.toUpperCase() ||
              personName.toUpperCase().includes(person.name.toUpperCase()),
          );
          if (existing) {
            personId = existing.id;
          } else {
            const createdPerson = await prisma.person.create({
              data: { userId: user.id, name: personName, color: "#a855f7", emoji: "🟢" },
              select: { id: true, name: true },
            });
            userPersons.push(createdPerson);
            personId = createdPerson.id;
          }
        }

        const deferredToNext = Boolean(entry.deferredToNext);
        const targetMonth = deferredToNext ? addMonths(month, 1) : month;
        const installmentsTotal = Math.min(48, Math.max(1, entry.installmentsTotal ?? 1));
        const installmentNumber =
          entry.installmentNumber && entry.installmentNumber >= 1
            ? Math.min(installmentsTotal, entry.installmentNumber)
            : 1;

        const firstReferenceMonth =
          installmentsTotal > 1 ? addMonths(targetMonth, -(installmentNumber - 1)) : targetMonth;

        const totalAmount =
          installmentsTotal > 1
            ? Math.round(Math.abs(entry.amount) * installmentsTotal * 100) / 100
            : Math.round(Math.abs(entry.amount) * 100) / 100;

        const effectiveOwnership = !personId ? "MINE" : ownership;
        const splitMinePercent =
          effectiveOwnership === "THIRD"
            ? 0
            : effectiveOwnership === "MINE"
            ? 100
            : Math.min(100, Math.max(0, entry.splitMinePercent ?? 50));

        const cleanDesc = cleanDescription(entry.description, entry.personName);
        const categoryId = await resolveCategoryId(prisma, cleanDesc || entry.description, kind);
        const totalInst = kind === "INCOME" ? 1 : installmentsTotal;

        const plan = buildPlan({
          amount: totalAmount,
          installmentsTotal: totalInst,
          ownership: effectiveOwnership,
          splitMinePercent,
          firstReferenceMonth,
        });

        // Atomicidade: cria transação + todas as parcelas em lote (elimina N+1 e órfãos).
        await prisma.$transaction(async (db) => {
          const transaction = await db.transaction.create({
            data: {
              userId: user.id,
              description: (cleanDesc || entry.description).slice(0, 180),
              kind,
              amount: totalAmount,
              purchaseDate: new Date(),
              firstReferenceMonth,
              installmentsTotal: totalInst,
              ownership: effectiveOwnership,
              splitMinePercent,
              cardId: kind === "INCOME" ? null : cardId,
              personId,
              categoryId,
              source: "MANUAL",
              status: "CONFIRMED",
              recurring: false,
              deferredToNext,
              notes: entry.notes ? String(entry.notes).slice(0, 500) : null,
            },
          });

          await db.installment.createMany({
            data: plan.map((item) => ({ transactionId: transaction.id, ...item })),
          });
        });

        created += 1;
      } catch (error) {
        errors.push(`"${entry.description}": ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return NextResponse.json<BulkImportResponse>({ ok: true, created, errors });
  } catch (error) {
    console.error("[bulk-import]", error);
    return NextResponse.json<BulkImportResponse>({ ok: false, error: "Erro interno ao importar." }, { status: 500 });
  }
}
