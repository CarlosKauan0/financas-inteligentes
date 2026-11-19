import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import Simulator from "@/components/Simulator";
import AiInsightsPanel from "@/components/AiInsightsPanel";
import { Badge, Progress, SectionTitle, Stat } from "@/components/ui";
import { brl, round2 } from "@/lib/finance";
import { getDashboardData } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Consultor & Simulador" };

const SEVERITY_STYLE: Record<string, string> = {
  danger: "border-coral/25 bg-coral/[0.07]",
  warning: "border-sun/25 bg-sun/[0.06]",
  success: "border-mint/20 bg-mint/[0.06]",
  info: "border-white/10 bg-white/[0.02]",
};

export default async function ConsultorPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData(params.mes);
  const { summary } = data;
  const hasKey = Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
  const free = summary.saldoProjetado;
  const reserve = round2((summary.incomeBaseline * data.profile.safetyMargin) / 100);

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgb(var(--c-border)/0.08)] pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[rgb(var(--c-lilac))]">
              Inteligência Financeira
            </p>
            <h1 className="editorial-display mt-1.5 text-3xl tracking-tight text-[rgb(var(--c-ink))] sm:text-[38px]">
              Consultor & Simulador
            </h1>
            <p className="mt-1.5 text-xs text-[rgb(var(--c-ink-muted))]">
              Posso gastar? Qual o melhor mês? Onde está comprometido seu fluxo?
            </p>
          </div>
          <MonthNav month={data.month} basePath="/consultor" activeMonth={data.activeMonth} />
        </header>

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat label="Renda do mês" value={brl(summary.incomeBaseline)} emoji="💵" />
          <Stat label="Sua parte a pagar" value={brl(summary.minhaParteTotal)} emoji="💸" tone="sun" />
          <Stat
            label="Livre projetado"
            value={brl(free)}
            emoji={free >= 0 ? "🟢" : "🔴"}
            tone={free >= 0 ? "mint" : "coral"}
            hint={`Reserva alvo: ${brl(reserve)}`}
          />
          <Stat
            label="Exposição a terceiros"
            value={`${summary.thirdRiskPercent.toFixed(0)}%`}
            emoji="👥"
            tone={summary.thirdRiskPercent >= 30 ? "coral" : summary.thirdRiskPercent >= 20 ? "sun" : "mint"}
            hint={`${brl(summary.terceirosCartoes)} nos cartões`}
          />
        </section>

        <Simulator
          month={data.month}
          projection={data.projection}
          safetyMargin={data.profile.safetyMargin}
          incomeBaseline={summary.incomeBaseline}
        />

        <section>
          <SectionTitle
            emoji="🚨"
            title="Insights e recomendações ativas"
            subtitle="Regras financeiras calculadas sobre os dados reais deste mês."
          />
          <div className="grid gap-2.5">
            {data.insights.map((insight) => (
              <article key={insight.id} className={`rounded-2xl border px-4 py-3 ${SEVERITY_STYLE[insight.severity]}`}>
                <div className="flex items-start gap-3">
                  <span className="text-lg">{insight.emoji}</span>
                  <div>
                    <h3 className="flex flex-wrap items-center gap-2 text-[12px] font-bold text-slate-100">
                      {insight.title}
                      <Badge
                        tone={
                          insight.severity === "danger"
                            ? "coral"
                            : insight.severity === "warning"
                              ? "sun"
                              : insight.severity === "success"
                                ? "mint"
                                : "default"
                        }
                      >
                        {insight.severity === "danger"
                          ? "risco"
                          : insight.severity === "warning"
                            ? "atenção"
                            : insight.severity === "success"
                              ? "ok"
                              : "info"}
                      </Badge>
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{insight.body}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <AiInsightsPanel month={data.month} hasKey={hasKey} />

        <section className="panel panel-pad overflow-hidden">
          <SectionTitle
            emoji="📅"
            title="Mapa de alívio de fatura"
            subtitle="Quando as parcelas atuais terminam e quanto liberam (inclui terceiros, pois ocupam limite)."
          />
          <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[440px] border-collapse text-[11px]">
              <thead>
                <tr className="text-left text-[9px] uppercase tracking-wide text-slate-500">
                  <th className="pb-2 font-semibold">Mês</th>
                  <th className="pb-2 text-right font-semibold">Fatura total</th>
                  <th className="pb-2 text-right font-semibold">Sua parte</th>
                  <th className="pb-2 text-right font-semibold">Parcelas terminando</th>
                  <th className="pb-2 text-right font-semibold">Alívio</th>
                </tr>
              </thead>
              <tbody>
                {data.projection.map((point) => (
                  <tr key={point.month} className="border-t border-white/5">
                    <td className="py-2 text-slate-300">
                      {point.label}
                      {point.month === data.month && <span className="ml-1 text-[9px] text-mint">atual</span>}
                    </td>
                    <td className="tnum py-2 text-right text-slate-400">{brl(point.faturaTotal)}</td>
                    <td className="tnum py-2 text-right font-semibold text-slate-200">{brl(point.minhaParte)}</td>
                    <td className="py-2 text-right">
                      {point.endingCount > 0 ? (
                        <Badge tone="mint">{point.endingCount}</Badge>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="tnum py-2 text-right font-semibold text-mint">
                      {point.endingRelief > 0 ? `+${brl(point.endingRelief)}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel panel-pad">
          <p className="flex items-center gap-2 text-[11px] font-semibold text-slate-300">
            🌱 Regra de bolso
          </p>
          <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-500">
            <li>• Mantenha a parte de terceiros abaixo de 20% da renda para não virar o “banco” deles.</li>
            <li>• A proximidade do fim de uma parcela é uma janela melhor de compra do que um mês com fatura baixa por acaso.</li>
            <li>• Margem de segurança atual: {data.profile.safetyMargin.toFixed(0)}%. Ajuste em Configurações.</li>
          </ul>
          <div className="mt-3">
            <Progress value={summary.minhaParteTotal} total={summary.incomeBaseline || 1} tone={summary.minhaParteTotal > summary.incomeBaseline ? "coral" : "mint"} />
            <p className="mt-1 text-[10px] text-slate-500">
              Sua parte consome {((summary.minhaParteTotal / (summary.incomeBaseline || 1)) * 100).toFixed(0)}% da renda deste mês.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
