/** Auto-tag local (sem IA): usado como fallback e para pré-preencher a triagem. */
const RULES: { pattern: RegExp; name: string; emoji: string }[] = [
  { pattern: /(ifood|rappi|restaurante|lanche|calzone|pizza|mercado|padaria|açougue|acougue)/i, name: "Alimentação", emoji: "🍔" },
  { pattern: /(ração|racao|pet|veterin|petshop|banho e tosa)/i, name: "Pet", emoji: "🐾" },
  { pattern: /(academia|gym|personal|crossfit|pilates)/i, name: "Academia", emoji: "🏋️" },
  { pattern: /(netflix|spotify|debrid|assinatura|youtube|prime|disney|hbo|globoplay)/i, name: "Assinaturas", emoji: "📺" },
  { pattern: /(farmácia|farmacia|remédio|remedio|drogaria|consult|exame|dentista)/i, name: "Saúde", emoji: "💊" },
  { pattern: /(uber|99|taxi|pix no crédito|posto|combust|estacion|pedágio|pedagio|ônibus|onibus)/i, name: "Transporte", emoji: "🚗" },
  { pattern: /(shopee|mercado livre|amazon|renner|riachuelo|zara|roupa|tênis|tenis|sandália|sandalia|presente)/i, name: "Compras", emoji: "🛍️" },
  { pattern: /(luz|energia|água|agua|internet|aluguel|condomínio|condominio|celular|tim|vivo|claro)/i, name: "Moradia", emoji: "🏠" },
  { pattern: /(salário|salario|pensão|pensao|freela|recebi|transferência recebida)/i, name: "Renda", emoji: "💵" },
];

export function suggestCategory(description: string): { name: string; emoji: string } {
  const found = RULES.find((rule) => rule.pattern.test(description));
  return found ? { name: found.name, emoji: found.emoji } : { name: "Outros", emoji: "📦" };
}

export function suggestOwnership(description: string): "MINE" | "THIRD" | "SPLIT" {
  if (/(mãe|mae|junior|raquel|michely|pai|irmão|irmao|amigo|primo)/i.test(description)) return "THIRD";
  if (/(dividir|split|metade)/i.test(description)) return "SPLIT";
  return "MINE";
}
