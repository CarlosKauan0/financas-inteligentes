import { prisma } from "@/lib/prisma";
import { importPluggyTransactionById, pluggyConfigured, syncPluggyItem } from "@/lib/pluggy";
import { safeEqual } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  if (!safeEqual(request.headers.get("x-webhook-secret") || "", secret)) {
    return Response.json({ error: "Assinatura inválida." }, { status: 401 });
  }
  if (!pluggyConfigured()) {
    return Response.json({ error: "Pluggy não configurado." }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    event?: string;
    itemId?: string;
    transactionIds?: string[];
  };

  const itemId = body.itemId || process.env.PLUGGY_ITEM_ID;
  let created = 0;

  try {
    if (itemId) {
      const result = await syncPluggyItem(itemId);
      created = result.created;
    } else if (body.transactionIds?.length) {
      for (const transactionId of body.transactionIds.slice(0, 100)) {
        if (await importPluggyTransactionById(transactionId)) created += 1;
      }
    }

    await prisma.auditLog.create({
      data: {
        action: "PLUGGY_WEBHOOK",
        detail: `${body.event ?? "event"} · ${created} transação(ões) importada(s)`,
      },
    });

    return Response.json({ ok: true, received: body.event ?? "unknown", created });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha ao processar webhook." },
      { status: 500 },
    );
  }
}
