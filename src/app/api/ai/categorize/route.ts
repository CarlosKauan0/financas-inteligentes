import { suggestCategory, suggestOwnership } from "@/lib/categorize";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { description?: string };
  const description = (body.description ?? "").trim();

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
