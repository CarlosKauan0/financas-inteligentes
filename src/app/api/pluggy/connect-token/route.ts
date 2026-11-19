import { createConnectToken, pluggyConfigured } from "@/lib/pluggy";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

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

  try {
    const accessToken = await createConnectToken(user.id);
    return Response.json({ accessToken });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha ao criar connect token." },
      { status: 502 },
    );
  }
}
