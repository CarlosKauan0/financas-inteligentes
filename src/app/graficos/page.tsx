import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { Badge, Legend, SectionTitle, Stat } from "@/components/ui";
import { brl } from "@/lib/finance";
import { monthLabelShort } from "@/lib/months";
import { getDashboardData } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Gráficos" };

function BarChart({
  data,
  tone = "mint",
}: {
  data: { label: string; value: number; secondary?: number; highlight?: boolean; title: string }[];
  tone?: "mint" | "lilac" | "coral";
}) {
  const max = Math.max(...data.map((item) => Math.max(Math.abs(item.value), Math.abs(item.secondary ?? 0))), 1);
  const colors: Record<string, string> = {
    mint: "bg-mint",
    lilac: "bg-lilac",
    coral: "bg-coral",
  };

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex h-44 min-w-[620px] items-end gap-1.5">
        {data.map((item) => (
          <div key={item.label} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[8px] font-semibold text-slate-500 opacity-0 transition group-hover:opacity-100">
              {brl(item.value)}
            </span>
            <div className="relative flex h-full w-full items-end justify-center gap-[2px]">
              {typeof item.secondary === "number" && (
                <div
                  className="w-full max-w-[14px] rounded-t bg-white/10"
                  style={{ height: `${Math.max(2, (Math.abs(item.secondary) / max) * 100)}%` }}
                  title={`Fatura: ${brl(item.secondary)}`}
                />
              )}
              <div
                className={`w-full max-w-[14px] rounded-t ${item.highlight ? "bg-sun" : colors[tone]} ${
                  item.highlight ? "" : "opacity-45 group-hover:opacity-80"
                }`}
                style={{ height: `${Math.max(2, (Math.abs(item.value) / max) * 100)}%` }}
                title={item.title}
              />
            </div>
            <span className={`whitespace-nowrap text-[7px] ${item.highlight ? "text-sun" : "text-slate-600"}`}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function GraficosPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData(params.mes);
  const { summary } = data;

  const future = data.projection.filter((point) => point.month > data.month);
  const combined = [
    ...data.history.map((point) => ({
      label: monthLabelShort(point.month),
      value: point.minhaParte,
      secondary: point.faturaTotal,
      highlight: point.month === data.month,
      title: `${point.label}: sua parte ${brl(point.minhaParte)}`,
    })),
    ...future.slice(0, 7).map((point) => ({
      label: monthLabelShort(point.month),
      value: point.minhaParte,
      secondary: point.faturaTotal,
      highlight: false,
      title: `${point.label}: sua parte ${brl(point.minhaParte)}`,
    })),
  ];

  const projectionChart = data.projection.map((point) => ({
    label: monthLabelShort(point.month),
    value: point.terceiros,
    secondary: point.faturaTotal,
    highlight: point.month === data.month,
    title: `${point.label}: terceiros ${brl(point.terceiros)}`,
  }));

  const freeChart = data.projection.map((point) => ({
    label: monthLabelShort(point.month),
    value: point.freeCash,
    highlight: point.month === data.month,
    title: `${point.label}: livre ${brl(point.freeCash)}`,
  }));

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgb(var(--c-border)/0.08)] pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[rgb(var(--c-accent))]">
              Análises & Tendência
            </p>
            <h1 className="editorial-display mt-1.5 text-3xl tracking-tight text-[rgb(var(--c-ink))] sm:text-[38px]">
              Evolução Financeira
            </h1>
            <p className="mt-1.5 text-xs text-[rgb(var(--c-ink-muted))]">
              Visão histórica e projeção de 12 meses mantendo a separação de terceiros.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <MonthNav month={data.month} basePath="/graficos" activeMonth={data.activeMonth} />
            <Link href={`/?mes=${data.month}`} className="btn btn-ghost btn-xs">
              Visão geral
            </Link>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat label="Fatura do mês" value={brl(summary.faturaTotal)} emoji="🧾" tone="coral" />
          <Stat label="Minha parte" value={brl(summary.minhaParteTotal)} emoji="⭐" tone="mint" />
          <Stat label="Terceiros" value={brl(summary.aReceberTotal)} emoji="💰" tone="sun" />
          <Stat label="Saldo projetado" value={brl(summary.saldoProjetado)} emoji="💵" tone={summary.saldoProjetado >= 0 ? "mint" : "coral"} />
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="📉"
            title="Sua parte x fatura total"
            subtitle="Histórico recente e próximos meses. A diferença é o que pertence a terceiros."
          />
          <BarChart data={combined} tone="mint" />
          <div className="mt-2 flex items-center gap-3">
            <Legend color="#34d399">Minha parte</Legend>
            <Legend color="#ffffff33">Fatura total</Legend>
            <Badge tone="sun">mês atual</Badge>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel panel-pad">
            <SectionTitle
              emoji="👥"
              title="Valores a receber de despesas"
              subtitle="Parte de terceiros na fatura, mês a mês."
            />
            <BarChart data={projectionChart} tone="lilac" />
          </section>

          <section className="panel panel-pad">
            <SectionTitle
              emoji="🌊"
              title="Fôlego do mês"
              subtitle="Renda + terceiros − faturas − avulsos."
            />
            <BarChart data={freeChart} tone="coral" />
          </section>
        </div>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🗓️"
            title="Tabela de projeção"
            subtitle="Todos os números que alimentam o simulador."
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[11px]">
              <thead>
                <tr className="text-left text-[9px] uppercase tracking-wide text-slate-500">
                  <th className="pb-2 font-semibold">Mês</th>
                  <th className="pb-2 text-right font-semibold">Fatura</th>
                  <th className="pb-2 text-right font-semibold">Minha parte</th>
                  <th className="pb-2 text-right font-semibold">Terceiros</th>
                  <th className="pb-2 text-right font-semibold">Livre</th>
                  <th className="pb-2 text-right font-semibold">Fim de parcelas</th>
                </tr>
              </thead>
              <tbody>
                {data.projection.map((point) => (
                  <tr key={point.month} className={`border-t border-white/5 ${point.month === data.month ? "bg-mint/[0.04]" : ""}`}>
                    <td className="py-2 text-slate-300">{point.label}</td>
                    <td className="tnum py-2 text-right text-slate-400">{brl(point.faturaTotal)}</td>
                    <td className="tnum py-2 text-right font-semibold text-slate-200">{brl(point.minhaParte)}</td>
                    <td className="tnum py-2 text-right text-lilac">{brl(point.terceiros)}</td>
                    <td className={`tnum py-2 text-right font-semibold ${point.freeCash >= 0 ? "text-mint" : "text-coral"}`}>
                      {brl(point.freeCash)}
                    </td>
                    <td className="py-2 text-right text-slate-400">
                      {point.endingCount > 0 ? `${point.endingCount} · +${brl(point.endingRelief)}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
