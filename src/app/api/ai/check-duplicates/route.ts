import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";
import { aiConfigured, askAI } from "@/lib/ai";
import { getActiveMonthFor } from "@/lib/settings";
import {
  findSuspectedDuplicate,
  type ConfirmedMonthItem,
  type DuplicateHint,
} from "@/lib/dedup";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403 });

  const pending = await prisma.transaction.findMany({
    where: { userId: user.id, status: "PENDING_TRIAGE" },
    include: { card: true, category: true },
    orderBy: { purchaseDate: "desc" },
    take: 50,
  });

  if (pending.length === 0) {
    return Response.json({ matches: {}, provider: "local" });
  }

  const activeMonth = await getActiveMonthFor(user.id);
  const months = Array.from(new Set([activeMonth, ...pending.map((p) => p.firstReferenceMonth)]));
  const installments = await prisma.installment.findMany({
    where: {
      referenceMonth: { in: months },
      transaction: { userId: user.id, status: "CONFIRMED" },
    },
    include: {
      transaction: {
        include: { card: true, person: true, category: true },
      },
    },
  });

  const confirmedItems: ConfirmedMonthItem[] = installments.map((inst) => ({
    id: inst.id,
    transactionId: inst.transactionId,
    description: inst.transaction.description,
    amount: inst.amount,
    cardId: inst.transaction.cardId,
    cardName: inst.transaction.card?.name ?? null,
    referenceMonth: inst.referenceMonth,
    ownerLabel:
      inst.transaction.ownership === "THIRD"
        ? inst.transaction.person?.name ?? "Terceiro"
        : inst.transaction.ownership === "SPLIT"
          ? `Você + ${inst.transaction.person?.name ?? "Terceiro"}`
          : "Você",
    categoryName: inst.transaction.category?.name ?? null,
    source: inst.transaction.source,
  }));

  const matches: Record<string, DuplicateHint> = {};
  for (const tx of pending) {
    const monthlyAmount =
      tx.installmentsTotal > 1
        ? Math.round((tx.amount / tx.installmentsTotal) * 100) / 100
        : tx.amount;
    const localHint = findSuspectedDuplicate(
      {
        id: tx.id,
        description: tx.description,
        amount: monthlyAmount,
        cardId: tx.cardId,
        cardName: tx.card?.name ?? null,
        firstReferenceMonth: activeMonth,
        categoryName: tx.category?.name ?? null,
      },
      confirmedItems,
    );
    if (localHint) matches[tx.id] = localHint;
  }

  if (!aiConfigured() || confirmedItems.length === 0) {
    return Response.json({ matches, provider: "local" });
  }

  const confirmedByTx = new Map(confirmedItems.map((c) => [c.transactionId, c]));

  const prompt = `Você analisa duplicidades em faturas de cartão brasileiras.
A lista PENDENTES veio do banco (Open Finance, com nome comercial de maquininha).
A lista JA_LANCADOS são gastos que o usuário já cadastrou no mesmo mês (geralmente com nomes populares como "Gasolina", "Ração", "Almoço", "Estacionamento", "Netflix", "Vivo").

Regras:
- Só marque duplicidade quando o VALOR for igual ou quase igual (diferença <= R$ 0,50) E houver relação plausível entre estabelecimento e descrição (ex.: "Posto Novo" = "Gasolina", "PAULO FILHO RACOES" = "Ração", "Ancar Estacio" = "Estacionamento", "LASA" = "Lojas Americanas", etc.) OU mesmo valor exato no mesmo cartão.
- NUNCA invente IDs. Use somente os IDs exatos fornecidos.
- Responda APENAS um JSON válido no formato:
{"matches":[{"pendingId":"...","existingId":"...","confidence":"high"|"medium","reason":"motivo curto em pt-BR"}]}

PENDENTES:
${JSON.stringify(
  pending.map((p) => ({
    id: p.id,
    desc: p.description,
    valor:
      p.installmentsTotal > 1
        ? Math.round((p.amount / p.installmentsTotal) * 100) / 100
        : p.amount,
    cartao: p.card?.name ?? null,
    mes: activeMonth,
  })),
)}

JA_LANCADOS:
${JSON.stringify(
  confirmedItems.map((c) => ({
    id: c.transactionId,
    desc: c.description,
    valor: c.amount,
    cartao: c.cardName,
    mes: c.referenceMonth,
  })),
)}`;

  try {
    const ai = await askAI(prompt);
    if (ai?.text) {
      const jsonStart = ai.text.indexOf("{");
      const jsonEnd = ai.text.lastIndexOf("}");
      if (jsonStart >= 0 && jsonEnd > jsonStart) {
        const parsed = JSON.parse(ai.text.slice(jsonStart, jsonEnd + 1)) as {
          matches?: {
            pendingId?: string;
            existingId?: string;
            confidence?: string;
            reason?: string;
          }[];
        };
        const pendingIdSet = new Set(pending.map((p) => p.id));
        for (const item of parsed.matches ?? []) {
          if (!item.pendingId || !item.existingId) continue;
          if (!pendingIdSet.has(item.pendingId)) continue;
          const existing = confirmedByTx.get(item.existingId);
          if (!existing) continue;
          matches[item.pendingId] = {
            existingId: existing.transactionId,
            existingDescription: existing.description,
            existingAmount: existing.amount,
            existingCardName: existing.cardName,
            existingOwner: existing.ownerLabel,
            confidence: item.confidence === "high" ? "high" : "medium",
            reason: (item.reason || "Correspondência identificada pela IA").slice(0, 140),
            via: "ai",
          };
        }
        return Response.json({ matches, provider: ai.provider });
      }
    }
  } catch (err) {
    console.warn("[AI check-duplicates] Fallback para heurística local:", err);
  }

  return Response.json({ matches, provider: "local" });
}

