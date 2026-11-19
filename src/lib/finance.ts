/**
 * Núcleo financeiro do app — funções puras, sem acesso a banco.
 * Usadas tanto no servidor (dashboard/API) quanto no cliente (simulador),
 * garantindo que os mesmos números apareçam em todo lugar.
 */
import { addMonths, monthLabel, monthLabelShort, monthsBetween } from "./months";

// ---------------------------------------------------------------- básicos

export const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function brl(value: number | null | undefined): string {
  return brlFormatter.format(Number.isFinite(Number(value)) ? Number(value) : 0);
}

export function round2(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  return (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
}

export function pct(value: number, total: number): number {
  if (!total) return 0;
  return Math.max(0, Math.min(100, (value / total) * 100));
}

export function percentLabel(value: number, total: number): string {
  return `${pct(value, total).toFixed(0)}%`;
}

/** Divide um valor em N parcelas com ajuste de centavos na última. */
export function splitAmount(total: number, n: number): number[] {
  const parts = Math.max(1, Math.floor(n || 1));
  const cents = Math.round((total || 0) * 100);
  const base = Math.floor(cents / parts);
  const remainder = cents - base * parts;
  return Array.from({ length: parts }, (_, i) =>
    round2((base + (i === parts - 1 ? remainder : 0)) / 100),
  );
}

export function computeShares(
  amount: number,
  ownership: string,
  splitMinePercent = 50,
): { mine: number; third: number } {
  if (ownership === "THIRD") return { mine: 0, third: round2(amount) };
  if (ownership === "SPLIT") {
    const mine = round2((amount * Math.min(100, Math.max(0, splitMinePercent))) / 100);
    return { mine, third: round2(amount - mine) };
  }
  return { mine: round2(amount), third: 0 };
}

export type PlannedInstallment = {
  referenceMonth: string;
  number: number;
  total: number;
  amount: number;
  mineAmount: number;
  thirdAmount: number;
};

/** Materializa todas as parcelas mensais de uma transação. */
export function buildPlan(input: {
  amount: number;
  installmentsTotal: number;
  ownership: string;
  splitMinePercent?: number;
  firstReferenceMonth: string;
}): PlannedInstallment[] {
  const n = Math.max(1, Math.floor(input.installmentsTotal || 1));
  return splitAmount(input.amount, n).map((value, index) => {
    const { mine, third } = computeShares(value, input.ownership, input.splitMinePercent ?? 50);
    return {
      referenceMonth: addMonths(input.firstReferenceMonth, index),
      number: index + 1,
      total: n,
      amount: value,
      mineAmount: mine,
      thirdAmount: third,
    };
  });
}

export function installmentLabel(description: string, number: number, total: number): string {
  return total > 1 ? `${description} (${number} de ${total})` : description;
}

/** Limpa descrições removendo repetições redundantes de nome da pessoa e parcelas no título */
export function cleanDescription(description: string, personName?: string | null): string {
  let clean = description || "";
  if (personName) {
    const escaped = personName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    clean = clean.replace(new RegExp(`\\s*\\(${escaped}\\)`, "gi"), "");
    clean = clean.replace(new RegExp(`^${escaped}\\s*[-:·]\\s*`, "gi"), "");
  }
  clean = clean.replace(/\s*\(\d+\s*(?:de|\/)\s*\d+\)/gi, "");
  return clean.trim() || description;
}

export function ownershipLabel(ownership: string): string {
  if (ownership === "THIRD") return "Terceiro";
  if (ownership === "SPLIT") return "Dividido";
  return "Minha parte";
}

// ---------------------------------------------------------------- tipos leves

export type PersonLite = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  kind?: string;
  whatsapp?: string | null;
};

export type CardLite = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  limitAmount?: number;
  closingDay?: number;
  dueDay?: number;
};

export type CategoryLite = { id?: string; name: string; emoji: string };

