import { runRolloverForAllUsers } from "@/lib/rollover";
import { safeEqual } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") || "";
  const cronHeader = request.headers.get("x-cron-secret") || "";
  return safeEqual(authHeader, `Bearer ${secret}`) || safeEqual(cronHeader, secret);
}

/**
 * Virada automática de mês para TODOS os usuários (Vercel Cron).
 * Configure em vercel.json e defina CRON_SECRET no projeto.
 */
async function handle(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    const results = await runRolloverForAllUsers();
    return Response.json({
      ok: true,
      users: results.length,
      succeeded: results.filter((item) => item.ok).length,
      failed: results.filter((item) => !item.ok).length,
      results,
    });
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
