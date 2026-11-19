import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { addMonths, billingMonthForDate, brazilDateParts, isValidMonthKey } from "./months";
import { suggestCategory } from "./categorize";
import { getActiveMonthFor } from "./settings";

/**
 * Cliente Pluggy (Open Finance Brasil) — multiusuário.
 * Docs: https://docs.pluggy.ai
 * Sem credenciais configuradas, o app continua funcionando com importação manual.
 */

const BASE_URL = (process.env.PLUGGY_BASE_URL || "https://api.pluggy.ai").replace(/\/$/, "");

type PluggyItem = {
  id: string;
  clientUserId?: string | null;
  status?: string;
  connector?: { name?: string | null } | null;
};

type PluggyAccount = {
  id: string;
  itemId?: string;
  name: string;
  type: string;
  subtype?: string;
  creditData?: {
    brand?: string;
    creditLimit?: number;
    availableCreditLimit?: number;
    balanceCloseDate?: string;
    balanceDueDate?: string;
  };
};

type PluggyTransaction = {
  id: string;
  description: string;
  amount: number;
  date: string;
  type?: string;
  status?: "PENDING" | "POSTED" | string;
  category?: string | null;
  accountId: string;
  paymentData?: { paymentMethod?: string | null };
  creditCardMetadata?: {
    totalInstallments?: number;
    installmentNumber?: number;
    purchaseDate?: string;
  } | null;
};

let cachedKey: { key: string; expiresAt: number } | null = null;

export function pluggyConfigured(): boolean {
  return Boolean(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET);
}

/**
 * Na API oficial da Pluggy, cartões de crédito têm `type: "CREDIT"` e `subtype: "CREDIT_CARD"`.
 * Aceitamos também `type === "CREDIT_CARD"` por compatibilidade com mocks/sandboxes.
 */
export function isCreditCardAccount(account: Pick<PluggyAccount, "type" | "subtype">): boolean {
  const type = (account.type || "").toUpperCase();
  const subtype = (account.subtype || "").toUpperCase();
  if (type === "CREDIT_CARD" || subtype === "CREDIT_CARD") return true;
  if (type === "CREDIT" && (!subtype || subtype === "CREDIT_CARD")) return true;
  return false;
}

async function getApiKey(): Promise<string> {
  if (cachedKey && cachedKey.expiresAt > Date.now()) return cachedKey.key;
  if (!pluggyConfigured()) throw new Error("Pluggy não configurado (PLUGGY_CLIENT_ID/SECRET).");

  const response = await fetch(`${BASE_URL}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: process.env.PLUGGY_CLIENT_ID,
      clientSecret: process.env.PLUGGY_CLIENT_SECRET,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Falha de autenticação no Pluggy (HTTP ${response.status}).`);
  const payload = (await response.json()) as { apiKey?: string };
  if (!payload.apiKey) throw new Error("Pluggy não retornou apiKey.");
  cachedKey = { key: payload.apiKey, expiresAt: Date.now() + 20 * 60 * 1000 };
  return payload.apiKey;
}

