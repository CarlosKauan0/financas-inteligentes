import { prisma } from "./prisma";
import { buildPlan } from "./finance";
import { isValidMonthKey } from "./months";
import { suggestCategory } from "./categorize";

/**
 * Cliente Pluggy (Open Finance Brasil).
 * Docs: https://docs.pluggy.ai
 * Sem credenciais configuradas, o app continua funcionando com importação manual.
 */

const BASE_URL = process.env.PLUGGY_BASE_URL || "https://api.pluggy.ai";

type PluggyAccount = {
  id: string;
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
  return (await response.json()) as T;
}

export async function createConnectToken(): Promise<string> {
  const payload = await pluggyFetch<{ accessToken?: string }>("/connect_token", {
    method: "POST",
    body: JSON.stringify({}),
  });
  if (!payload.accessToken) throw new Error("Pluggy não retornou accessToken.");
  return payload.accessToken;
}

async function listAccounts(itemId: string): Promise<PluggyAccount[]> {
  const payload = await pluggyFetch<{ results?: PluggyAccount[] }>(`/accounts?itemId=${encodeURIComponent(itemId)}`);
  return payload.results ?? [];
}

async function listTransactions(accountId: string, from: string): Promise<PluggyTransaction[]> {
  const all: PluggyTransaction[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 20; guard += 1) {
    const params = new URLSearchParams({ accountId, pageSize: "500", from });
    if (cursor) params.set("after", cursor);
    const payload = await pluggyFetch<{ results?: PluggyTransaction[]; next?: string | null }>(
      `/v2/transactions?${params.toString()}`,
    );
    const results = payload.results ?? [];
    all.push(...results);
    cursor = payload.next ?? null;
    if (!cursor || results.length === 0) break;
  }
  return all;
}

function dayFromDate(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.getDate();
}

async function resolveCard(account: PluggyAccount): Promise<string | null> {
  if (account.type !== "CREDIT_CARD") return null;

  const byExternal = await prisma.card.findFirst({ where: { externalId: account.id } });
  if (byExternal) return byExternal.id;

  const cleanName = account.name.replace(/cart[ãa]o/gi, "").replace(/cr[ée]dito/gi, "").trim();
  const cards = await prisma.card.findMany();
  const byName = cards.find(
    (card) =>
      cleanName.length > 2 &&
      (card.name.toLowerCase().includes(cleanName.toLowerCase()) ||
        cleanName.toLowerCase().includes(card.name.toLowerCase())),
  );
  if (byName) {
    await prisma.card.update({ where: { id: byName.id }, data: { externalId: account.id } });
    return byName.id;
  }

  const created = await prisma.card.create({
    data: {
      name: cleanName || "Cartão Pluggy",
      issuer: "Pluggy",
      emoji: "🔴",
      color: "#f87171",
      externalId: account.id,
      limitAmount: account.creditData?.creditLimit ?? 0,
      closingDay: dayFromDate(account.creditData?.balanceCloseDate, 25),
      dueDay: dayFromDate(account.creditData?.balanceDueDate, 5),
    },
  });
  return created.id;
}

function firstMonthOf(tx: PluggyTransaction): string | null {
  const raw = tx.creditCardMetadata?.purchaseDate || tx.date;
  if (!raw) return null;
  const month = raw.slice(0, 7);
  return isValidMonthKey(month) ? month : null;
}

