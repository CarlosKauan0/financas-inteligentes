import { createConnectToken, pluggyConfigured } from "@/lib/pluggy";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST() {
  if (!pluggyConfigured()) {
    return Response.json(
      { error: "Pluggy não configurado. Defina PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET." },
      { status: 400 },
    );
  }

  try {
    const accessToken = await createConnectToken();
    return Response.json({ accessToken });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha ao criar connect token." },
      { status: 502 },
    );
  }
}
