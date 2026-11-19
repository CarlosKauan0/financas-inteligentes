import { getDashboardData } from "@/lib/queries";
import { brl } from "@/lib/finance";
import { requireUserApi } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import { resolveWidgetTheme } from "@/lib/theme";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado" }, { status: 401 });

  const url = new URL(request.url);
  const [data, rawTheme] = await Promise.all([
    getDashboardData(url.searchParams.get("mes")),
    getSetting(user.id, "ui_theme_v1"),
  ]);

  let parsedTheme: unknown = null;
  if (rawTheme) {
    try {
      parsedTheme = JSON.parse(rawTheme);
    } catch {
      parsedTheme = null;
    }
  }
  const widgetTheme = resolveWidgetTheme(parsedTheme);

  return Response.json({
    month: data.month,
    monthName: data.monthName,
    activeMonth: data.activeMonth,
    widgetTheme,
    summary: {
      incomeBaseline: data.summary.incomeBaseline,
      faturaTotal: data.summary.faturaTotal,
      minhaParteTotal: data.summary.minhaParteTotal,
      minhaParteCartoes: data.summary.minhaParteCartoes,
      avulsosTotal: data.summary.avulsosTotal,
      aReceberTotal: data.summary.aReceberTotal,
      aReceberPago: data.summary.aReceberPago,
      aReceberPendente: data.summary.aReceberPendente,
      saldoLiquido: data.summary.saldoLiquido,
      saldoProjetado: data.summary.saldoProjetado,
      thirdRiskPercent: data.summary.thirdRiskPercent,
      formatted: {
        faturaTotal: brl(data.summary.faturaTotal),
        minhaParteTotal: brl(data.summary.minhaParteTotal),
        aReceberPendente: brl(data.summary.aReceberPendente),
        aReceberTotal: brl(data.summary.aReceberTotal),
        saldoLiquido: brl(data.summary.saldoLiquido),
        saldoProjetado: brl(data.summary.saldoProjetado),
      },
    },
    cards: data.summary.cards.map((card) => ({
      id: card.card.id,
      name: card.card.name,
      total: card.total,
      mine: card.mine,
      third: card.third,
      thirdPaid: card.thirdPaid,
    })),
    people: data.summary.people.map((person) => ({
      name: person.person.name,
      total: person.total,
      paid: person.paid,
      pending: person.pending,
      items: person.items.length,
    })),
    projection: data.projection,
    insights: data.insights,
  });
}
