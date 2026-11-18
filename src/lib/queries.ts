import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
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
  const setting = await prisma.setting.findUnique({ where: { key: "activeMonth" } });
  if (setting && isValidMonthKey(setting.value)) return setting.value;
  return currentMonthKey();
});

export const getProfile = cache(async (): Promise<Profile> => {
  const profile = await prisma.userProfile.findUnique({ where: { id: "me" } });
  return (
    profile ?? {
      id: "me",
      name: "Você",
      pixKey: null,
      monthlyIncome: 0,
      safetyMargin: 20,
      whatsapp: null,
    }
  );
});

export const getDashboardData = cache(async (monthInput?: string | null): Promise<DashboardData> => {
  const [
    activeMonthSetting,
    profileRow,
    cardRows,
    personRows,
    installments,
    pendingTriage,
    allDeferredRows,
    cycles,
    overrideSettings,
  ] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "activeMonth" } }),
    prisma.userProfile.findUnique({ where: { id: "me" } }),
    prisma.card.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.person.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.installment.findMany({ include: installmentInclude, orderBy: { referenceMonth: "asc" } }),
    prisma.transaction.count({ where: { status: "PENDING_TRIAGE" } }),
    prisma.transaction.findMany({
      where: {
        deferredToNext: true,
        status: "CONFIRMED",
      },
      include: { card: true, person: true, category: true },
      orderBy: { firstReferenceMonth: "asc" },
    }),
    prisma.monthlyCycle.findMany({ orderBy: { month: "desc" }, take: 6 }),
    prisma.setting.findMany({ where: { key: { startsWith: "invoice_override_" } } }),
  ]);

  const activeMonth =
    activeMonthSetting && isValidMonthKey(activeMonthSetting.value)
      ? activeMonthSetting.value
      : currentMonthKey();

  const month = isValidMonthKey(monthInput) ? monthInput : activeMonth;
  const deferredRows = allDeferredRows.filter((tx) => tx.firstReferenceMonth > month);

  const invoiceOverrides: Record<string, number> = {};
  for (const s of overrideSettings) {
    if (s.key.endsWith(`_${month}`)) {
      const parts = s.key.split("_");
      const cardId = parts[2];
      const val = parseFloat(s.value);
      if (cardId && !isNaN(val) && val > 0) invoiceOverrides[cardId] = val;
    }
  }

  const profile: Profile =
    profileRow ?? {
      id: "me",
      name: "Você",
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
  return prisma.category.findMany({ orderBy: { name: "asc" } });
});

export const getCards = cache(async () => {
  return prisma.card.findMany({ where: { active: true }, orderBy: { name: "asc" } });
});

export const getPersons = cache(async () => {
  return prisma.person.findMany({ where: { active: true }, orderBy: { name: "asc" } });
});

export const getTransactionById = cache(async (id: string) => {
  return prisma.transaction.findUnique({
    where: { id },
    include: {
      card: true,
      person: true,
      category: true,
      installments: { orderBy: { referenceMonth: "asc" } },
    },
  });
});

export const getInboxData = cache(async () => {
  const [transactions, persons, cards, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: { status: "PENDING_TRIAGE" },
      include: { card: true, person: true, category: true },
      orderBy: { purchaseDate: "desc" },
    }),
    prisma.person.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.card.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { transactions, persons, cards, categories };
});

export const getSettingsData = cache(async () => {
  const [profile, cards, persons, categories, cycles, settings, transactionsCount, installmentsCount, lastLog] =
    await Promise.all([
      getProfile(),
      prisma.card.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.person.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
      prisma.monthlyCycle.findMany({ orderBy: { month: "desc" }, take: 8 }),
      prisma.setting.findMany({ orderBy: { key: "asc" } }),
      prisma.transaction.count(),
      prisma.installment.count(),
      prisma.auditLog.findFirst({ orderBy: { createdAt: "desc" } }),
    ]);
  return {
    profile,
    cards,
    persons,
    categories,
    cycles,
    settings,
    counts: { transactions: transactionsCount, installments: installmentsCount },
    lastLog,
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
