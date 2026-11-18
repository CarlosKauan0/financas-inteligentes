import { pluggyConfigured, syncPluggyItem } from "@/lib/pluggy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!pluggyConfigured()) {
    return Response.json(
      { error: "Pluggy não configurado. Defina PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { itemId?: string };
  const itemId = body.itemId || process.env.PLUGGY_ITEM_ID || "";

  if (!itemId) {
    return Response.json(
      { error: "Informe o(s) itemId(s) da conexão Pluggy (pode ser mais de um, separados por vírgula)." },
      { status: 400 },
    );
  }

  try {
    const result = await syncPluggyItem(itemId);
    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha na sincronização." },
      { status: 502 },
    );
  }
}
