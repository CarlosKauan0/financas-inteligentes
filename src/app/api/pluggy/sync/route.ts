import { pluggyConfigured, registerPluggyConnection, syncPluggyItem } from "@/lib/pluggy";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403 });

  if (!pluggyConfigured()) {
    return Response.json(
      { error: "Pluggy não configurado. Defina PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    itemId?: string;
    connectorName?: string;
  };

  const itemIds = (body.itemId || "")
    .split(/[,;\n]+/)
    .map((id) => id.trim())
    .filter(Boolean);

  try {
    // Registra as conexões retornadas pelo widget antes de sincronizar.
    for (const itemId of itemIds) {
      await registerPluggyConnection(user.id, itemId, body.connectorName ?? null);
    }

    const result = await syncPluggyItem(user.id, itemIds.length > 0 ? itemIds.join(",") : undefined);
    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha na sincronização." },
      { status: 502 },
    );
  }
}
