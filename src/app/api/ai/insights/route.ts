import {
  aiConfigured,
  askAI,
  buildInsightsPrompt,
  fallbackInsightsText,
} from "@/lib/ai";
import { getDashboardData } from "@/lib/queries";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as { month?: string };
  const data = await getDashboardData(body.month);

  if (aiConfigured()) {
    const prompt = buildInsightsPrompt(
      data.summary,
      data.projection,
      data.insights,
      data.profile.safetyMargin,
    );
    const result = await askAI(prompt);
    if (result) {
      return Response.json({
        source: "ai",
        provider: result.provider,
        text: result.text,
        month: data.month,
      });
    }
  }

  return Response.json({
    source: "fallback",
    text: fallbackInsightsText(data.summary, data.insights, data.profile.safetyMargin),
    month: data.month,
  });
}
