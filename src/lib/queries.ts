import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { requireUser } from "./session";
import { settingKey } from "./settings";
import {
  buildInsights,
  buildProjection,
  summarizeMonth,
  type InstLite,
  type PersonLite,
  type CardLite,
  type MonthSummary,
  type ProjectionPoint,
  type Insight,
} from "./finance";
import { addMonths, currentMonthKey, isValidMonthKey, monthLabel, monthsBetween } from "./months";

export const installmentInclude = {
  transaction: {
    include: {
      card: true,
      person: true,
      category: true,
    },
  },
} satisfies Prisma.InstallmentInclude;

export type FullInstallment = Prisma.InstallmentGetPayload<{ include: typeof installmentInclude }>;

export type Profile = {
  id: string;
  name: string;
  pixKey: string | null;
  monthlyIncome: number;
  safetyMargin: number;
  whatsapp: string | null;
};

export type DashboardData = {
  month: string;
  monthName: string;
  activeMonth: string;
  summary: MonthSummary;
  projection: ProjectionPoint[];
  insights: Insight[];
  profile: Profile;
  cards: CardLite[];
  persons: PersonLite[];
  pendingTriage: number;
  deferred: {
    id: string;
    description: string;
    amount: number;
    month: string;
    cardName: string | null;
    emoji: string;
  }[];
  history: {
    month: string;
    label: string;
    minhaParte: number;
    faturaTotal: number;
    aReceber: number;
    saldo: number;
  }[];
  cardCommitments: Record<string, { future: number; nextMonth: number; count: number }>;
  invoiceOverrides: Record<string, number>;
  rollover: { archived: number; recurringCreated: number } | null;
};

export const getActiveMonth = cache(async (): Promise<string> => {
  const user = await requireUser();
  const setting = await prisma.setting.findUnique({
    where: { key: settingKey(user.id, "activeMonth") },
  });
  if (setting && isValidMonthKey(setting.value)) return setting.value;
  return currentMonthKey();
});

export const getProfile = cache(async (): Promise<Profile> => {
  const user = await requireUser();
  const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
  return (
    profile ?? {
      id: user.id,
      name: user.name || "Você",
      pixKey: null,
      monthlyIncome: 0,
      safetyMargin: 20,
      whatsapp: null,
    }
  );
});

export const getDashboardData = cache(async (monthInput?: string | null): Promise<DashboardData> => {
  const user = await requireUser();
  const userId = user.id;
  const overridePrefix = settingKey(userId, "invoice_override_");

  const activeMonthSetting = await prisma.setting.findUnique({
    where: { key: settingKey(userId, "activeMonth") },
  });
  const activeMonth =
    activeMonthSetting && isValidMonthKey(activeMonthSetting.value)
      ? activeMonthSetting.value
      : currentMonthKey();

  const month = isValidMonthKey(monthInput) ? monthInput : activeMonth;
  const minReferenceMonth = addMonths(month, -5);
  const maxReferenceMonth = addMonths(month, 48);

  const [
    profileRow,
    cardRows,
    personRows,
    installments,
    pendingTriage,
    allDeferredRows,
    overrideSettings,
  ] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.card.findMany({ where: { userId, active: true }, orderBy: { name: "asc" } }),
    prisma.person.findMany({ where: { userId, active: true }, orderBy: { name: "asc" } }),
    prisma.installment.findMany({
      where: {
        transaction: { userId },
        referenceMonth: { gte: minReferenceMonth, lte: maxReferenceMonth },
      },
      include: installmentInclude,
      orderBy: { referenceMonth: "asc" },
    }),
    prisma.transaction.count({ where: { userId, status: "PENDING_TRIAGE" } }),
    prisma.transaction.findMany({
      where: {
        userId,
        deferredToNext: true,
        status: "CONFIRMED",
        firstReferenceMonth: { gt: month },
      },
      include: { card: true, person: true, category: true },
      orderBy: { firstReferenceMonth: "asc" },
    }),
    prisma.setting.findMany({ where: { key: { startsWith: overridePrefix } } }),
  ]);

  const deferredRows = allDeferredRows;

  const invoiceOverrides: Record<string, number> = {};
  for (const setting of overrideSettings) {
    const suffix = setting.key.slice(overridePrefix.length);
    const match = suffix.match(/^(.+)_(\d{4}-\d{2})$/);
    if (!match) continue;
    const [, cardId, settingMonth] = match;
    if (settingMonth !== month || !cardId) continue;
    const value = parseFloat(setting.value);
    if (!Number.isNaN(value) && value > 0) invoiceOverrides[cardId] = value;
  }

  const profile: Profile =
    profileRow ?? {
      id: user.id,
      name: user.name || "Você",
      pixKey: null,
      monthlyIncome: 0,
      safetyMargin: 20,
      whatsapp: null,
    };

  const cards: CardLite[] = cardRows;
  const persons: PersonLite[] = personRows;
  const instLites = installments as unknown as InstLite[];

  const summary = summarizeMonth(month, instLites, cards, persons, profile.monthlyIncome, invoiceOverrides);
  const projection = buildProjection(instLites, month, 12, summary.incomeBaseline);
  const insights = buildInsights(summary, projection, profile.safetyMargin);

  const historyMonths = monthsBetween(addMonths(month, -5), 6);
  const history = historyMonths.map((m) => {
    const s = summarizeMonth(m, instLites, cards, persons, profile.monthlyIncome);
    return {
      month: m,
      label: monthLabel(m),
      minhaParte: s.minhaParteTotal,
      faturaTotal: s.faturaTotal,
      aReceber: s.aReceberTotal,
      saldo: s.saldoProjetado,
    };
  });

  const deferred = deferredRows.map((tx) => ({
    id: tx.id,
    description: tx.description,
    amount: tx.amount,
    month: tx.firstReferenceMonth,
    cardName: tx.card?.name ?? null,
    emoji: tx.person?.emoji ?? tx.category?.emoji ?? "⏳",
  }));

  const cardCommitments: Record<string, { future: number; nextMonth: number; count: number }> = {};
  for (const card of cards) {
    const futureRows = instLites.filter(
      (inst) => inst.transaction.cardId === card.id && inst.referenceMonth > month,
    );
    cardCommitments[card.id] = {
      future: Math.round(futureRows.reduce((acc, inst) => acc + inst.amount, 0) * 100) / 100,
      nextMonth:
        Math.round(
          futureRows
            .filter((inst) => inst.referenceMonth === addMonths(month, 1))
            .reduce((acc, inst) => acc + inst.amount, 0) * 100,
        ) / 100,
      count: futureRows.length,
    };
  }

  return {
    month,
    monthName: monthLabel(month),
    activeMonth,
    summary,
    projection,
    insights,
    profile,
    cards,
    persons,
    pendingTriage,
    deferred,
    history,
    cardCommitments,
    invoiceOverrides,
    rollover: null,
  };
});

