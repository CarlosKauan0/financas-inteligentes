"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { buildPlan } from "./finance";
import { addMonths, currentMonthKey, isValidMonthKey } from "./months";
import { resolveCategoryId } from "./categorize";
import { getActiveMonth } from "./queries";
import { runRollover } from "./rollover";
import {
  checkLoginThrottle,
  createSessionToken,
  isAuthDisabled,
  isPasswordValid,
  SESSION_COOKIE,
} from "./auth";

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
  const target = text(value);
  return target.startsWith("/") && !target.startsWith("//") ? target : fallback;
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
    ((err as { digest: string }).digest.startsWith("NEXT_REDIRECT"))
  ) {
    throw err;
  }
}

function revalidateApp() {
  try {
    revalidatePath("/");
    revalidatePath("/despesas");
    revalidatePath("/receber");
    revalidatePath("/cartoes");
    revalidatePath("/config");
    revalidatePath("/inbox");
  } catch {
    // ignore
  }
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

// ---------------------------------------------------------------- autenticação

export async function loginAction(formData: FormData) {
  const nextUrl = safePath(formData.get("next"), "/");
  if (isAuthDisabled()) redirect(nextUrl);

  const headerStore = await headers();
  const ip = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkLoginThrottle(ip)) redirect(withParam("/login", "erro", "muitas-tentativas"));

  const password = text(formData.get("password"));
  if (!password || !isPasswordValid(password)) {
    redirect(`${withParam("/login", "erro", "senha")}&next=${encodeURIComponent(nextUrl)}`);
  }

  const token = await createSessionToken();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  redirect(nextUrl);
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}

// ---------------------------------------------------------------- transações

