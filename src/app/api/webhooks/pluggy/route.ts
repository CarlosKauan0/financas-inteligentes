import { prisma } from "@/lib/prisma";
import { findPluggyOwner, pluggyConfigured, syncPluggyItem } from "@/lib/pluggy";
import { safeEqual } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SYNC_EVENTS = new Set([
  "transactions/created",
  "transactions/updated",
  "item/updated",
  "item/created",
]);

/**
 * Webhook do Pluggy.
 * Configure a URL no dashboard do Pluggy e o mesmo segredo em PLUGGY_WEBHOOK_SECRET.
 * Header esperado: x-webhook-secret: <segredo>
 */
export async function POST(request: Request) {
  const secret = process.env.PLUGGY_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ error: "Webhook não configurado." }, { status: 503 });
  }
  const headerSecret = request.headers.get("x-webhook-secret") || "";
  const querySecret = new URL(request.url).searchParams.get("secret") || "";
  if (!safeEqual(headerSecret, secret) && !safeEqual(querySecret, secret)) {
    return Response.json({ error: "Assinatura inválida." }, { status: 401 });
  }
  if (!pluggyConfigured()) {
    return Response.json({ error: "Pluggy não configurado." }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    event?: string;
    itemId?: string;
  };

  const event = (body.event || "").trim();
  if (event && !SYNC_EVENTS.has(event)) {
    return Response.json({ ok: true, ignored: true, reason: `Evento ${event} ignorado.` }, { status: 202 });
  }

  const itemId = (body.itemId || "").trim();
  if (!itemId) {
    return Response.json({ ok: true, ignored: true, reason: "Sem itemId no payload." }, { status: 202 });
  }

  const ownerId = await findPluggyOwner(itemId);
  if (!ownerId) {
    // Não revela se o item existe; apenas ignora eventos de conexões não vinculadas.
    return Response.json({ ok: true, ignored: true, reason: "Conexão não vinculada." }, { status: 202 });
  }

  try {
    // Sincroniza via GET /v2/transactions para o itemId do payload (idempotente e multiusuário).
    const result = await syncPluggyItem(ownerId, itemId);

    await prisma.auditLog.create({
      data: {
        userId: ownerId,
        action: "PLUGGY_WEBHOOK",
        detail: `${event || "event"} · ${result.created} transação(ões) importada(s)`,
      },
    });

    return Response.json({ ok: true, received: event || "unknown", created: result.created });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha ao processar webhook." },
      { status: 500 },
    );
  }
}
