import { pluggyConfigured, syncAllPluggyUsers } from "@/lib/pluggy";
import { safeEqual } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  }
  const auth = request.headers.get("authorization") || "";
  if (!safeEqual(auth, `Bearer ${secret}`)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  if (!pluggyConfigured()) {
    return Response.json({ ok: true, skipped: true, reason: "Pluggy não configurado." });
  }

  const summary = await syncAllPluggyUsers();
  return Response.json({ ok: true, ...summary });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}