export async function createTransactionAction(formData: FormData) {
  const back = safePath(formData.get("redirectTo"), "/despesas");
  const description = text(formData.get("description"));
  if (!description) redirect(withParam(back, "erro", "informe-uma-descricao"));

  const amountMode = text(formData.get("amountMode"));
  let installmentsTotal = clamp(Math.round(numberFrom(formData.get("installments"), 1)), 1, 48);
  let amount = numberFrom(formData.get("amount"));

  const fallbackMonth = await getActiveMonth();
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
  const personRaw = text(formData.get("personId"));
  const personId = personRaw && personRaw !== "none" ? personRaw : null;
  const cardRaw = text(formData.get("cardId"));
  const cardId = cardRaw && cardRaw !== "none" ? cardRaw : null;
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
  } else {
    splitMinePercent = 100;
  }
  const deferredToNext = bool(formData.get("deferredToNext"));
  const recurring = bool(formData.get("recurring"));
  if (deferredToNext && amountMode !== "installment") {
    firstReferenceMonth = addMonths(firstReferenceMonth, 1);
  }

  try {
    await prisma.$transaction(async (db) => {
      const transaction = await db.transaction.create({
        data: {
          description,
          kind,
          amount,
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
          recurring,
          deferredToNext,
          notes: text(formData.get("notes")) || null,
        },
      });
      await syncInstallments(transaction.id, db);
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
  const id = text(formData.get("id"));
  const back = safePath(formData.get("redirectTo"), "/despesas");
  if (!id) redirect(back);

  const transaction = await prisma.transaction.findUnique({ where: { id } });
  if (!transaction) redirect(withParam(back, "erro", "transacao-nao-encontrada"));

  const description = text(formData.get("description")) || transaction.description;
  const amountMode = text(formData.get("amountMode"));
  let installmentsTotal = clamp(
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
  const personRaw = text(formData.get("personId"));
  const personId = personRaw && personRaw !== "none" ? personRaw : null;
  const cardRaw = text(formData.get("cardId"));
  const cardId = cardRaw && cardRaw !== "none" ? cardRaw : null;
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
  } else {
    splitMinePercent = 100;
  }

  try {
    await prisma.$transaction(async (db) => {
      await db.transaction.update({
        where: { id },
        data: {
          description,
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
          notes: text(formData.get("notes")) || null,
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
  const id = text(formData.get("transactionId"));
  const target = text(formData.get("target"));
  const back = safePath(formData.get("redirectTo"), "/inbox");
  if (!id) redirect(back);

  const transaction = await prisma.transaction.findUnique({ where: { id } });
  if (!transaction) redirect(back);

  let personId: string | null = null;
  let ownership = "MINE";
  let splitMinePercent = transaction.splitMinePercent;

  if (target === "split") {
    const person = text(formData.get("personId"));
    personId = person && person !== "none" ? person : transaction.personId;
    ownership = "SPLIT";
    splitMinePercent = clamp(numberFrom(formData.get("splitMinePercent"), 50), 0, 100);
  } else if (target !== "me" && target) {
    personId = target;
    ownership = "THIRD";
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
  const id = text(formData.get("installmentId"));
  const back = safePath(formData.get("redirectTo"), "/receber");
  if (!id) redirect(back);

  const installment = await prisma.installment.findUnique({ where: { id } });
  if (!installment) redirect(back);

  await prisma.installment.update({ where: { id }, data: { paid: !installment.paid } });
  revalidateApp();
  redirect(back);
}

export async function setPersonPaidAction(formData: FormData) {
  const personId = text(formData.get("personId"));
  const month = text(formData.get("month"));
  const back = safePath(formData.get("redirectTo"), "/receber");
  const paid = bool(formData.get("paid"));
  if (!personId || !isValidMonthKey(month)) redirect(back);

  const rows = await prisma.installment.findMany({
    where: {
      referenceMonth: month,
      thirdAmount: { gt: 0 },
      transaction: { personId },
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
  const id = text(formData.get("id"));
  const back = safePath(formData.get("redirectTo"), "/despesas");
  if (!id) redirect(back);
  try {
    await prisma.transaction.delete({ where: { id } });
  } catch {
    redirect(withParam(back, "erro", "falha-ao-excluir"));
  }
  revalidateApp();
  redirect(withParam(back, "ok", "excluido"));
}

// ---------------------------------------------------------------- virada de mês

export async function rolloverAction() {
  const result = await runRollover();
  revalidateApp();
  redirect(
    `/?mes=${result.to}&virada=${result.archived}-${result.recurringCreated}`,
  );
}

export async function setActiveMonthAction(formData: FormData) {
  const month = text(formData.get("month"));
  if (!isValidMonthKey(month)) redirect("/config?erro=mes-invalido");

  await prisma.setting.upsert({
    where: { key: "activeMonth" },
    update: { value: month },
    create: { key: "activeMonth", value: month },
  });
  revalidateApp();
  redirect(`/?mes=${month}&ok=mes-definido`);
}

// ---------------------------------------------------------------- configurações

export async function updateProfileAction(formData: FormData) {
  const profile = await prisma.userProfile.findUnique({ where: { id: "me" } });
  await prisma.userProfile.upsert({
    where: { id: "me" },
    update: {
      name: text(formData.get("name")) || profile?.name || "Você",
      pixKey: text(formData.get("pixKey")) || null,
      monthlyIncome: Math.max(0, numberFrom(formData.get("monthlyIncome"), profile?.monthlyIncome ?? 0)),
      safetyMargin: clamp(numberFrom(formData.get("safetyMargin"), profile?.safetyMargin ?? 20), 0, 90),
      whatsapp: text(formData.get("whatsapp")) || null,
    },
    create: {
      id: "me",
      name: text(formData.get("name")) || "Você",
      pixKey: text(formData.get("pixKey")) || null,
      monthlyIncome: Math.max(0, numberFrom(formData.get("monthlyIncome"), 0)),
      safetyMargin: clamp(numberFrom(formData.get("safetyMargin"), 20), 0, 90),
      whatsapp: text(formData.get("whatsapp")) || null,
    },
  });
  revalidateApp();
  redirect("/config?ok=perfil");
}

export async function createPersonAction(formData: FormData) {
  const name = text(formData.get("name"));
  if (!name) redirect("/config?erro=nome-obrigatorio");
  await prisma.person.create({
    data: {
      name,
      emoji: text(formData.get("emoji")) || "🟢",
      color: text(formData.get("color")) || "#34d399",
      kind: text(formData.get("kind")) === "RECURRING" ? "RECURRING" : "THIRD",
      whatsapp: text(formData.get("whatsapp")) || null,
    },
  });
  revalidateApp();
  redirect("/config?ok=pessoa");
}

export async function togglePersonActiveAction(formData: FormData) {
  const id = text(formData.get("id"));
  if (!id) redirect("/config");
  const person = await prisma.person.findUnique({ where: { id } });
  if (person) await prisma.person.update({ where: { id }, data: { active: !person.active } });
  revalidateApp();
  redirect("/config?ok=pessoa");
}

export async function updatePersonAction(formData: FormData) {
  const id = text(formData.get("id"));
  const name = text(formData.get("name"));
  if (!id || !name) redirect("/config?erro=nome-obrigatorio");
  await prisma.person.update({
    where: { id },
    data: {
      name,
      emoji: text(formData.get("emoji")) || "🟢",
      color: text(formData.get("color")) || "#34d399",
      kind: text(formData.get("kind")) === "RECURRING" ? "RECURRING" : "THIRD",
      whatsapp: text(formData.get("whatsapp")) || null,
    },
  });
  revalidateApp();
  redirect("/config?ok=pessoa-atualizada");
}

export async function createCardAction(formData: FormData) {
  const name = text(formData.get("name"));
  if (!name) redirect("/config?erro=nome-obrigatorio");
  await prisma.card.create({
    data: {
      name,
      issuer: text(formData.get("issuer")) || name,
      emoji: text(formData.get("emoji")) || "🟣",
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
  const id = text(formData.get("id"));
  if (!id) redirect("/config");
  await prisma.card.update({
    where: { id },
    data: {
      name: text(formData.get("name")) || undefined,
      limitAmount: Math.max(0, numberFrom(formData.get("limitAmount"), 0)),
      closingDay: clamp(Math.round(numberFrom(formData.get("closingDay"), 25)), 1, 31),
      dueDay: clamp(Math.round(numberFrom(formData.get("dueDay"), 5)), 1, 31),
    },
  });
  revalidateApp();
  redirect("/config?ok=cartao-salvo");
}

export async function deleteCardAction(formData: FormData) {
  const id = text(formData.get("id"));
  if (!id) redirect("/config");
  // Desvincula transações associadas para não violar foreign key
  await prisma.transaction.updateMany({
    where: { cardId: id },
    data: { cardId: null },
  });
  await prisma.card.delete({
    where: { id },
  });
  revalidateApp();
  redirect("/config?ok=cartao-excluido");
}

export async function seedCategoriesAction() {
  const categoryData = [
    { name: "Renda", emoji: "💵", color: "#34d399" },
    { name: "Alimentação", emoji: "🍔", color: "#fbbf24" },
    { name: "Assinaturas", emoji: "📺", color: "#a78bfa" },
    { name: "Saúde", emoji: "💊", color: "#fb7185" },
    { name: "Transporte", emoji: "🚗", color: "#38bdf8" },
    { name: "Compras", emoji: "🛍️", color: "#f472b6" },
    { name: "Pet", emoji: "🐾", color: "#f59e0b" },
    { name: "Academia", emoji: "🏋️", color: "#34d399" },
    { name: "Presentes", emoji: "🎁", color: "#c084fc" },
    { name: "Lazer", emoji: "🎮", color: "#60a5fa" },
    { name: "Moradia", emoji: "🏠", color: "#a3e635" },
    { name: "Outros", emoji: "📦", color: "#94a3b8" },
  ];
  const existing = await prisma.category.findMany({ select: { name: true } });
  const existingNames = new Set(existing.map((c) => c.name));
  const toCreate = categoryData.filter((c) => !existingNames.has(c.name));
  if (toCreate.length > 0) {
    await prisma.category.createMany({ data: toCreate });
  }
  revalidateApp();
  redirect("/config?ok=categorias-criadas");
}

export async function setCardInvoiceOverrideAction(formData: FormData) {
  const cardId = text(formData.get("cardId"));
  const month = text(formData.get("month"));
  const amount = numberFrom(formData.get("amount"), 0);
  const back = safePath(formData.get("redirectTo"), "/cartoes");

  if (!cardId || !isValidMonthKey(month)) redirect(back);

  try {
    const key = `invoice_override_${cardId}_${month}`;
    if (amount > 0) {
      await prisma.setting.upsert({
        where: { key },
        update: { value: String(amount) },
        create: { key, value: String(amount) },
      });
    } else {
      await prisma.setting.deleteMany({ where: { key } });
    }
  } catch (err) {
    checkRedirect(err);
    console.error("Erro ao salvar fatura override:", err);
    redirect(withParam(back, "erro", "erro-ao-salvar-fatura"));
  }

  revalidateApp();
  redirect(withParam(back, "ok", "fatura-atualizada"));
}

// ---------------------------------------------------------------- utilidades

export async function ensureCurrentCycle() {
  const month = currentMonthKey();
  await prisma.monthlyCycle.upsert({
    where: { month },
    update: {},
    create: { month, status: "OPEN" },
  });
}