export type TxLite = {
  id: string;
  description: string;
  kind: string;
  amount: number;
  firstReferenceMonth: string;
  installmentsTotal: number;
  ownership: string;
  splitMinePercent: number;
  cardId: string | null;
  personId: string | null;
  categoryId: string | null;
  source?: string;
  status: string;
  recurring: boolean;
  deferredToNext: boolean;
  notes?: string | null;
  person?: PersonLite | null;
  card?: CardLite | null;
  category?: CategoryLite | null;
};

export type InstLite = {
  id: string;
  transactionId: string;
  referenceMonth: string;
  number: number;
  total: number;
  amount: number;
  mineAmount: number;
  thirdAmount: number;
  paid: boolean;
  archived: boolean;
  transaction: TxLite;
};

export type PersonItem = {
  installmentId: string;
  transactionId: string;
  description: string;
  amount: number;
  number: number;
  total: number;
  paid: boolean;
  kind: string;
  isIncome: boolean;
  cardName: string | null;
  cardEmoji: string | null;
  categoryEmoji: string;
  recurring: boolean;
};

export type PersonReceivable = {
  person: PersonLite;
  items: PersonItem[];
  total: number;
  paid: number;
  pending: number;
  incomeTotal: number;
  expenseTotal: number;
};

export type CardSummary = {
  card: CardLite;
  total: number;
  mine: number;
  third: number;
  thirdPaid: number;
  count: number;
  myItems: InstLite[];
  thirdItems: InstLite[];
};

export type MonthSummary = {
  month: string;
  monthName: string;
  incomeOwn: number;
  incomeThird: number;
  incomeTotal: number;
  incomeBaseline: number;
  faturaTotal: number;
  minhaParteCartoes: number;
  terceirosCartoes: number;
  avulsosTotal: number;
  minhaParteAvulsos: number;
  terceirosAvulsos: number;
  minhaParteTotal: number;
  aReceberTotal: number;
  aReceberPago: number;
  aReceberPendente: number;
  saldoLiquido: number;
  saldoProjetado: number;
  thirdRiskPercent: number;
  cards: CardSummary[];
  people: PersonReceivable[];
  myExpenses: InstLite[];
  avulsos: InstLite[];
  myAvulsos: InstLite[];
  thirdAvulsos: InstLite[];
  incomes: InstLite[];
  activeInstallments: InstLite[];
  pendingPeopleCount: number;
};

// ---------------------------------------------------------------- resumo do mês

