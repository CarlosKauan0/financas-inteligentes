import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";
import { buildPlan } from "@/lib/finance";
import { revalidateApp } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as {
    transactionId?: string;
    target?: string; // "me" | "split" | "ignore" | <personId>
    personId?: string;
    splitMinePercent?: number;
  };

  const id = (body.transactionId || "").trim();
  const target = (body.target || "").trim();
  if (!id || !target) {
    return Response.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const transaction = await prisma.transaction.findFirst({
    where: { id, userId: user.id },
  });
  if (!transaction) {
    return Response.json({ error: "Transação não encontrada." }, { status: 404 });
  }

  if (target === "ignore") {
    if (transaction.source === "OPEN_FINANCE" && transaction.externalId) {
      // Mantém o externalId gravado com status IGNORED para o Pluggy nunca reimportar.
      await prisma.$transaction(async (db) => {
        await db.installment.deleteMany({ where: { transactionId: id } });
        await db.transaction.update({
          where: { id },
          data: { status: "IGNORED" },
        });
      });
    } else {
      await prisma.transaction.deleteMany({ where: { id, userId: user.id } });
    }
    revalidateApp();
    return Response.json({ ok: true, action: "ignored" });
  }

  let personId: string | null = null;
  let ownership: "MINE" | "THIRD" | "SPLIT" = "MINE";
  let splitMinePercent = 100;

  if (target === "split") {
    const rawPersonId = (body.personId || "").trim();
    if (rawPersonId) {
      const owned = await prisma.person.findFirst({
        where: { id: rawPersonId, userId: user.id },
        select: { id: true },
      });
      personId = owned?.id ?? null;
    }
    if (!personId) {
      return Response.json({ error: "Selecione uma pessoa para dividir." }, { status: 400 });
    }
    ownership = "SPLIT";
    const pct = Number(body.splitMinePercent);
    splitMinePercent = Number.isFinite(pct) ? Math.min(100, Math.max(0, Math.round(pct))) : 50;
  } else if (target !== "me") {
    const owned = await prisma.person.findFirst({
      where: { id: target, userId: user.id },
      select: { id: true },
    });
    if (!owned) {
      return Response.json({ error: "Pessoa não encontrada." }, { status: 404 });
    }
    personId = owned.id;
    ownership = "THIRD";
    splitMinePercent = 0;
  }

  await prisma.$transaction(async (db) => {
    const updated = await db.transaction.update({
      where: { id },
      data: {
        personId,
        ownership,
        splitMinePercent,
        status: "CONFIRMED",
        source: transaction.source === "OPEN_FINANCE" ? "OPEN_FINANCE" : "INBOX",
      },
    });
    await db.installment.deleteMany({ where: { transactionId: id } });
    const plan = buildPlan({
      amount: updated.amount,
      installmentsTotal: updated.installmentsTotal,
      ownership: updated.ownership,
      splitMinePercent: updated.splitMinePercent,
      firstReferenceMonth: updated.firstReferenceMonth,
    });
    await db.installment.createMany({
      data: plan.map((item) => ({ transactionId: id, ...item })),
    });
  });

  revalidateApp();
  return Response.json({ ok: true, action: "confirmed" });
}