async function importTransaction(
  tx: PluggyTransaction,
  cardId: string | null,
  categoryMap: Map<string, string>,
  isCreditCard: boolean,
): Promise<boolean> {
  const existing = await prisma.transaction.findUnique({ where: { externalId: tx.id } });
  if (existing) return false;

  const firstReferenceMonth = firstMonthOf(tx);
  if (!firstReferenceMonth) return false;

  const description = (tx.description || "Transação Pluggy").slice(0, 180);
  const suggested = suggestCategory(`${description} ${tx.category ?? ""}`);
  const categoryId = categoryMap.get(suggested.name) ?? null;
  const isPix = Boolean(
    tx.paymentData?.paymentMethod?.toUpperCase().includes("PIX") || /pix/i.test(description),
  );

  let kind: string;
  if (isCreditCard) {
    kind = isPix ? "PIX_CREDIT" : "EXPENSE";
  } else {
    kind = tx.type === "CREDIT" ? "INCOME" : "EXPENSE";
  }

  const installmentsTotal = Math.max(
    1,
    Math.min(48, tx.creditCardMetadata?.totalInstallments ?? 1),
  );

  await prisma.transaction.create({
    data: {
      description,
      kind,
      amount: Math.abs(tx.amount ?? 0),
      purchaseDate: new Date(tx.date || new Date().toISOString()),
      firstReferenceMonth,
      installmentsTotal: kind === "INCOME" ? 1 : installmentsTotal,
      ownership: "MINE",
      splitMinePercent: 50,
      cardId,
      categoryId,
      source: "OPEN_FINANCE",
      status: "PENDING_TRIAGE",
      notes: `Importado via Pluggy${tx.category ? ` · categoria original: ${tx.category}` : ""}`,
      externalId: tx.id,
    },
  });

  return true;
}

export type PluggySyncResult = {
  created: number;
  skipped: number;
  accounts: number;
  cards: number;
};

export async function syncPluggyItem(itemId: string): Promise<PluggySyncResult> {
  const itemIds = itemId
    .split(/[,;\n]+/)
    .map((id) => id.trim())
    .filter(Boolean);

  if (itemIds.length === 0) throw new Error("Informe o(s) itemId(s) da conexão Pluggy.");

  const categories = await prisma.category.findMany();
  const categoryMap = new Map(categories.map((category) => [category.name, category.id]));
  const from = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  let created = 0;
  let skipped = 0;
  let cards = 0;
  let accountsTotal = 0;

  for (const currentId of itemIds) {
    try {
      const accounts = await listAccounts(currentId);
      accountsTotal += accounts.length;

      for (const account of accounts) {
        // Importa ESTRITAMENTE contas do tipo cartão de crédito (ignora conta corrente / débito)
        if (account.type !== "CREDIT_CARD") {
          continue;
        }

        const cardId = await resolveCard(account);
        if (cardId) cards += 1;
        const transactions = await listTransactions(account.id, from);
        for (const tx of transactions) {
          const imported = await importTransaction(
            tx,
            cardId,
            categoryMap,
            true,
          );
          if (imported) created += 1;
          else skipped += 1;
        }
      }
    } catch (error) {
      console.error(`[Pluggy] Falha ao sincronizar item ${currentId}:`, error);
      await prisma.auditLog.create({
        data: {
          action: "PLUGGY_SYNC_ERROR",
          detail: `item ${currentId} falhou: ${error instanceof Error ? error.message : String(error)}`,
        },
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      action: "PLUGGY_SYNC",
      detail: `${itemIds.length} item(s) (${itemIds.join(", ")}) | ${created} criadas | ${skipped} ignoradas | ${accountsTotal} contas`,
    },
  });

  return { created, skipped, accounts: accountsTotal, cards };
}

/** Webhook: importa uma transação avulsa (sem conta mapeada). */
export async function importPluggyTransactionById(transactionId: string): Promise<boolean> {
  const tx = await pluggyFetch<PluggyTransaction>(`/transactions/${encodeURIComponent(transactionId)}`);
  const account = await pluggyFetch<PluggyAccount>(`/accounts/${encodeURIComponent(tx.accountId)}`);
  if (account.type !== "CREDIT_CARD") return false;
  const cardId = await resolveCard(account);
  const categories = await prisma.category.findMany();
  const categoryMap = new Map(categories.map((category) => [category.name, category.id]));
  return importTransaction(tx, cardId, categoryMap, true);
}