export function summarizeMonth(
  month: string,
  installments: InstLite[],
  cards: CardLite[],
  persons: PersonLite[],
  fallbackIncome = 0,
  invoiceOverrides?: Record<string, number>,
): MonthSummary {
  // Inclui arquivadas: o arquivamento é apenas um marcador de plano concluído,
  // e o histórico de meses anteriores continua visível.
  const active = installments.filter((i) => i.referenceMonth === month);
  const expenses = active.filter((i) => i.transaction.kind !== "INCOME");
  const incomes = active.filter((i) => i.transaction.kind === "INCOME");

  const cardMap = new Map<string, CardSummary>();
  for (const card of cards) {
    cardMap.set(card.id, {
      card,
      total: 0,
      mine: 0,
      third: 0,
      thirdPaid: 0,
      count: 0,
      myItems: [],
      thirdItems: [],
    });
  }

  let faturaTotal = 0;
  let minhaParteCartoes = 0;
  let terceirosCartoes = 0;
  let avulsosTotal = 0;
  let minhaParteAvulsos = 0;
  let terceirosAvulsos = 0;
  let minhaParteTotal = 0;
  let thirdExpenses = 0;
  let thirdExpensesPaid = 0;
  let thirdIncome = 0;
  let thirdIncomePaid = 0;
  let incomeOwn = 0;

  const thirdByPerson = new Map<string, PersonItem[]>();

  for (const inst of expenses) {
    minhaParteTotal = round2(minhaParteTotal + inst.mineAmount);
    thirdExpenses = round2(thirdExpenses + inst.thirdAmount);
    if (inst.paid) thirdExpensesPaid = round2(thirdExpensesPaid + inst.thirdAmount);

    if (inst.transaction.cardId && inst.transaction.card) {
      const entry = cardMap.get(inst.transaction.cardId);
      if (entry) {
        entry.total = round2(entry.total + inst.amount);
        entry.mine = round2(entry.mine + inst.mineAmount);
        entry.third = round2(entry.third + inst.thirdAmount);
        if (inst.paid) entry.thirdPaid = round2(entry.thirdPaid + inst.thirdAmount);
        entry.count += 1;
        if (inst.mineAmount > 0) entry.myItems.push(inst);
        if (inst.thirdAmount > 0) entry.thirdItems.push(inst);
      }
      faturaTotal = round2(faturaTotal + inst.amount);
      minhaParteCartoes = round2(minhaParteCartoes + inst.mineAmount);
      terceirosCartoes = round2(terceirosCartoes + inst.thirdAmount);
    } else {
      avulsosTotal = round2(avulsosTotal + inst.amount);
      minhaParteAvulsos = round2(minhaParteAvulsos + inst.mineAmount);
      terceirosAvulsos = round2(terceirosAvulsos + inst.thirdAmount);
    }

    if (inst.thirdAmount > 0 && inst.transaction.personId) {
      const list = thirdByPerson.get(inst.transaction.personId) ?? [];
      list.push(toPersonItem(inst, false));
      thirdByPerson.set(inst.transaction.personId, list);
    }
  }

  for (const inst of incomes) {
    if (inst.transaction.ownership === "THIRD" && inst.transaction.personId) {
      thirdIncome = round2(thirdIncome + inst.amount);
      if (inst.paid) thirdIncomePaid = round2(thirdIncomePaid + inst.amount);
      const list = thirdByPerson.get(inst.transaction.personId) ?? [];
      list.push(toPersonItem(inst, true));
      thirdByPerson.set(inst.transaction.personId, list);
    } else {
      incomeOwn = round2(incomeOwn + inst.amount);
    }
  }

  const incomeThirdValue = thirdIncome;
  const incomeTotal = round2(incomeOwn + incomeThirdValue);
  const incomeBaseline = incomeTotal > 0 ? incomeTotal : Math.max(0, fallbackIncome);
  const aReceberTotal = round2(thirdExpenses + incomeThirdValue);
  const aReceberPago = round2(thirdExpensesPaid + thirdIncomePaid);
  const aReceberPendente = round2(aReceberTotal - aReceberPago);

  // Aplica overrides de valor real de fatura do cartão definido pelo usuário ANTES do saldo de caixa.
  if (invoiceOverrides) {
    for (const [cardId, overrideTotal] of Object.entries(invoiceOverrides)) {
      const entry = cardMap.get(cardId);
      if (entry && overrideTotal > 0) {
        const diff = round2(overrideTotal - entry.total);
        entry.total = overrideTotal;
        faturaTotal = round2(faturaTotal + diff);
      }
    }
  }

  const saldoLiquido = round2(
    incomeOwn + aReceberPago - faturaTotal - avulsosTotal,
  );
  const saldoProjetado = round2(incomeBaseline - minhaParteTotal);

  const people: PersonReceivable[] = [];
  const allPersons = new Map(persons.map((p) => [p.id, p]));
  for (const [personId, items] of thirdByPerson) {
    const person = allPersons.get(personId);
    if (!person) continue;
    const total = round2(items.reduce((acc, item) => acc + item.amount, 0));
    const paid = round2(items.filter((i) => i.paid).reduce((acc, item) => acc + item.amount, 0));
    people.push({
      person,
      items: items.sort((a, b) => Number(a.isIncome) - Number(b.isIncome) || b.amount - a.amount),
      total,
      paid,
      pending: round2(total - paid),
      incomeTotal: round2(items.filter((i) => i.isIncome).reduce((acc, i) => acc + i.amount, 0)),
      expenseTotal: round2(items.filter((i) => !i.isIncome).reduce((acc, i) => acc + i.amount, 0)),
    });
  }
  people.sort((a, b) => b.pending - a.pending || a.person.name.localeCompare(b.person.name));

  const cardList = [...cardMap.values()]
    .filter((c) => c.count > 0 || cards.some((card) => card.id === c.card.id))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.total - a.total);

  const avulsos = expenses.filter((i) => !i.transaction.cardId);

  return {
    month,
    monthName: monthLabel(month),
    incomeOwn,
    incomeThird: incomeThirdValue,
    incomeTotal,
    incomeBaseline,
    faturaTotal,
    minhaParteCartoes,
    terceirosCartoes,
    avulsosTotal,
    minhaParteAvulsos,
    terceirosAvulsos,
    minhaParteTotal,
    aReceberTotal,
    aReceberPago,
    aReceberPendente,
    saldoLiquido,
    saldoProjetado,
    thirdRiskPercent: incomeBaseline > 0 ? round2((terceirosCartoes / incomeBaseline) * 100) : 0,
    cards: cardList,
    people,
    myExpenses: expenses.filter((i) => i.mineAmount > 0),
    avulsos,
    myAvulsos: avulsos.filter((i) => i.mineAmount > 0),
    thirdAvulsos: avulsos.filter((i) => i.thirdAmount > 0),
    incomes,
    activeInstallments: active,
    pendingPeopleCount: people.filter((p) => p.pending > 0).length,
  };
}

