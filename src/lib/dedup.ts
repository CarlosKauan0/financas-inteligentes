import { suggestCategory } from "./categorize";

export interface DuplicateCandidate {
  id: string;
  description: string;
  amount: number;
  cardId: string | null;
  cardName: string | null;
  firstReferenceMonth: string;
  categoryName?: string | null;
}

export interface ConfirmedMonthItem {
  id: string;
  transactionId: string;
  description: string;
  amount: number; // valor da parcela naquele mês (ou valor cheio se 1x)
  cardId: string | null;
  cardName: string | null;
  referenceMonth: string;
  ownerLabel: string;
  categoryName: string | null;
  source: string;
}

export interface DuplicateHint {
  existingId: string;
  existingDescription: string;
  existingAmount: number;
  existingCardName: string | null;
  existingOwner: string;
  confidence: "high" | "medium";
  reason: string;
  via: "local" | "ai";
}

const SEMANTIC_GROUPS: string[][] = [
  ["posto", "shell", "ipiranga", "petrobras", "combust", "gasol", "etanol", "abastec", "br mania"],
  ["racao", "racoes", "pet", "cobasi", "petz", "paulo filho", "vet", "cachorro", "gato"],
  ["estacio", "parking", "ancar", "zona azul", "valet"],
  ["supermercado", "mercado", "pinheiro", "assai", "atacadao", "cometa", "mateus", "frangolandia", "mercantil", "feira"],
  ["ifood", "ifd", "rappi", "delivery", "lanche", "pizza", "hamburguer", "habib", "mcdonald", "burger", "cantina", "padaria", "almoco", "jantar", "calzone"],
  ["uber", "99app", "99pop", "corrida", "transporte"],
  ["farmacia", "drogasil", "pague menos", "drogaria", "extrafarma", "remedio"],
  ["netflix", "spotify", "youtube", "disney", "prime", "real debrid", "realdebrid", "streaming"],
  ["vivo", "claro", "tim", "oi", "celular", "recarga", "internet"],
  ["moto", "motos", "fort motos", "oficina", "borracharia", "pecas"],
  ["google", "gemini", "openai", "chatgpt", "claude", "icloud", "apple"],
  ["amazon", "shopee", "mercado livre", "mercadolivre", "meli", "shein", "magalu"],
  ["academia", "smartfit", "bluefit", "treino"],
];

function norm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string): string[] {
  return norm(value)
    .split(" ")
    .filter((t) => t.length >= 3);
}

function matchingSemanticGroup(a: string, b: string): string | null {
  const na = norm(a);
  const nb = norm(b);
  for (const group of SEMANTIC_GROUPS) {
    const aHit = group.find((kw) => na.includes(kw));
    const bHit = group.find((kw) => nb.includes(kw));
    if (aHit && bHit) {
      return `${aHit} ↔ ${bHit}`;
    }
  }
  return null;
}

/**
 * Detecta possíveis duplicidades entre um item da Triagem (Open Finance)
 * e os lançamentos já confirmados na mesma fatura/mês (inclusive manuais sem data exata).
 *
 * Nunca apaga automaticamente: devolve uma sugestão com nível de confiança e motivo
 * para o usuário confirmar com 1 toque ou ignorar caso seja uma compra repetida legítima.
 */
export function findSuspectedDuplicate(
  pending: DuplicateCandidate,
  confirmedItems: ConfirmedMonthItem[],
): DuplicateHint | null {
  const sameMonth = confirmedItems.filter(
    (item) => item.referenceMonth === pending.firstReferenceMonth,
  );
  if (sameMonth.length === 0) return null;

  const pendingCat = (pending.categoryName || suggestCategory(pending.description).name).toLowerCase();
  const pendingTokens = tokens(pending.description);
  const pendingCompact = norm(pending.description).replace(/\s+/g, "");

  let best: { score: number; hint: DuplicateHint } | null = null;

  for (const existing of sameMonth) {
    const amountDiff = Math.abs(existing.amount - pending.amount);
    if (amountDiff > 0.5) continue;

    const exactAmount = amountDiff <= 0.05;
    const sameCard = Boolean(pending.cardId && existing.cardId && pending.cardId === existing.cardId);

    const exTokens = tokens(existing.description);
    const exCompact = norm(existing.description).replace(/\s+/g, "");

    const directOverlap =
      (pendingCompact.length >= 4 &&
        exCompact.length >= 4 &&
        (pendingCompact.includes(exCompact) || exCompact.includes(pendingCompact))) ||
      pendingTokens.some((t) => t.length >= 4 && exTokens.some((e) => e.includes(t) || t.includes(e)));

    const semantic = matchingSemanticGroup(pending.description, existing.description);
    const exCat = (existing.categoryName || suggestCategory(existing.description).name).toLowerCase();
    const sameCategory =
      Boolean(pendingCat && exCat && pendingCat === exCat && pendingCat !== "outros");

    // Só exige tolerância > R$ 0,05 se houver forte correspondência de texto/semântica
    if (!exactAmount && !directOverlap && !semantic) continue;

    let score = exactAmount ? 45 : 25;
    const reasons: string[] = [exactAmount ? "mesmo valor" : "valor muito próximo"];

    if (sameCard) {
      score += 25;
      reasons.push(`mesmo cartão (${existing.cardName})`);
    }
    if (directOverlap) {
      score += 35;
      reasons.push("descrição parecida");
    } else if (semantic) {
      score += 30;
      reasons.push(`relação ${semantic}`);
    } else if (sameCategory) {
      score += 18;
      reasons.push(`mesma categoria (${existing.categoryName || pendingCat})`);
    }

    // Limiar mínimo para evitar falsos positivos barulhentos:
    // - mesmo valor + mesmo cartão (score >= 70) OU
    // - mesmo valor + nome/semântica parecida (score >= 75) OU
    // - mesmo valor + mesma categoria (score >= 63)
    if (score < 63) continue;

    const confidence: "high" | "medium" = score >= 85 ? "high" : "medium";
    const hint: DuplicateHint = {
      existingId: existing.transactionId,
      existingDescription: existing.description,
      existingAmount: existing.amount,
      existingCardName: existing.cardName,
      existingOwner: existing.ownerLabel,
      confidence,
      reason: reasons.join(" · "),
      via: "local",
    };

    if (!best || score > best.score) {
      best = { score, hint };
    }
  }

  return best?.hint ?? null;
}