export const getCategories = cache(async () => {
  await requireUser();
  return prisma.category.findMany({ orderBy: { name: "asc" } });
});

export const getCards = cache(async () => {
  const user = await requireUser();
  return prisma.card.findMany({ where: { userId: user.id, active: true }, orderBy: { name: "asc" } });
});

export const getPersons = cache(async () => {
  const user = await requireUser();
  return prisma.person.findMany({ where: { userId: user.id, active: true }, orderBy: { name: "asc" } });
});

export const getTransactionById = cache(async (id: string) => {
  const user = await requireUser();
  return prisma.transaction.findFirst({
    where: { id, userId: user.id },
    include: {
      card: true,
      person: true,
      category: true,
      installments: { orderBy: { referenceMonth: "asc" } },
    },
  });
});

export const getInboxData = cache(async () => {
  const user = await requireUser();
  const userId = user.id;
  const [transactions, persons, cards, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, status: "PENDING_TRIAGE" },
      include: { card: true, person: true, category: true },
      orderBy: { purchaseDate: "desc" },
    }),
    prisma.person.findMany({ where: { userId, active: true }, orderBy: { name: "asc" } }),
    prisma.card.findMany({ where: { userId, active: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);

  const activeMonthRow = await prisma.setting.findUnique({
    where: { key: settingKey(userId, "activeMonth") },
  });
  const activeMonthVal =
    activeMonthRow && isValidMonthKey(activeMonthRow.value)
      ? activeMonthRow.value
      : currentMonthKey();
  const months = Array.from(
    new Set([activeMonthVal, ...transactions.map((tx) => tx.firstReferenceMonth)]),
  );
  const confirmedInstallments =
    months.length > 0
      ? await prisma.installment.findMany({
          where: {
            referenceMonth: { in: months },
            transaction: { userId, status: "CONFIRMED" },
          },
          include: {
            transaction: { include: { card: true, person: true, category: true } },
          },
        })
      : [];

  return { transactions, persons, cards, categories, confirmedInstallments };
});

export const getPluggyConnections = cache(async () => {
  const user = await requireUser();
  return prisma.pluggyConnection.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
});

export const getSettingsData = cache(async () => {
  const user = await requireUser();
  const userId = user.id;
  const prefix = `${userId}:`;

  const [profile, cards, persons, categories, cycles, settingRows, transactionsCount, installmentsCount, lastLog, connections] =
    await Promise.all([
      getProfile(),
      prisma.card.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
      prisma.person.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
      prisma.monthlyCycle.findMany({ where: { userId }, orderBy: { month: "desc" }, take: 8 }),
      prisma.setting.findMany({ where: { userId }, orderBy: { key: "asc" } }),
      prisma.transaction.count({ where: { userId } }),
      prisma.installment.count({ where: { transaction: { userId } } }),
      prisma.auditLog.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
      prisma.pluggyConnection.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    ]);

  return {
    profile,
    account: user,
    cards,
    persons,
    categories,
    cycles,
    settings: settingRows.map((setting) => ({
      ...setting,
      key: setting.key.startsWith(prefix) ? setting.key.slice(prefix.length) : setting.key,
    })),
    counts: { transactions: transactionsCount, installments: installmentsCount },
    lastLog,
    connections,
  };
});

export function parseRolloverParam(value: string | string[] | undefined): {
  archived: number;
  recurringCreated: number;
} | null {
  if (typeof value !== "string") return null;
  const [a, b] = value.split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { archived: a, recurringCreated: b };
}