function toPersonItem(inst: InstLite, isIncome: boolean): PersonItem {
  const defaultEmoji = isIncome
    ? "💵"
    : inst.transaction.kind === "PIX_CREDIT"
    ? "💙"
    : inst.transaction.card
    ? "💳"
    : "🏷️";
  return {
    installmentId: inst.id,
    transactionId: inst.transactionId,
    description: inst.transaction.description,
    amount: round2(isIncome ? inst.amount : inst.thirdAmount),
    number: inst.number,
    total: inst.total,
    paid: inst.paid,
    kind: inst.transaction.kind,
    isIncome,
    cardName: inst.transaction.card?.name ?? null,
    cardEmoji: inst.transaction.card?.emoji ?? null,
    categoryEmoji:
      inst.transaction.category?.emoji && inst.transaction.category.emoji !== "📦"
        ? inst.transaction.category.emoji
        : defaultEmoji,
    recurring: inst.transaction.recurring,
  };
}

// ---------------------------------------------------------------- projeção 12 meses

export type ProjectionPoint = {
  month: string;
  label: string;
  labelShort: string;
  faturaTotal: number;
  totalExpenses: number;
  minhaParte: number;
  terceiros: number;
  freeCash: number;
  endingCount: number;
  endingRelief: number;
  pendingPeopleCount: number;
};

export function buildProjection(
  installments: InstLite[],
  startMonth: string,
  count: number,
  incomeBaseline: number,
): ProjectionPoint[] {
  const months = monthsBetween(startMonth, count);
  const lastByTransaction = new Map<string, { month: string; amount: number }>();
  for (const inst of installments) {
    const current = lastByTransaction.get(inst.transactionId);
    if (!current || inst.referenceMonth > current.month) {
      lastByTransaction.set(inst.transactionId, {
        month: inst.referenceMonth,
        amount: inst.amount,
      });
    }
  }

  return months.map((month) => {
    const active = installments.filter((i) => i.referenceMonth === month);
    const expenses = active.filter((i) => i.transaction.kind !== "INCOME");
    const faturaTotal = round2(
      expenses.filter((i) => i.transaction.cardId).reduce((acc, i) => acc + i.amount, 0),
    );
    const avulsoTotal = round2(
      expenses.filter((i) => !i.transaction.cardId).reduce((acc, i) => acc + i.amount, 0),
    );
    const minhaParte = round2(expenses.reduce((acc, i) => acc + i.mineAmount, 0));
    const terceiros = round2(expenses.reduce((acc, i) => acc + i.thirdAmount, 0));
    const totalExpenses = round2(faturaTotal + avulsoTotal);

    let endingCount = 0;
    let endingRelief = 0;
    for (const item of lastByTransaction.values()) {
      if (item.month === month) {
        endingCount += 1;
        endingRelief = round2(endingRelief + item.amount);
      }
    }

    return {
      month,
      label: monthLabel(month),
      labelShort: monthLabelShort(month),
      faturaTotal,
      totalExpenses,
      minhaParte,
      terceiros,
      freeCash: round2(incomeBaseline + terceiros - totalExpenses),
      endingCount,
      endingRelief,
      pendingPeopleCount: 0,
    };
  });
}

