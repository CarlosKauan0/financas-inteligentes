import { PrismaClient } from "@prisma/client";

/** Auto-tag local (sem IA): regras por palavras-chave para categorização instantânea */
const RULES: { pattern: RegExp; name: string; emoji: string }[] = [
  {
    pattern: /(ifood|rappi|restaurante|lanche|calzone|pizza|mercado|supermercado|padaria|açougue|acougue|pinheiro|burguer king|bk|mcdonald|sushi|almoço|almoco|janta|café|cafe|bar|churrasco)/i,
    name: "Alimentação",
    emoji: "🍔",
  },
  {
    pattern: /(ração|racao|pet|veterin|petshop|banho e tosa|gato|cachorro|canil|agropecuaria)/i,
    name: "Pet",
    emoji: "🐾",
  },
  {
    pattern: /(academia|gym|personal|crossfit|pilates|smartfit|bluefit|suplemento|creatina|whey)/i,
    name: "Academia",
    emoji: "🏋️",
  },
  {
    pattern: /(netflix|spotify|debrid|real debrid|plano|assinatura|youtube|prime|disney|hbo|globoplay|max|icloud|apple|chatgpt|openai|curso|servidor)/i,
    name: "Assinaturas",
    emoji: "📺",
  },
  {
    pattern: /(farmácia|farmacia|remédio|remedio|drogaria|pague menos|são joão|sao joao|consult|exame|dentista|médico|medico|fralda|fraldas|hospital|unimed|hapvida|ótica|otica)/i,
    name: "Saúde",
    emoji: "💊",
  },
  {
    pattern: /(uber|99|taxi|posto|combust|gasolina|etanol|estacionamento|estacion|pedágio|pedagio|ônibus|onibus|honda|moto|carro|mecânica|mecanica|oficina|ipva|pneu)/i,
    name: "Transporte",
    emoji: "🚗",
  },
  {
    pattern: /(shopee|mercado livre|amazon|renner|riachuelo|zara|roupa|tênis|tenis|sandália|sandalia|placa de vídeo|placa de video|gpu|kabum|pichau|terabyte|magalu|magazine|eletro|informática|acessório|acessorio|mauro acessórios|mauro acessorios)/i,
    name: "Compras",
    emoji: "🛍️",
  },
  {
    pattern: /(bola|futebol|cinema|ingresso|show|lourem|jogo|games|steam|playstation|xbox|praia|viagem|hotel|airbnb|festa)/i,
    name: "Lazer",
    emoji: "🎮",
  },
  {
    pattern: /(luz|energia|enel|água|agua|cagece|internet|aluguel|condomínio|condominio|gás|gas|celular|tim|vivo|claro)/i,
    name: "Moradia",
    emoji: "🏠",
  },
  {
    pattern: /(presente|aniversário|aniversario|natal|casamento|flores|lembrancinha)/i,
    name: "Presentes",
    emoji: "🎁",
  },
  {
    pattern: /(salário|salario|pensão|pensao|freela|recebi|rendimento|dividendo|transferência recebida)/i,
    name: "Renda",
    emoji: "💵",
  },
];

export function suggestCategory(description: string): { name: string; emoji: string } {
  const found = RULES.find((rule) => rule.pattern.test(description));
  return found ? { name: found.name, emoji: found.emoji } : { name: "Outros", emoji: "📦" };
}

export function suggestOwnership(description: string): "MINE" | "THIRD" | "SPLIT" {
  if (/(mãe|mae|junior|raquel|michely|pai|irmão|irmao|amigo|primo)/i.test(description)) return "THIRD";
  if (/(dividir|split|metade|meio a meio)/i.test(description)) return "SPLIT";
  return "MINE";
}

let cachedCategories: { id: string; name: string }[] | null = null;
let lastCategoryFetch = 0;

/** Limpa o cache em memória de categorias (chamado após criar/semear categorias). */
export function clearCategoryCache(): void {
  cachedCategories = null;
  lastCategoryFetch = 0;
}

/** Resolve o ID da categoria no banco de dados automaticamente com base na descrição */
export async function resolveCategoryId(
  db: Pick<PrismaClient, "category">,
  description: string,
  kind?: string,
  explicitCategoryId?: string | null,
): Promise<string | null> {
  if (explicitCategoryId && explicitCategoryId !== "none") {
    return explicitCategoryId;
  }

  const now = Date.now();
  if (!cachedCategories || cachedCategories.length === 0 || now - lastCategoryFetch > 60000) {
    try {
      const rows = await db.category.findMany({
        select: { id: true, name: true },
      });
      if (rows.length > 0) {
        cachedCategories = rows;
        lastCategoryFetch = now;
      }
    } catch (error) {
      console.warn("[categorize] Falha ao carregar categorias:", error);
    }
  }

  if (!cachedCategories || cachedCategories.length === 0) return null;

  if (kind === "INCOME") {
    const incomeCat = cachedCategories.find((c) => c.name.toLowerCase().includes("renda"));
    if (incomeCat) return incomeCat.id;
  }

  const suggested = suggestCategory(description);
  const match = cachedCategories.find(
    (c) => c.name.toLowerCase() === suggested.name.toLowerCase(),
  );

  return match ? match.id : null;
}
