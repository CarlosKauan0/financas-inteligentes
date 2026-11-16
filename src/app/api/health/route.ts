import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const count = await prisma.setting.count();
    return Response.json({
      status: "ok",
      service: "financas-inteligentes",
      database: "connected",
      settings: count,
      time: new Date().toISOString(),
    });
  } catch {
    return Response.json({ status: "degraded", database: "unreachable" }, { status: 503 });
  }
}