// ---------------------------------------------------------------- simulador

export type PurchaseInput = {
  amount: number;
  installments: number;
  month: string;
};

export type Semaforo = "green" | "yellow" | "red";

export type SimulationResult = {
  monthlyAmount: number;
  installmentPlan: number[];
  freeNow: number;
  freeAfterPurchase: number;
  reserve: number;
  minFreeAfter: number;
  worstMonth: string;
  worstMonthLabel: string;
  status: Semaforo;
  statusLabel: string;
  statusMessage: string;
  perMonth: {
    month: string;
    label: string;
    freeBefore: number;
    installment: number;
    freeAfter: number;
    reserve: number;
    margin: number;
  }[];
  purchaseTotal: number;
};

function getFreeForMonth(projection: ProjectionPoint[], month: string, fallback: number): number {
  const point = projection.find((p) => p.month === month);
  return point ? point.freeCash : fallback;
}

export function simulatePurchase(
  input: PurchaseInput,
  projection: ProjectionPoint[],
  safetyMarginPercent: number,
  incomeBaseline: number,
): SimulationResult {
  const amount = Math.max(0, input.amount || 0);
  const n = Math.max(1, Math.min(48, Math.floor(input.installments || 1)));
  const plan = splitAmount(amount, n);
  const reserve = round2((incomeBaseline * Math.max(0, safetyMarginPercent)) / 100);
  const currentFree = projection[0]?.freeCash ?? round2(incomeBaseline - 0);

  const perMonth = plan.map((installment, index) => {
    const month = addMonths(input.month, index);
    const freeBefore = getFreeForMonth(projection, month, currentFree);
    return {
      month,
      label: monthLabel(month),
      freeBefore,
      installment,
      freeAfter: round2(freeBefore - installment),
      reserve,
      margin: round2(freeBefore - installment - reserve),
    };
  });

  const worst = perMonth.reduce((acc, item) => (item.margin < acc.margin ? item : acc), perMonth[0]!);
  const minFreeAfter = worst.margin;
  const freeAfterPurchase = round2(currentFree - plan[0]!);

  let status: Semaforo = "green";
  let statusLabel = "Compra segura";
  let statusMessage = "Cabe no orçamento e ainda preserva sua margem de segurança.";
  if (minFreeAfter < 0 && minFreeAfter >= -reserve) {
    status = "yellow";
    statusLabel = "Atenção ao limite";
    statusMessage = "A compra cabe, mas vai consumir parte da sua reserva de segurança.";
  } else if (minFreeAfter < -reserve) {
    status = "red";
    statusLabel = "Vai comprometer o saldo";
    statusMessage = "Em pelo menos um mês o saldo fica negativo. Melhor adiar ou reduzir o valor.";
  }

  return {
    monthlyAmount: plan[0] ?? amount,
    installmentPlan: plan,
    freeNow: currentFree,
    freeAfterPurchase,
    reserve,
    minFreeAfter,
    worstMonth: worst.month,
    worstMonthLabel: worst.label,
    status,
    statusLabel,
    statusMessage,
    perMonth,
    purchaseTotal: round2(amount),
  };
}

export type BestMonthOption = {
  month: string;
  label: string;
  score: number;
  freeBefore: number;
  minFreeAfter: number;
  status: Semaforo;
  endingCount: number;
  endingRelief: number;
  relief: number;
};

export type BestMonthResult = {
  recommendation: BestMonthOption;
  options: BestMonthOption[];
  current: BestMonthOption;
  nextEndings: ProjectionPoint[];
  reason: string;
};

