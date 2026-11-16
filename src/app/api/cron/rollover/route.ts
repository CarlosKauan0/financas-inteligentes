import { runRollover } from "@/lib/rollover";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET || process.env.PLUGGY_WEBHOOK_SECRET;
  if (!secret) return false;
  return (
    request.headers.get("authorization") === `Bearer ${secret}` ||
    request.headers.get("x-cron-secret") === secret
  );
}

/**
 * Virada automática de mês (Vercel Cron).
 * Configure em vercel.json: { "crons": [{ "path": "/api/cron/rollover", "schedule": "0 0 1 * *" }] }
 * e defina CRON_SECRET no projeto (a Vercel envia Authorization: Bearer <CRON_SECRET>).
 */
async function handle(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    const result = await runRollover();
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Falha na virada automática." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
