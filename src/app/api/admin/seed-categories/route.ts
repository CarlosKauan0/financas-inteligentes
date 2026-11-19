import { NextResponse } from "next/server";
import { ensureDefaultCategories } from "@/lib/categories";
import { safeEqual } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/seed-categories
 * Cria as categorias padrão caso não existam (idempotente).
 * Protegido por ADMIN_SECRET (ou CRON_SECRET/SETUP_TOKEN) exclusivamente via header:
 *   x-admin-secret: <segredo>   ou   Authorization: Bearer <segredo>
 */
export async function POST(request: Request) {
  const expected = process.env.ADMIN_SECRET || process.env.CRON_SECRET || process.env.SETUP_TOKEN;
  if (!expected) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const headerSecret = request.headers.get("x-admin-secret") || "";
  const authHeader = request.headers.get("authorization") || "";
  const authorized = safeEqual(headerSecret, expected) || safeEqual(authHeader, `Bearer ${expected}`);

  if (!authorized) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const created = await ensureDefaultCategories();
  const all = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ created, total: all.length, categories: all });
}
