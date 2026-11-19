import { prisma } from "./prisma";
import { clearCategoryCache } from "./categorize";

/** Catálogo padrão compartilhado (idempotente). */
export const DEFAULT_CATEGORIES = [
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

export async function ensureDefaultCategories(): Promise<number> {
  const existing = await prisma.category.findMany({ select: { name: true } });
  const existingNames = new Set(existing.map((category) => category.name));
  const toCreate = DEFAULT_CATEGORIES.filter((category) => !existingNames.has(category.name));
  if (toCreate.length > 0) {
    await prisma.category.createMany({ data: toCreate });
    clearCategoryCache();
  }
  return toCreate.length;
}