export function rankBestMonths(
  input: PurchaseInput,
  projection: ProjectionPoint[],
  safetyMarginPercent: number,
  incomeBaseline: number,
): BestMonthResult {
  const options: BestMonthOption[] = projection.map((point) => {
    const simulation = simulatePurchase(
      { ...input, month: point.month },
      projection.filter((p) => p.month >= point.month),
      safetyMarginPercent,
      incomeBaseline,
    );
    return {
      month: point.month,
      label: point.label,
      score: simulation.minFreeAfter,
      freeBefore: point.freeCash,
      minFreeAfter: simulation.minFreeAfter,
      status: simulation.status,
      endingCount: point.endingCount,
      endingRelief: point.endingRelief,
      relief: round2((projection[0]?.minhaParte ?? 0) - point.minhaParte),
    };
  });

  const current = options[0]!;
  const safeOptions = options.filter((o) => o.status !== "red");
  const firstSafe = safeOptions.find((o) => o.month >= projection[0]!.month);
  const recommendation = current.status === "green"
    ? current
    : (firstSafe ?? options.reduce((acc, o) => (o.score > acc.score ? o : acc), current));

  const nextEndings = projection
    .filter((p) => p.endingCount > 0 && p.month >= projection[0]!.month)
    .slice(0, 4);

  let reason: string;
  if (recommendation.month === current.month) {
    reason =
      "A compra já cabe no seu orçamento atual. Se puder esperar, os meses com parcelas terminando tendem a abrir ainda mais folga.";
  } else if (recommendation.endingCount > 0) {
    reason = `Em ${recommendation.label}, ${recommendation.endingCount} parcelamento(s) terminam e liberam ${brl(
      recommendation.endingRelief,
    )} na fatura — o primeiro mês em que a compra cabe com segurança.`;
  } else {
    reason = `O primeiro mês com folga suficiente para a compra é ${recommendation.label}, com ${brl(
      Math.max(0, recommendation.minFreeAfter),
    )} de margem após a reserva de segurança.`;
  }

  return { recommendation, options, current, nextEndings, reason };
}

// ---------------------------------------------------------------- insights (heurísticas)

export type Insight = {
  id: string;
  severity: "danger" | "warning" | "success" | "info";
  emoji: string;
  title: string;
  body: string;
};