async function pluggyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const apiKey = await getApiKey();
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-API-KEY": apiKey,
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Pluggy HTTP ${response.status}: ${detail.slice(0, 220)}`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Gera Connect Token vinculado ao userId (clientUserId) e opcionalmente ao webhookUrl. */
export async function createConnectToken(userId: string, webhookUrl?: string): Promise<string> {
  const options: Record<string, string> = { clientUserId: userId };
  if (webhookUrl && webhookUrl.startsWith("https://")) {
    options.webhookUrl = webhookUrl;
  }
  const payload = await pluggyFetch<{ accessToken?: string }>("/connect_token", {
    method: "POST",
    body: JSON.stringify({ options }),
  });
  if (!payload.accessToken) throw new Error("Pluggy não retornou accessToken.");
  return payload.accessToken;
}

async function fetchPluggyItem(itemId: string): Promise<PluggyItem> {
  return pluggyFetch<PluggyItem>(`/items/${encodeURIComponent(itemId)}`);
}

/** Remove o item na Pluggy ao desconectar (evita itemId órfão). */
export async function deletePluggyItem(itemId: string): Promise<void> {
  if (!pluggyConfigured() || !itemId.trim()) return;
  try {
    await pluggyFetch<void>(`/items/${encodeURIComponent(itemId.trim())}`, {
      method: "DELETE",
    });
  } catch (error) {
    console.warn(`[Pluggy] Aviso ao remover item ${itemId} na Pluggy:`, error);
  }
}

/**
 * Registra (ou confirma) a conexão de um item para o usuário,
 * validando posse tanto no banco local quanto no campo `clientUserId` da Pluggy.
 */
export async function registerPluggyConnection(
  userId: string,
  itemId: string,
  connectorName?: string | null,
) {
  const clean = itemId.trim();
  if (!clean || clean.length > 200) throw new Error("itemId inválido.");

  const existing = await prisma.pluggyConnection.findUnique({ where: { itemId: clean } });
  if (existing && existing.userId !== userId) {
    throw new Error("Esta conexão bancária já está vinculada a outra conta.");
  }

  // Se ainda não pertence ao usuário localmente, valida na API da Pluggy se o item
  // foi criado para este userId (evita sequestro/IDOR de itemIds de terceiros).
  let resolvedConnectorName = connectorName?.slice(0, 120) || existing?.connectorName || null;
  if (!existing) {
    const remoteItem = await fetchPluggyItem(clean);
    if (remoteItem.clientUserId && remoteItem.clientUserId !== userId) {
      throw new Error("Esta conexão bancária pertence a outro usuário.");
    }
    if (!remoteItem.clientUserId) {
      throw new Error("Conexão bancária sem titularidade verificável. Reconecte usando o botão do app.");
    }
    resolvedConnectorName =
      remoteItem.connector?.name?.slice(0, 120) || resolvedConnectorName;
  }

  return prisma.pluggyConnection.upsert({
    where: { itemId: clean },
    update: { connectorName: resolvedConnectorName },
    create: {
      userId,
      itemId: clean,
      connectorName: resolvedConnectorName,
    },
  });
}

async function listAccounts(itemId: string): Promise<PluggyAccount[]> {
  const payload = await pluggyFetch<{ results?: PluggyAccount[] }>(
    `/accounts?itemId=${encodeURIComponent(itemId)}`,
  );
  return payload.results ?? [];
}

/**
 * Busca transações em `GET /v2/transactions` usando paginação por cursor (`next`),
 * sem `pageSize` nem `from` (removidos na v2), filtrando a janela de dias em memória
 * e com proteção contra loop infinito.
 */
async function listTransactions(accountId: string, cutoffIsoDate: string): Promise<PluggyTransaction[]> {
  const all: PluggyTransaction[] = [];
  let nextPath: string | null = `/v2/transactions?${new URLSearchParams({ accountId }).toString()}`;
  const seenPaths = new Set<string>();

  for (let guard = 0; guard < 20 && nextPath; guard += 1) {
    if (seenPaths.has(nextPath)) break;
    seenPaths.add(nextPath);

    const payload: { results?: PluggyTransaction[]; next?: string | null } =
      await pluggyFetch<{ results?: PluggyTransaction[]; next?: string | null }>(nextPath);
    const results = payload.results ?? [];
    for (const tx of results) {
      const txDay = (tx.date || "").slice(0, 10);
      if (!txDay || txDay >= cutoffIsoDate) {
        all.push(tx);
      }
    }

    const rawNext: string | null = payload.next?.trim() || null;
    if (!rawNext || results.length === 0) break;

    if (rawNext.startsWith("http://") || rawNext.startsWith("https://")) {
      const parsed: URL = new URL(rawNext);
      nextPath = `${parsed.pathname}${parsed.search}`;
    } else if (rawNext.startsWith("/")) {
      nextPath = rawNext;
    } else if (rawNext.startsWith("?")) {
      nextPath = `/v2/transactions${rawNext}`;
    } else {
      nextPath = `/v2/transactions?${new URLSearchParams({ accountId, after: rawNext }).toString()}`;
    }
  }

  return all;
}

function dayFromDate(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const isoDate = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const day = Number(isoDate.slice(8, 10));
    if (day >= 1 && day <= 31) return day;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return brazilDateParts(parsed).day;
}

function normalizeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function descriptionTokens(value: string): string[] {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4);
}

async function resolveCard(
  userId: string,
  account: PluggyAccount,
  connectorName?: string | null,
): Promise<{ id: string; closingDay: number } | null> {
  if (!isCreditCardAccount(account)) return null;

  // Vínculo principal pelo accountId consolidado da Pluggy (cobre cartões virtuais e físicos).
  const byExternal = await prisma.card.findFirst({
    where: { userId, externalId: account.id },
    select: { id: true, closingDay: true },
  });
  if (byExternal) return byExternal;

  const cleanName = account.name.replace(/cart[ãa]o/gi, "").replace(/cr[ée]dito/gi, "").trim();
  const accountKey = normalizeKey(cleanName);
  const connectorKey = normalizeKey(connectorName || "");

  const cards = await prisma.card.findMany({
    where: { userId, externalId: null },
    select: { id: true, name: true, issuer: true, closingDay: true },
  });
  const byName = cards.find((card) => {
    const nameKey = normalizeKey(card.name);
    const issuerKey = normalizeKey(card.issuer || "");
    if (!nameKey) return false;
    if (accountKey.length >= 3 && (nameKey.includes(accountKey) || accountKey.includes(nameKey))) {
      return true;
    }
    if (
      connectorKey.length >= 3 &&
      (nameKey.includes(connectorKey) ||
        connectorKey.includes(nameKey) ||
        (issuerKey.length >= 3 && (issuerKey.includes(connectorKey) || connectorKey.includes(issuerKey))))
    ) {
      return true;
    }
    return false;
  });
  if (byName) {
    await prisma.card.update({ where: { id: byName.id }, data: { externalId: account.id } });
    return { id: byName.id, closingDay: byName.closingDay };
  }

  const closingDay = dayFromDate(account.creditData?.balanceCloseDate, 25);
  const dueDay = dayFromDate(account.creditData?.balanceDueDate, 5);

  const created = await prisma.card.create({
    data: {
      userId,
      name: (connectorName && accountKey.length < 5 ? connectorName : cleanName) || "Cartão Pluggy",
      issuer: connectorName || "Pluggy",
      emoji: "💳",
      color: "#c8f065",
      externalId: account.id,
      limitAmount: account.creditData?.creditLimit ?? 0,
      closingDay,
      dueDay,
    },
    select: { id: true, closingDay: true },
  });
  return created;
}

function ignoreReason(
  tx: PluggyTransaction,
  description: string,
): "credit" | "payment" | null {
  const type = (tx.type || "").toUpperCase();
  // Em cartões na Pluggy: pagamentos de fatura e estornos vêm como CREDIT.
  if (type === "CREDIT") return "credit";
  if (!Number.isFinite(tx.amount) || tx.amount === 0) return "credit";
  // Se o tipo não vier preenchido, trata valores negativos como crédito/estorno.
  if (!type && tx.amount < 0) return "credit";
  if (/pagamento\s+(recebido|de\s+fatura|fatura|efetuado)|pagto\s+fatura/i.test(description)) {
    return "payment";
  }
  return null;
}

/**
 * Extrai número/total de parcelas e limpa o sufixo de parcela do título da compra
 * (ex.: "JSC COMERCIO DPARC01/05" -> título "JSC COMERCIO", parcela 1 de 5;
 *  "Fort Motos 9/10" -> título "Fort Motos", parcela 9 de 10).
 */
export function parsePluggyInstallment(
  rawDescription: string,
  metadata?: PluggyTransaction["creditCardMetadata"],
): {
  cleanTitle: string;
  installmentNumber: number;
  totalInstallments: number;
} {
  const original = (rawDescription || "Transação Pluggy").trim();
  let instNum = metadata?.installmentNumber ?? 0;
  let instTotal = metadata?.totalInstallments ?? 0;

  let cleaned = original;

  // Caso 1: formato PicPay / bancos com "PARC01/05" (inclusive colado ao nome truncado: "DPARC01/05", "*TPARC05/05")
  const parcMatch = cleaned.match(/PARC(?:ELA)?\s*0?(\d{1,2})\s*\/\s*0?(\d{1,2})\s*$/i);
  if (parcMatch) {
    const n = Number(parcMatch[1]);
    const t = Number(parcMatch[2]);
    if (t >= 2 && t <= 48 && n >= 1 && n <= t) {
      if (!instTotal) instTotal = t;
      if (!instNum) instNum = n;
    }
    cleaned = cleaned.slice(0, parcMatch.index).trim();
    // Se sobrou 1 letra isolada truncada logo antes de PARC (ex.: "JSC COMERCIO D" ou "AMAZONMKTPLC*T"), limpa.
    cleaned = cleaned.replace(/(\s+|\*)[A-Za-z]$/, "").trim();
  } else {
    // Caso 2: formato Nubank / padrão com "9/10", "6/12", "3/3" no final
    const slashMatch = cleaned.match(/(?:^|\s|[-·])0?(\d{1,2})\s*\/\s*0?(\d{1,2})\s*$/);
    if (slashMatch) {
      const n = Number(slashMatch[1]);
      const t = Number(slashMatch[2]);
      if (t >= 2 && t <= 48 && n >= 1 && n <= t) {
        if (!instTotal) instTotal = t;
        if (!instNum) instNum = n;
        cleaned = cleaned.slice(0, slashMatch.index).trim();
      }
    }
  }

  // Normaliza múltiplos espaços internos
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
  if (!cleaned) cleaned = original;

  const validTotal =
    Number.isFinite(instTotal) && instTotal >= 2 && instTotal <= 48 ? Math.round(instTotal) : 1;
  const validNum =
    validTotal > 1 && Number.isFinite(instNum) && instNum >= 1 && instNum <= validTotal
      ? Math.round(instNum)
      : 1;

  return {
    cleanTitle: cleaned.slice(0, 180),
    installmentNumber: validNum,
    totalInstallments: validTotal,
  };
}

type ExistingTxLite = {
  id: string;
  externalId: string | null;
  description: string;
  amount: number;
  installmentsTotal: number;
  purchaseDate: Date;
  cardId: string | null;
  source: string;
};

type ExistingMonthInstLite = {
  transactionId: string;
  description: string;
  amount: number;
  number: number;
  total: number;
  cardId: string | null;
};

function firstMonthOf(tx: PluggyTransaction, closingDay?: number | null): string | null {
  // Usa a data do lançamento na fatura (tx.date) para posicionar no mês correto de cobrança,
  // respeitando o fuso America/Sao_Paulo e o dia de fechamento do cartão.
  const raw = tx.date || tx.creditCardMetadata?.purchaseDate;
  if (!raw) return null;
  const month = billingMonthForDate(raw, closingDay);
  return isValidMonthKey(month) ? month : null;
}

async function importTransaction(
  userId: string,
  tx: PluggyTransaction,
  card: { id: string; closingDay: number } | null,
  categoryMap: Map<string, string>,
  activeMonth: string,
  existingIds: Set<string>,
  recentTxs: ExistingTxLite[],
  activeMonthInstallments: ExistingMonthInstLite[],
): Promise<"created" | "duplicate" | "past_bill" | "ignored"> {
  if (existingIds.has(tx.id)) return "duplicate";

  const rawDescription = (tx.description || "Transação Pluggy").slice(0, 180);
  const reason = ignoreReason(tx, rawDescription);
  if (reason) return "ignored";

  const billMonth = firstMonthOf(tx, card?.closingDay);
  if (!billMonth) return "ignored";

  // Só envia para a Triagem compras da fatura atual (activeMonth) — nunca faturas passadas nem futuras!
  if (billMonth !== activeMonth) return "past_bill";

  const { cleanTitle, installmentNumber, totalInstallments } = parsePluggyInstallment(
    rawDescription,
    tx.creditCardMetadata,
  );
  const installmentAmount = Math.round(Math.abs(tx.amount) * 100) / 100;
  const totalAmount =
    totalInstallments > 1
      ? Math.round(installmentAmount * totalInstallments * 100) / 100
      : installmentAmount;
  const firstReferenceMonth =
    totalInstallments > 1 && installmentNumber > 1
      ? addMonths(billMonth, -(installmentNumber - 1))
      : billMonth;

  const purchaseDate = new Date(tx.date || new Date().toISOString());
  const txTime = purchaseDate.getTime();
  const txNorm = normalizeKey(cleanTitle);
  const txTokens = descriptionTokens(cleanTitle);

  // Escudo 1: parcela já materializada neste mês por compra parcelada importada anteriormente
  // (ex.: mês passado entrou 1/5 criando 5 parcelas; neste mês o banco envia 2/5 -> ignora sem duplicar).
  if (totalInstallments > 1) {
    const alreadyMaterialized = activeMonthInstallments.some((inst) => {
      if (Math.abs(inst.amount - installmentAmount) > 0.05) return false;
      const sameCard = Boolean(card?.id && inst.cardId && inst.cardId === card.id);
      const instNorm = normalizeKey(inst.description);
      const sameDesc = Boolean(
        txNorm && instNorm && (txNorm === instNorm || txNorm.includes(instNorm) || instNorm.includes(txNorm)),
      );
      if (sameCard && inst.total === totalInstallments && (sameDesc || inst.number === installmentNumber)) {
        return true;
      }
      return sameDesc && inst.total === totalInstallments;
    });
    if (alreadyMaterialized) {
      existingIds.add(tx.id);
      return "duplicate";
    }
  }

  // Escudo 2: PENDING -> POSTED com troca de tx.id na Pluggy ou compra manual recente igual.
  for (const existing of recentTxs) {
    const dayDiff = Math.abs(existing.purchaseDate.getTime() - txTime) / (24 * 60 * 60 * 1000);
    if (dayDiff > 3.5) continue;

    const exactAmount =
      Math.abs(existing.amount - installmentAmount) <= 0.02 ||
      Math.abs(existing.amount - totalAmount) <= 0.05;
    const perInstallment =
      existing.installmentsTotal > 1
        ? Math.abs(existing.amount / existing.installmentsTotal - installmentAmount) <= 0.05
        : false;
    if (!exactAmount && !perInstallment) continue;

    const sameCard = Boolean(card?.id && existing.cardId && existing.cardId === card.id);
    const exNorm = normalizeKey(existing.description);
    const sameDesc = Boolean(
      txNorm && exNorm && (txNorm === exNorm || txNorm.includes(exNorm) || exNorm.includes(txNorm)),
    );
    const exTokens = descriptionTokens(existing.description);
    const sharedKeyword = txTokens.some((t) => exTokens.includes(t));

    if (existing.source === "OPEN_FINANCE" && sameCard && dayDiff <= 2 && sameDesc) {
      if (existing.externalId !== tx.id) {
        await prisma.transaction
          .update({ where: { id: existing.id }, data: { externalId: tx.id } })
          .catch(() => {});
        existing.externalId = tx.id;
      }
      existingIds.add(tx.id);
      return "duplicate";
    }

    if (existing.source !== "OPEN_FINANCE" && (sameCard || sharedKeyword)) {
      existingIds.add(tx.id);
      return "duplicate";
    }
  }

  const suggested = suggestCategory(`${cleanTitle} ${tx.category ?? ""}`);
  const categoryId = categoryMap.get(suggested.name) ?? null;
  const isPix = Boolean(
    tx.paymentData?.paymentMethod?.toUpperCase().includes("PIX") || /pix/i.test(cleanTitle),
  );
  const kind = isPix ? "PIX_CREDIT" : "EXPENSE";

  const parcelNote =
    totalInstallments > 1
      ? ` · parcela ${installmentNumber} de ${totalInstallments} (${installmentAmount.toFixed(2).replace(".", ",")}/mês)`
      : "";
  const statusNote = (tx.status || "").toUpperCase() === "PENDING" ? " · fatura aberta" : "";

  const notes = `Importado via Pluggy${statusNote}${parcelNote}${
    tx.category ? ` · categoria original: ${tx.category}` : ""
  }`.slice(0, 500);

  try {
    const createdRow = await prisma.transaction.create({
      data: {
        userId,
        description: cleanTitle,
        kind,
        amount: totalAmount,
        purchaseDate,
        firstReferenceMonth,
        installmentsTotal: totalInstallments,
        ownership: "MINE",
        splitMinePercent: 100,
        cardId: card?.id ?? null,
        categoryId,
        source: "OPEN_FINANCE",
        status: "PENDING_TRIAGE",
        notes,
        externalId: tx.id,
      },
      select: {
        id: true,
        externalId: true,
        description: true,
        amount: true,
        installmentsTotal: true,
        purchaseDate: true,
        cardId: true,
        source: true,
      },
    });
    existingIds.add(tx.id);
    recentTxs.push(createdRow);
    return "created";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      existingIds.add(tx.id);
      return "duplicate";
    }
    throw error;
  }
}

export type PluggySyncResult = {
  created: number;
  skipped: number;
  pastBillSkipped: number;
  accounts: number;
  cards: number;
  errors: string[];
  skippedCooldown?: boolean;
};

export async function syncPluggyItem(
  userId: string,
  itemId?: string,
  options?: { staleMinutes?: number },
): Promise<PluggySyncResult> {
  let itemIds: string[];

  if (itemId) {
    itemIds = itemId
      .split(/[,;\n]+/)
      .map((id) => id.trim())
      .filter(Boolean);
  } else {
    const connections = await prisma.pluggyConnection.findMany({
      where: { userId },
      select: { itemId: true, lastSyncAt: true },
    });
    if (options?.staleMinutes && options.staleMinutes > 0) {
      const cutoff = Date.now() - options.staleMinutes * 60 * 1000;
      const stale = connections.filter(
        (c) => !c.lastSyncAt || c.lastSyncAt.getTime() < cutoff,
      );
      if (stale.length === 0) {
        return {
          created: 0,
          skipped: 0,
          pastBillSkipped: 0,
          accounts: 0,
          cards: 0,
          errors: [],
          skippedCooldown: true,
        };
      }
      itemIds = stale.map((c) => c.itemId);
    } else {
      itemIds = connections.map((connection) => connection.itemId);
    }
  }

  if (itemIds.length === 0) {
    throw new Error("Nenhuma conexão bancária encontrada. Conecte um banco primeiro.");
  }

  const owned = await prisma.pluggyConnection.findMany({
    where: { userId, itemId: { in: itemIds } },
    select: { itemId: true, connectorName: true },
  });
  const ownedMap = new Map(owned.map((connection) => [connection.itemId, connection.connectorName]));
  const unauthorized = itemIds.filter((id) => !ownedMap.has(id));
  if (unauthorized.length > 0) {
    throw new Error("Uma ou mais conexões não pertencem à sua conta.");
  }

  const [categories, activeMonth, recentTxs] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true } }),
    getActiveMonthFor(userId),
    prisma.transaction.findMany({
      where: {
        userId,
        purchaseDate: { gte: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000) },
      },
      select: {
        id: true,
        externalId: true,
        description: true,
        amount: true,
        installmentsTotal: true,
        purchaseDate: true,
        cardId: true,
        source: true,
      },
    }),
  ]);
  const activeInstRows = await prisma.installment.findMany({
    where: {
      referenceMonth: activeMonth,
      transaction: { userId },
    },
    select: {
      transactionId: true,
      amount: true,
      number: true,
      total: true,
      transaction: { select: { description: true, cardId: true } },
    },
  });
  const activeMonthInstallments: ExistingMonthInstLite[] = activeInstRows.map((row) => ({
    transactionId: row.transactionId,
    description: row.transaction.description,
    amount: row.amount,
    number: row.number,
    total: row.total,
    cardId: row.transaction.cardId,
  }));
  const categoryMap = new Map(categories.map((category) => [category.name, category.id]));
  // Busca janela curta de 45 dias (suficiente para toda a fatura aberta sem carregar histórico antigo).
  const fromParts = brazilDateParts(new Date(Date.now() - 45 * 24 * 60 * 60 * 1000));
  const from = `${fromParts.year}-${String(fromParts.month).padStart(2, "0")}-${String(fromParts.day).padStart(2, "0")}`;

  let created = 0;
  let skipped = 0;
  let pastBillSkipped = 0;
  let cards = 0;
  let accountsTotal = 0;
  const errors: string[] = [];

  for (const currentId of itemIds) {
    try {
      let remoteStatus = "CONNECTED";
      let remoteConnectorName: string | undefined = ownedMap.get(currentId) || undefined;
      try {
        const remoteItem = await fetchPluggyItem(currentId);
        if (remoteItem.connector?.name) {
          remoteConnectorName = remoteItem.connector.name.slice(0, 120);
        }
        if (remoteItem.status && ["LOGIN_ERROR", "OUTDATED", "WAITING_USER_INPUT"].includes(remoteItem.status)) {
          remoteStatus = remoteItem.status;
        }
      } catch {
        // Segue tentando buscar contas mesmo se /items falhar pontualmente.
      }

      const accounts = await listAccounts(currentId);
      accountsTotal += accounts.length;

      for (const account of accounts) {
        if (!isCreditCardAccount(account)) continue;

        const card = await resolveCard(userId, account, remoteConnectorName);
        if (card) cards += 1;

        const transactions = await listTransactions(account.id, from);
        if (transactions.length === 0) continue;

        const externalIds = transactions.map((tx) => tx.id).filter(Boolean);
        const existingRows = await prisma.transaction.findMany({
          where: { userId, externalId: { in: externalIds } },
          select: { externalId: true },
        });
        const existingSet = new Set(
          existingRows.map((row) => row.externalId).filter((id): id is string => Boolean(id)),
        );

        for (const tx of transactions) {
          const outcome = await importTransaction(
            userId,
            tx,
            card,
            categoryMap,
            activeMonth,
            existingSet,
            recentTxs,
            activeMonthInstallments,
          );
          if (outcome === "created") created += 1;
          else if (outcome === "past_bill") pastBillSkipped += 1;
          else skipped += 1;
        }
      }

      await prisma.pluggyConnection.updateMany({
        where: { userId, itemId: currentId },
        data: {
          lastSyncAt: new Date(),
          status: remoteStatus,
          ...(remoteConnectorName ? { connectorName: remoteConnectorName } : {}),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(msg);
      console.error(`[Pluggy] Falha ao sincronizar item ${currentId}:`, error);
      await prisma.auditLog.create({
        data: {
          userId,
          action: "PLUGGY_SYNC_ERROR",
          detail: `item ${currentId} falhou: ${msg.slice(0, 350)}`,
        },
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      userId,
      action: "PLUGGY_SYNC",
      detail: `${itemIds.length} item(s) | fatura=${activeMonth} | ${created} criadas | ${pastBillSkipped} de outras faturas | ${skipped} ignoradas/duplicadas | ${accountsTotal} contas`,
    },
  });

  return { created, skipped, pastBillSkipped, accounts: accountsTotal, cards, errors };
}

/** Cron: sincroniza todas as conexões de todos os usuários (isolando falhas por usuário). */
export async function syncAllPluggyUsers(): Promise<{
  users: number;
  created: number;
  errors: number;
}> {
  const rows = await prisma.pluggyConnection.findMany({
    select: { userId: true },
    distinct: ["userId"],
  });
  let created = 0;
  let errors = 0;
  for (const row of rows) {
    try {
      const res = await syncPluggyItem(row.userId);
      created += res.created;
      errors += res.errors.length;
    } catch {
      errors += 1;
    }
  }
  return { users: rows.length, created, errors };
}

/** Webhook: resolve o dono da conexão pelo itemId. */
export async function findPluggyOwner(itemId: string): Promise<string | null> {
  const connection = await prisma.pluggyConnection.findUnique({
    where: { itemId },
    select: { userId: true },
  });
  return connection?.userId ?? null;
}
