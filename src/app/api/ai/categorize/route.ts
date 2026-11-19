import { suggestCategory, suggestOwnership } from "@/lib/categorize";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as { description?: string };
  const description = (body.description ?? "").trim().slice(0, 300);

  if (!description) {
    return Response.json({ error: "Informe a descrição da transação." }, { status: 400 });
  }

  const category = suggestCategory(description);
  return Response.json({
    description,
    category,
    ownership: suggestOwnership(description),
    source: "rules",
  });
}