export function buildInsights(
  summary: MonthSummary,
  projection: ProjectionPoint[],
  safetyMarginPercent: number,
): Insight[] {
  const insights: Insight[] = [];
  const baseline = summary.incomeBaseline || summary.incomeOwn;

  if (baseline > 0 && summary.thirdRiskPercent >= 30) {
    insights.push({
      id: "third-risk-high",
      severity: "danger",
      emoji: "🚨",
      title: "Risco alto de terceiros no cartão",
      body: `${brl(summary.terceirosCartoes)} da fatura pertencem a terceiros (${summary.thirdRiskPercent.toFixed(
        0,
      )}% da sua renda). Se alguém atrasar, você precisa cobrir a fatura inteira. Considere reduzir compras para terceiros ou pedir adiantamento.`,
    });
  } else if (baseline > 0 && summary.thirdRiskPercent >= 20) {
    insights.push({
      id: "third-risk-medium",
      severity: "warning",
      emoji: "⚠️",
      title: "Atenção ao crédito emprestado",
      body: `${summary.thirdRiskPercent.toFixed(
        0,
      )}% da sua renda está comprometida com a parte de terceiros nos cartões (${brl(
        summary.terceirosCartoes,
      )}). O ideal é manter abaixo de 20%.`,
    });
  } else if (summary.terceirosCartoes === 0) {
    insights.push({
      id: "third-risk-zero",
      severity: "success",
      emoji: "✅",
      title: "Nenhum terceiro nos cartões",
      body: "Toda a fatura deste mês é sua. Risco de inadimplência de terceiros: zero.",
    });
  }

  if (summary.saldoProjetado < 0) {
    insights.push({
      id: "negative-balance",
      severity: "danger",
      emoji: "📉",
      title: "Saldo projetado negativo",
      body: `Mesmo recebendo tudo de terceiros, o mês fecha em ${brl(
        summary.saldoProjetado,
      )}. Revise os gastos ou antecipe recebíveis antes de assumir novas parcelas.`,
    });
  }

  const endings = projection.filter((p) => p.endingCount > 0).slice(0, 3);
  for (const point of endings) {
    if (point.month === projection[0]?.month) continue;
    insights.push({
      id: `ending-${point.month}`,
      severity: "info",
      emoji: "📊",
      title: `Alívio em ${point.label}`,
      body: `${point.endingCount} parcelamento(s) terminam e liberam ${brl(
        point.endingRelief,
      )} da fatura. Boa janela para planejar a próxima compra.`,
    });
  }

  const leaks = summary.activeInstallments.filter(
    (i) => i.transaction.kind !== "INCOME" && i.mineAmount > 0 && i.amount <= 60,
  );
  const leakTotal = round2(leaks.reduce((acc, i) => acc + i.mineAmount, 0));
  if (leakTotal >= 30) {
    insights.push({
      id: "leak",
      severity: "warning",
      emoji: "🕵️",
      title: "Possível vazamento financeiro",
      body: `Você tem ${leaks.length} lançamento(s) pequeno(s) somando ${brl(
        leakTotal,
      )} neste mês (lanches, taxas, estacionamento). Cortar 30% disso liberaria ${brl(
        round2(leakTotal * 0.3),
      )}/mês.`,
    });
  }

  const biggestCard = summary.cards[0];
  if (biggestCard && summary.faturaTotal > 0 && biggestCard.total / summary.faturaTotal >= 0.55) {
    insights.push({
      id: "card-concentration",
      severity: "info",
      emoji: "💳",
      title: `Concentração no ${biggestCard.card.name}`,
      body: `${percentLabel(biggestCard.total, summary.faturaTotal)} da fatura está em um único cartão (${brl(
        biggestCard.total,
      )}). Distribuir compras reduz o risco de estourar o limite.`,
    });
  }

  if (baseline > 0 && summary.minhaParteTotal > 0) {
    const free = round2(baseline - summary.minhaParteTotal);
    const reserve = round2((baseline * safetyMarginPercent) / 100);
    insights.push({
      id: "free-cash",
      severity: free >= reserve ? "success" : free > 0 ? "warning" : "danger",
      emoji: free >= reserve ? "🟢" : free > 0 ? "🟡" : "🔴",
      title: "Folga do mês após sua parte",
      body: `Sobram ${brl(free)} da sua renda após pagar sua parte das faturas. Sua reserva alvo é ${brl(
        reserve,
      )} (${safetyMarginPercent.toFixed(0)}% da renda).`,
    });
  }

  return insights.slice(0, 6);
}

// ---------------------------------------------------------------- WhatsApp

export function buildChargeMessage(
  person: { name: string; emoji?: string },
  items: PersonItem[],
  month: string,
  pixKey?: string | null,
): string {
  const pending = items.filter((i) => !i.paid);
  const total = round2(pending.reduce((acc, i) => acc + i.amount, 0));
  const lines: string[] = [];
  lines.push(`Oi, ${person.name}! Tudo bem? 😊`);
  lines.push("");
  lines.push(`Segue o resumo de ${monthLabel(month)}:`);
  lines.push("");
  if (pending.length === 0) {
    lines.push("Está tudo em dia por aqui — nada pendente este mês. Obrigado! 🙌");
  } else {
    for (const item of pending) {
      const label = installmentLabel(item.description, item.number, item.total);
      const tag = item.isIncome ? " (receita fixa)" : item.kind === "PIX_CREDIT" ? " (Pix no crédito)" : "";
      lines.push(`• ${label}${tag}: ${brl(item.amount)}`);
    }
    lines.push("");
    lines.push(`*Total: ${brl(total)}*`);
    if (pixKey) {
      lines.push("");
      lines.push(`Chave Pix: ${pixKey}`);
    }
    lines.push("");
    lines.push("Qualquer dúvida me avisa. Obrigado! 🙏");
  }
  return lines.join("\n");
}

export function whatsappLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
