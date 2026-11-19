"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { buildPlan } from "./finance";
import { addMonths, isValidMonthKey } from "./months";
import { resolveCategoryId } from "./categorize";
import { runRollover } from "./rollover";
import { deletePluggyItem } from "./pluggy";
import { requireUser } from "./session";
import { getActiveMonthFor, deleteSetting, invoiceOverrideKey, setSetting } from "./settings";
import { ensureDefaultCategories } from "./categories";
import { safeInternalPath } from "./security";
import { revalidateApp } from "./revalidate";

// ---------------------------------------------------------------- helpers

function text(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberFrom(value: FormDataEntryValue | null, fallback = 0): number {
  if (typeof value !== "string") return fallback;
  const raw = value.replace(/[^\d,.-]/g, "").trim();
  if (!raw) return fallback;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(value: FormDataEntryValue | null): boolean {
  return value === "on" || value === "true" || value === "1";
}

function safePath(value: FormDataEntryValue | null, fallback = "/"): string {
  return safeInternalPath(typeof value === "string" ? value : null, fallback);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function withParam(path: string, key: string, value: string): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${key}=${encodeURIComponent(value)}`;
}

function checkRedirect(err: unknown) {
  if (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  ) {
    throw err;
  }
}

/** Garante que cartão/pessoa enviados no formulário pertencem ao usuário. */
async function ownedCardId(userId: string, value: string): Promise<string | null> {
  if (!value || value === "none") return null;
  const card = await prisma.card.findFirst({ where: { id: value, userId }, select: { id: true } });
  return card?.id ?? null;
}

async function ownedPersonId(userId: string, value: string): Promise<string | null> {
  if (!value || value === "none") return null;
  const person = await prisma.person.findFirst({ where: { id: value, userId }, select: { id: true } });
  return person?.id ?? null;
}

async function syncInstallments(transactionId: string, db: Prisma.TransactionClient) {
  const transaction = await db.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction) return;

  const plan = buildPlan({
    amount: transaction.amount,
    installmentsTotal: transaction.installmentsTotal,
    ownership: transaction.ownership,
    splitMinePercent: transaction.splitMinePercent,
    firstReferenceMonth: transaction.firstReferenceMonth,
  });
  const months = plan.map((item) => item.referenceMonth);

  await db.installment.deleteMany({
    where: { transactionId, referenceMonth: { notIn: months } },
  });

  for (const item of plan) {
    await db.installment.upsert({
      where: {
        transactionId_referenceMonth: {
          transactionId,
          referenceMonth: item.referenceMonth,
        },
      },
      update: {
        number: item.number,
        total: item.total,
        amount: item.amount,
        mineAmount: item.mineAmount,
        thirdAmount: item.thirdAmount,
      },
      create: { transactionId, ...item },
    });
  }
}

// ---------------------------------------------------------------- transações

export async function createTransactionAction(formData: FormData) {
  const user = await requireUser();
  const userId = user.id;
  const back = safePath(formData.get("redirectTo"), "/despesas");
  const description = text(formData.get("description"));
  if (!description) redirect(withParam(back, "erro", "informe-uma-descricao"));

  const amountMode = text(formData.get("amountMode"));
  const installmentsTotal = clamp(Math.round(numberFrom(formData.get("installments"), 1)), 1, 48);
  let amount = numberFrom(formData.get("amount"));

  const fallbackMonth = await getActiveMonthFor(userId);
  let firstReferenceMonth = isValidMonthKey(text(formData.get("month")))
    ? text(formData.get("month"))
    : fallbackMonth;

  if (amountMode === "installment") {
    const installmentVal = numberFrom(formData.get("installmentAmount"), 0);
    const currentInst = clamp(Math.round(numberFrom(formData.get("currentInstallment"), 1)), 1, installmentsTotal);
    if (installmentVal > 0) {
      amount = Math.round(installmentVal * installmentsTotal * 100) / 100;
      if (currentInst > 1) {
        firstReferenceMonth = addMonths(firstReferenceMonth, -(currentInst - 1));
      }
    }
  }

  if (amount <= 0) redirect(withParam(back, "erro", "valor-invalido"));

  const kindInput = text(formData.get("kind"));
  const kind = ["EXPENSE", "PIX_CREDIT", "INCOME"].includes(kindInput) ? kindInput : "EXPENSE";
  const personId = await ownedPersonId(userId, text(formData.get("personId")));
  const cardId = await ownedCardId(userId, text(formData.get("cardId")));
  const categoryRaw = text(formData.get("categoryId"));
  const categoryId = await resolveCategoryId(
    prisma,
    description,
    kind,
    categoryRaw && categoryRaw !== "none" ? categoryRaw : null,
  );

  const ownershipInput = text(formData.get("ownership"));
  let ownership: "MINE" | "THIRD" | "SPLIT" = "MINE";
  if (!personId) {
    ownership = "MINE";
  } else if (ownershipInput === "SPLIT") {
    ownership = "SPLIT";
  } else if (ownershipInput === "MINE") {
    ownership = "MINE";
  } else {
    ownership = "THIRD";
  }

  let splitMinePercent = 100;
  if (ownership === "THIRD") {
    splitMinePercent = 0;
  } else if (ownership === "SPLIT") {
    splitMinePercent = clamp(numberFrom(formData.get("splitMinePercent"), 50), 0, 100);
  }

  const deferredToNext = bool(formData.get("deferredToNext"));
  const recurring = bool(formData.get("recurring"));
  if (deferredToNext && amountMode !== "installment") {
    firstReferenceMonth = addMonths(firstReferenceMonth, 1);
  }

  try {
    await prisma.$transaction(async (db) => {
      const totalInst = kind === "INCOME" ? 1 : installmentsTotal;
      const transaction = await db.transaction.create({
        data: {
          userId,
          description: description.slice(0, 180),
          kind,
          amount,
          purchaseDate: new Date(),
          firstReferenceMonth,
          installmentsTotal: totalInst,
          ownership,
          splitMinePercent,
          cardId: kind === "INCOME" ? null : cardId,
          personId,
          categoryId,
          source: "MANUAL",
          status: "CONFIRMED",
          recurring,
          deferredToNext,
          notes: text(formData.get("notes")).slice(0, 500) || null,
        },
      });
      const plan = buildPlan({
        amount: transaction.amount,
        installmentsTotal: transaction.installmentsTotal,
        ownership: transaction.ownership,
        splitMinePercent: transaction.splitMinePercent,
        firstReferenceMonth: transaction.firstReferenceMonth,
      });
      await db.installment.createMany({
        data: plan.map((item) => ({ transactionId: transaction.id, ...item })),
      });
    });
  } catch (err) {
    checkRedirect(err);
    console.error("Erro ao criar transacao:", err);
    redirect(withParam(back, "erro", "erro-ao-salvar"));
  }

  revalidateApp();
  redirect(withParam(back, "ok", "criado"));
}

export async function updateTransactionAction(formData: FormData) {
  const user = await requireUser();
  const userId = user.id;
  const id = text(formData.get("id"));
  const back = safePath(formData.get("redirectTo"), "/despesas");
  if (!id) redirect(back);

  const transaction = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!transaction) redirect(withParam(back, "erro", "transacao-nao-encontrada"));

  const description = text(formData.get("description")) || transaction.description;
  const amountMode = text(formData.get("amountMode"));
  const installmentsTotal = clamp(
    Math.round(numberFrom(formData.get("installments"), transaction.installmentsTotal)),
    1,
    48,
  );
  let amount = numberFrom(formData.get("amount"), transaction.amount);
  let firstReferenceMonth = isValidMonthKey(text(formData.get("month")))
    ? text(formData.get("month"))
    : transaction.firstReferenceMonth;

  if (amountMode === "installment") {
    const installmentVal = numberFrom(formData.get("installmentAmount"), 0);
    const currentInst = clamp(Math.round(numberFrom(formData.get("currentInstallment"), 1)), 1, installmentsTotal);
    if (installmentVal > 0) {
      amount = Math.round(installmentVal * installmentsTotal * 100) / 100;
      if (currentInst > 1) {
        firstReferenceMonth = addMonths(firstReferenceMonth, -(currentInst - 1));
      }
    }
  }

  if (amount <= 0) redirect(withParam(`/lancamento/${id}`, "erro", "valor-invalido"));

  const kindInput = text(formData.get("kind"));
  const kind = ["EXPENSE", "PIX_CREDIT", "INCOME"].includes(kindInput) ? kindInput : transaction.kind;
  const personId = await ownedPersonId(userId, text(formData.get("personId")));
  const cardId = await ownedCardId(userId, text(formData.get("cardId")));
  const categoryRaw = text(formData.get("categoryId"));
  const categoryId = await resolveCategoryId(
    prisma,
    description,
    kind,
    categoryRaw && categoryRaw !== "none" ? categoryRaw : null,
  );
  const ownershipInput = text(formData.get("ownership"));
  let ownership: "MINE" | "THIRD" | "SPLIT" = ["MINE", "THIRD", "SPLIT"].includes(ownershipInput)
    ? (ownershipInput as "MINE" | "THIRD" | "SPLIT")
    : (transaction.ownership as "MINE" | "THIRD" | "SPLIT");
  if (!personId) {
    ownership = "MINE";
  }
  let splitMinePercent = 100;
  if (ownership === "THIRD") {
    splitMinePercent = 0;
  } else if (ownership === "SPLIT") {
    splitMinePercent = clamp(numberFrom(formData.get("splitMinePercent"), transaction.splitMinePercent || 50), 0, 100);
  }

  try {
    await prisma.$transaction(async (db) => {
      await db.transaction.update({
        where: { id },
        data: {
          description: description.slice(0, 180),
          amount,
          kind,
          firstReferenceMonth,
          installmentsTotal: kind === "INCOME" ? 1 : installmentsTotal,
          ownership,
          splitMinePercent,
          cardId: kind === "INCOME" ? null : cardId,
          personId,
          categoryId,
          recurring: bool(formData.get("recurring")),
          deferredToNext: bool(formData.get("deferredToNext")),
          notes: text(formData.get("notes")).slice(0, 500) || null,
        },
      });
      await syncInstallments(id, db);
    });
  } catch (err) {
    checkRedirect(err);
    console.error("Erro ao atualizar transacao:", err);
    redirect(withParam(`/lancamento/${id}`, "erro", "erro-ao-salvar"));
  }

  revalidateApp();
  redirect(withParam(back, "ok", "atualizado"));
}

export async function triageAction(formData: FormData) {
  const user = await requireUser();
  const userId = user.id;
  const id = text(formData.get("transactionId"));
  const target = text(formData.get("target"));
  const back = safePath(formData.get("redirectTo"), "/inbox");
  if (!id) redirect(back);

  const transaction = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!transaction) redirect(back);

  let personId: string | null = null;
  let ownership = "MINE";
  let splitMinePercent = transaction.splitMinePercent;

  if (target === "split") {
    personId = (await ownedPersonId(userId, text(formData.get("personId")))) ?? transaction.personId;
    ownership = "SPLIT";
    splitMinePercent = clamp(numberFrom(formData.get("splitMinePercent"), 50), 0, 100);
  } else if (target !== "me" && target) {
    personId = await ownedPersonId(userId, target);
    ownership = personId ? "THIRD" : "MINE";
  }

  await prisma.$transaction(async (db) => {
    await db.transaction.update({
      where: { id },
      data: {
        personId,
        ownership,
        splitMinePercent,
        status: "CONFIRMED",
        source: transaction.source === "OPEN_FINANCE" ? "OPEN_FINANCE" : "INBOX",
      },
    });
    await syncInstallments(id, db);
  });

  revalidateApp();
  redirect(withParam(back, "ok", "triado"));
}

export async function toggleInstallmentPaidAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("installmentId"));
  const back = safePath(formData.get("redirectTo"), "/receber");
  if (!id) redirect(back);

  const installment = await prisma.installment.findFirst({
    where: { id, transaction: { userId: user.id } },
    select: { id: true, paid: true },
  });
  if (!installment) redirect(back);

  await prisma.installment.update({ where: { id: installment.id }, data: { paid: !installment.paid } });
  revalidateApp();
  redirect(back);
}

export async function setPersonPaidAction(formData: FormData) {
  const user = await requireUser();
  const personId = await ownedPersonId(user.id, text(formData.get("personId")));
  const month = text(formData.get("month"));
  const back = safePath(formData.get("redirectTo"), "/receber");
  const paid = bool(formData.get("paid"));
  if (!personId || !isValidMonthKey(month)) redirect(back);

  const rows = await prisma.installment.findMany({
    where: {
      referenceMonth: month,
      transaction: { personId, userId: user.id },
      OR: [
        { thirdAmount: { gt: 0 } },
        { transaction: { kind: "INCOME", ownership: "THIRD" } },
      ],
    },
    select: { id: true },
  });

  if (rows.length > 0) {
    await prisma.installment.updateMany({
      where: { id: { in: rows.map((row) => row.id) } },
      data: { paid },
    });
  }

  revalidateApp();
  redirect(back);
}

export async function deleteTransactionAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("id"));
  const back = safePath(formData.get("redirectTo"), "/despesas");
  if (!id) redirect(back);

  const result = await prisma.transaction.deleteMany({ where: { id, userId: user.id } });
  if (result.count === 0) redirect(withParam(back, "erro", "transacao-nao-encontrada"));

  revalidateApp();
  redirect(withParam(back, "ok", "excluido"));
}

// ---------------------------------------------------------------- virada de mês

export async function rolloverAction() {
  const user = await requireUser();
  const result = await runRollover(undefined, user.id);
  revalidateApp();
  redirect(`/?mes=${result.to}&virada=${result.archived}-${result.recurringCreated}`);
}

export async function setActiveMonthAction(formData: FormData) {
  const user = await requireUser();
  const month = text(formData.get("month"));
  if (!isValidMonthKey(month)) redirect("/config?erro=mes-invalido");

  await setSetting(user.id, "activeMonth", month);
  revalidateApp();
  redirect(`/?mes=${month}&ok=mes-definido`);
}

// ---------------------------------------------------------------- configurações

export async function updateProfileAction(formData: FormData) {
  const user = await requireUser();
  const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });

  await prisma.userProfile.upsert({
    where: { userId: user.id },
    update: {
      name: text(formData.get("name")).slice(0, 80) || profile?.name || "Você",
      pixKey: text(formData.get("pixKey")).slice(0, 200) || null,
      monthlyIncome: Math.max(0, numberFrom(formData.get("monthlyIncome"), profile?.monthlyIncome ?? 0)),
      safetyMargin: clamp(numberFrom(formData.get("safetyMargin"), profile?.safetyMargin ?? 20), 0, 90),
      whatsapp: text(formData.get("whatsapp")).slice(0, 40) || null,
    },
    create: {
      userId: user.id,
      name: text(formData.get("name")).slice(0, 80) || "Você",
      pixKey: text(formData.get("pixKey")).slice(0, 200) || null,
      monthlyIncome: Math.max(0, numberFrom(formData.get("monthlyIncome"), 0)),
      safetyMargin: clamp(numberFrom(formData.get("safetyMargin"), 20), 0, 90),
      whatsapp: text(formData.get("whatsapp")).slice(0, 40) || null,
    },
  });
  revalidateApp();
  redirect("/config?ok=perfil");
}

export async function createPersonAction(formData: FormData) {
  const user = await requireUser();
  const name = text(formData.get("name")).slice(0, 80);
  if (!name) redirect("/config?erro=nome-obrigatorio");
  await prisma.person.create({
    data: {
      userId: user.id,
      name,
      emoji: text(formData.get("emoji")).slice(0, 8) || "🟢",
      color: text(formData.get("color")) || "#34d399",
      kind: text(formData.get("kind")) === "RECURRING" ? "RECURRING" : "THIRD",
      whatsapp: text(formData.get("whatsapp")).slice(0, 40) || null,
    },
  });
  revalidateApp();
  redirect("/config?ok=pessoa");
}

export async function togglePersonActiveAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("id"));
  if (!id) redirect("/config");
  const person = await prisma.person.findFirst({ where: { id, userId: user.id }, select: { active: true } });
  if (person) {
    await prisma.person.updateMany({ where: { id, userId: user.id }, data: { active: !person.active } });
  }
  revalidateApp();
  redirect("/config?ok=pessoa");
}

export async function updatePersonAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("id"));
  const name = text(formData.get("name")).slice(0, 80);
  if (!id || !name) redirect("/config?erro=nome-obrigatorio");
  await prisma.person.updateMany({
    where: { id, userId: user.id },
    data: {
      name,
      emoji: text(formData.get("emoji")).slice(0, 8) || "🟢",
      color: text(formData.get("color")) || "#34d399",
      kind: text(formData.get("kind")) === "RECURRING" ? "RECURRING" : "THIRD",
      whatsapp: text(formData.get("whatsapp")).slice(0, 40) || null,
    },
  });
  revalidateApp();
  redirect("/config?ok=pessoa-atualizada");
}

export async function createCardAction(formData: FormData) {
  const user = await requireUser();
  const name = text(formData.get("name")).slice(0, 80);
  if (!name) redirect("/config?erro=nome-obrigatorio");
  await prisma.card.create({
    data: {
      userId: user.id,
      name,
      issuer: text(formData.get("issuer")).slice(0, 80) || name,
      emoji: text(formData.get("emoji")).slice(0, 8) || "🟣",
      color: text(formData.get("color")) || "#8b5cf6",
      limitAmount: Math.max(0, numberFrom(formData.get("limitAmount"), 0)),
      closingDay: clamp(Math.round(numberFrom(formData.get("closingDay"), 25)), 1, 31),
      dueDay: clamp(Math.round(numberFrom(formData.get("dueDay"), 5)), 1, 31),
    },
  });
  revalidateApp();
  redirect("/config?ok=cartao-criado");
}

export async function updateCardAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("id"));
  if (!id) redirect("/config");
  const result = await prisma.card.updateMany({
    where: { id, userId: user.id },
    data: {
      name: text(formData.get("name")).slice(0, 80) || undefined,
      limitAmount: Math.max(0, numberFrom(formData.get("limitAmount"), 0)),
      closingDay: clamp(Math.round(numberFrom(formData.get("closingDay"), 25)), 1, 31),
      dueDay: clamp(Math.round(numberFrom(formData.get("dueDay"), 5)), 1, 31),
    },
  });
  if (result.count === 0) redirect("/config?erro=cartao-nao-encontrado");
  revalidateApp();
  redirect("/config?ok=cartao-salvo");
}

export async function deleteCardAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("id"));
  if (!id) redirect("/config");

  const card = await prisma.card.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!card) redirect("/config?erro=cartao-nao-encontrado");

  await prisma.$transaction(async (db) => {
    await db.transaction.updateMany({ where: { cardId: card.id, userId: user.id }, data: { cardId: null } });
    await db.card.deleteMany({ where: { id: card.id, userId: user.id } });
  });

  revalidateApp();
  redirect("/config?ok=cartao-excluido");
}

export async function seedCategoriesAction() {
  await requireUser();
  await ensureDefaultCategories();
  revalidateApp();
  redirect("/config?ok=categorias-criadas");
}

export async function setCardInvoiceOverrideAction(formData: FormData) {
  const user = await requireUser();
  const cardId = text(formData.get("cardId"));
  const month = text(formData.get("month"));
  const amount = numberFrom(formData.get("amount"), 0);
  const back = safePath(formData.get("redirectTo"), "/cartoes");

  if (!cardId || !isValidMonthKey(month)) redirect(back);

  const card = await prisma.card.findFirst({ where: { id: cardId, userId: user.id }, select: { id: true } });
  if (!card) redirect(withParam(back, "erro", "cartao-nao-encontrado"));

  try {
    const key = invoiceOverrideKey(card.id, month);
    if (amount > 0) {
      await setSetting(user.id, key, String(amount));
    } else {
      await deleteSetting(user.id, key);
    }
  } catch (err) {
    checkRedirect(err);
    console.error("Erro ao salvar fatura override:", err);
    redirect(withParam(back, "erro", "erro-ao-salvar-fatura"));
  }

  revalidateApp();
  redirect(withParam(back, "ok", "fatura-atualizada"));
}

// ---------------------------------------------------------------- Pluggy

export async function disconnectPluggyAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData.get("id"));
  if (id) {
    const connection = await prisma.pluggyConnection.findFirst({
      where: { id, userId: user.id },
      select: { id: true, itemId: true },
    });
    if (connection) {
      await deletePluggyItem(connection.itemId);
      await prisma.pluggyConnection.deleteMany({ where: { id: connection.id, userId: user.id } });
    }
  }
  revalidateApp();
  redirect("/config?ok=banco-desconectado");
}
