import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/admin/seed-categories
 * Cria as categorias padrão caso não existam (idempotente).
 * Protegido pela senha de admin via query ?secret=ADMIN_SECRET
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");
  const expected = process.env.APP_PASSWORD || process.env.PLUGGY_WEBHOOK_SECRET;
  if (!expected || secret !== expected) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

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

  const all = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ created: toCreate.length, total: all.length, categories: all });
}

