import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { Badge, EmptyState, Legend, MiniBarChart, Progress } from "@/components/ui";
import {
  IconAdvisor,
  IconAlert,
  IconArrowUpRight,
  IconCards,
  IconCheck,
  IconChevronDown,
  IconInbox,
  IconPlus,
  IconReceive,
  IconUsers,
} from "@/components/Icons";
import { brl, installmentLabel, pct, type CardSummary } from "@/lib/finance";
import { addMonths, monthLabel } from "@/lib/months";
import { getDashboardData, parseRolloverParam } from "@/lib/queries";

export const dynamic = "force-dynamic";

function monthQuery(path: string, month: string) {
  return `${path}?mes=${month}`;
}

function VisualCreditCard({ card, month }: { card: CardSummary; month: string }) {
  const minePct = pct(card.mine, card.total);
  const thirdPct = Math.max(0, 100 - minePct);

  return (
    <article className="panel flex flex-col overflow-hidden">
      {/* Tactile Card Face Header */}
      <div
        className="relative overflow-hidden border-b border-[rgb(var(--c-border)/0.08)] p-5"
        style={{
          backgroundImage:
            "linear-gradient(135deg, rgb(var(--c-accent) / 0.09) 0%, transparent 58%)",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-[rgb(var(--c-border)/0.16)] bg-[rgb(var(--c-bg)/0.55)] font-mono text-xs font-semibold text-[rgb(var(--c-ink))]"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {card.card.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold tracking-tight text-[rgb(var(--c-ink))]">
                {card.card.name}
              </h3>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[rgb(var(--c-ink-subtle))]">
                Venc. {card.card.dueDay ?? "—"} · {card.count} itens · Limite{" "}
                {brl(card.card.limitAmount ?? 0)}
              </p>
            </div>
          </div>

          <Link
            href={`/cartoes?mes=${month}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-[rgb(var(--c-border)/0.1)] text-[rgb(var(--c-ink-muted))] transition hover:border-[rgb(var(--c-accent)/0.4)] hover:text-[rgb(var(--c-accent))]"
            style={{ borderRadius: "var(--radius-sm)" }}
            aria-label={`Abrir ${card.card.name}`}
          >
            <IconArrowUpRight size={14} />
          </Link>
        </div>

        {/* Dual Figure Row */}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="stat-label text-[rgb(var(--c-accent))]">Sua parte</p>
            <p className="tnum mt-1 font-mono text-2xl font-semibold tracking-tight text-[rgb(var(--c-accent))]">
              {brl(card.mine)}
            </p>
          </div>
          <div className="flex items-end gap-5 text-right">
            <div>
              <p className="stat-label">Terceiros</p>
              <p className="tnum mt-1 font-mono text-sm font-medium text-[rgb(var(--c-ink-muted))]">
                {brl(card.third)}
              </p>
            </div>
            <div>
              <p className="stat-label">Fatura cheia</p>
              <p className="tnum mt-1 font-mono text-sm font-semibold text-[rgb(var(--c-ink))]">
                {brl(card.total)}
              </p>
            </div>
          </div>
        </div>

        {/* Segmented Proportion Strip */}
        <div className="mt-3.5 flex h-1.5 w-full overflow-hidden rounded-full bg-[rgb(var(--c-border)/0.09)]">
          <div
            className="h-full bg-[rgb(var(--c-accent))] transition-all duration-500"
            style={{ width: `${minePct}%` }}
          />
          <div
            className="h-full bg-[rgb(var(--c-border)/0.28)] transition-all duration-500"
            style={{ width: `${thirdPct}%` }}
          />
        </div>
      </div>

      {/* Expense Ledger */}
      <div className="flex-1 divide-y divide-[rgb(var(--c-border)/0.06)] px-3 py-1.5">
        {card.myItems.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[rgb(var(--c-ink-subtle))]">
            Nenhum gasto seu neste cartão neste mês.
          </p>
        ) : (
          card.myItems.map((item) => (
            <Link
              key={item.id}
              href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(`/?mes=${month}`)}`}
              className="group flex items-center justify-between gap-3 px-2 py-2.5 transition hover:bg-[rgb(var(--c-border)/0.04)]"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[12.5px] text-[rgb(var(--c-ink)/0.88)] group-hover:text-[rgb(var(--c-ink))]">
                  {installmentLabel(item.transaction.description, item.number, item.total)}
                </span>
                {item.transaction.ownership === "SPLIT" && (
                  <Badge tone="lilac" className="shrink-0">
                    split
                  </Badge>
                )}
              </span>
              <span className="tnum shrink-0 font-mono text-[12px] font-medium text-[rgb(var(--c-ink))]">
                {brl(item.mineAmount)}
              </span>
            </Link>
          ))
        )}
      </div>

      {/* Third-Party Drawer */}
      {card.thirdItems.length > 0 && (
        <details className="details-box border-t border-[rgb(var(--c-border)/0.07)] bg-[rgb(var(--c-surface-inset)/0.4)]">
          <summary className="flex items-center justify-between px-4 py-2.5 text-[11px] font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]">
            <span className="flex items-center gap-2">
              <IconUsers size={13} className="text-[rgb(var(--c-ink-subtle))]" />
              <span>
                Terceiros ({card.thirdItems.length}) ·{" "}
                <span className="font-mono text-[rgb(var(--c-ink))]">{brl(card.third)}</span>
              </span>
            </span>
            <IconChevronDown size={14} className="chevron transition-transform" />
          </summary>
          <div className="divide-y divide-[rgb(var(--c-border)/0.05)] px-3 pb-2.5">
            {card.thirdItems.map((item) => (
              <Link
                key={item.id}
                href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(`/?mes=${month}`)}`}
                className="flex items-center justify-between gap-2 px-2 py-2 text-xs transition hover:bg-[rgb(var(--c-border)/0.04)]"
              >
                <span className="min-w-0 truncate text-[rgb(var(--c-ink-muted))]">
                  <strong className="font-medium text-[rgb(var(--c-ink))]">
                    {item.transaction.person?.name ?? "Terceiro"}
                  </strong>{" "}
                  · {installmentLabel(item.transaction.description, item.number, item.total)}
                </span>
                <span
                  className={`tnum shrink-0 font-mono text-[11.5px] ${
                    item.paid
                      ? "text-[rgb(var(--c-ink-subtle))] line-through"
                      : "text-[rgb(var(--c-ink))]"
                  }`}
                >
                  {brl(item.thirdAmount)}
                </span>
              </Link>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; virada?: string; ok?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData(params.mes);
  const { summary, profile } = data;
  const rollover = parseRolloverParam(params.virada);
  const riskInsight = data.insights.find((i) => i.severity === "danger" || i.severity === "warning");
  const pendingPct = pct(summary.aReceberPago, summary.aReceberTotal);
  const positivePocket = summary.saldoProjetado >= 0;
  const deferredTotal = data.deferred.reduce((acc, item) => acc + item.amount, 0);
  const mineShareOfFatura = pct(summary.minhaParteCartoes, summary.faturaTotal);

  return (
    <AppShell>
      <div className="animate-fade-up space-y-8">
        {/* Notifications */}
        {rollover && (
          <div
            className="flex items-center gap-2.5 border border-[rgb(var(--c-accent)/0.3)] bg-[rgb(var(--c-accent)/0.1)] px-4 py-3 text-xs text-[rgb(var(--c-accent))]"
            style={{ borderRadius: "var(--radius-md)" }}
          >
            <IconCheck size={15} />
            <span>
              Virada concluída: {rollover.archived} parcela(s) arquivada(s) e{" "}
              {rollover.recurringCreated} recorrência(s) criada(s). Novo mês ativo:{" "}
              <strong>{data.monthName}</strong>.
            </span>
          </div>
        )}
        {params.ok && (
          <div
            className="flex items-center gap-2 border border-[rgb(var(--c-accent)/0.25)] bg-[rgb(var(--c-accent)/0.08)] px-4 py-2.5 text-xs text-[rgb(var(--c-accent))]"
            style={{ borderRadius: "var(--radius-md)" }}
          >
            <IconCheck size={14} />
            <span>Alteração salva.</span>
          </div>
        )}
        {params.erro && (
          <div
            className="flex items-center gap-2 border border-[rgb(var(--c-coral)/0.3)] bg-[rgb(var(--c-coral)/0.1)] px-4 py-2.5 text-xs text-[rgb(var(--c-coral))]"
            style={{ borderRadius: "var(--radius-md)" }}
          >
            <IconAlert size={14} />
            <span>{params.erro.replaceAll("-", " ")}</span>
          </div>
        )}

        {/* ============================================================
            STAGE 01 · OPEN EDITORIAL HERO CANVAS (not trapped in a box)
           ============================================================ */}
        <section className="pt-1 sm:pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[rgb(var(--c-accent))]" />
              <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[rgb(var(--c-ink-muted))]">
                {summary.monthName} · {profile.name}
              </span>
            </div>
            <MonthNav month={data.month} activeMonth={data.activeMonth} />
          </div>

          <div className="mt-6 grid items-end gap-8 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <p className="editorial-display text-lg text-[rgb(var(--c-ink-muted))] sm:text-xl">
                Saldo real do seu bolso
              </p>
              <p
                className={`tnum mt-2 font-mono text-[42px] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[62px] ${
                  positivePocket ? "text-[rgb(var(--c-ink))]" : "text-[rgb(var(--c-coral))]"
                }`}
              >
                {brl(summary.saldoProjetado)}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link href={monthQuery("/consultor", data.month)} className="btn-primary">
                  <IconAdvisor size={15} />
                  <span>Posso gastar?</span>
                </Link>
                <Link href={monthQuery("/receber", data.month)} className="btn-ghost">
                  <IconReceive size={15} />
                  <span>Cobrar ({brl(summary.aReceberPendente)})</span>
                </Link>
                {data.pendingTriage > 0 && (
                  <Link
                    href="/inbox"
                    className="btn-ghost border-[rgb(var(--c-sun)/0.4)] bg-[rgb(var(--c-sun)/0.1)] text-[rgb(var(--c-sun))]"
                  >
                    <IconInbox size={15} />
                    <span>Triar {data.pendingTriage}</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Open Typographic Ledger Rail */}
            <div className="grid grid-cols-3 gap-4 border-t border-[rgb(var(--c-border)/0.1)] pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <div>
                <p className="stat-label">Renda</p>
                <p className="tnum mt-1.5 font-mono text-base font-semibold text-[rgb(var(--c-ink))] sm:text-lg">
                  {brl(summary.incomeBaseline)}
                </p>
              </div>
              <div>
                <p className="stat-label">Sua parte</p>
                <p className="tnum mt-1.5 font-mono text-base font-semibold text-[rgb(var(--c-sun))] sm:text-lg">
                  {brl(summary.minhaParteTotal)}
                </p>
              </div>
              <div>
                <p className="stat-label">Faturas</p>
                <p className="tnum mt-1.5 font-mono text-base font-semibold text-[rgb(var(--c-coral))] sm:text-lg">
                  {brl(summary.faturaTotal)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            STAGE 02 · 12-COLUMN ASYMMETRIC BENTO TRIO
           ============================================================ */}
        <section className="grid gap-4 lg:grid-cols-12">
          {/* Tile A (5 cols): Bank Flow & Invoice Split */}
          <div className="panel panel-pad flex flex-col justify-between lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="stat-label text-[rgb(var(--c-sun))]">Fluxo imediato no banco</p>
                <p
                  className={`tnum mt-1.5 font-mono text-3xl font-semibold tracking-tight ${
                    summary.saldoLiquido >= 0
                      ? "text-[rgb(var(--c-accent))]"
                      : "text-[rgb(var(--c-coral))]"
                  }`}
                >
                  {brl(summary.saldoLiquido)}
                </p>
              </div>
              <span className="chip font-mono text-[10px]">
                {summary.thirdRiskPercent.toFixed(0)}% terceiros
              </span>
            </div>

            <div className="mt-6 space-y-2.5 border-t border-[rgb(var(--c-border)/0.08)] pt-4">
              <div className="flex items-center justify-between font-mono text-[10.5px]">
                <span className="text-[rgb(var(--c-ink-muted))]">Composição das faturas</span>
                <span className="text-[rgb(var(--c-ink))]">
                  {mineShareOfFatura.toFixed(0)}% seu
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[rgb(var(--c-border)/0.1)]">
                <div
                  className="h-full bg-[rgb(var(--c-accent))]"
                  style={{ width: `${mineShareOfFatura}%` }}
                />
                <div
                  className="h-full bg-[rgb(var(--c-coral)/0.75)]"
                  style={{ width: `${Math.max(0, 100 - mineShareOfFatura)}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <Legend color="rgb(var(--c-accent))">
                  Sua parte ({brl(summary.minhaParteCartoes)})
                </Legend>
                <Legend color="rgb(var(--c-coral))">
                  Terceiros ({brl(summary.terceirosCartoes)})
                </Legend>
              </div>
            </div>
          </div>

          {/* Tile B (4 cols): Receivables Snapshot */}
          <div className="panel panel-pad flex flex-col justify-between lg:col-span-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="stat-label">Valores a receber</p>
                <Link
                  href={monthQuery("/receber", data.month)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[rgb(var(--c-accent))] hover:opacity-80"
                >
                  Abrir <IconArrowUpRight size={12} />
                </Link>
              </div>

              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="tnum font-mono text-2xl font-semibold text-[rgb(var(--c-ink))]">
                  {brl(summary.aReceberTotal)}
                </p>
                <span className="font-mono text-[11px] text-[rgb(var(--c-accent))]">
                  {pendingPct.toFixed(0)}% pago
                </span>
              </div>
              <Progress
                value={summary.aReceberPago}
                total={summary.aReceberTotal}
                tone="mint"
                className="mt-2.5"
              />
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[rgb(var(--c-border)/0.07)] pt-3">
              {summary.people.length === 0 ? (
                <p className="text-xs text-[rgb(var(--c-ink-subtle))]">
                  Nenhum valor a receber neste mês.
                </p>
              ) : (
                summary.people.slice(0, 3).map((person) => (
                  <Link
                    key={person.person.id}
                    href={monthQuery("/receber", data.month)}
                    className="flex items-center justify-between gap-2 py-1 text-xs transition hover:opacity-80"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: person.person.color }}
                      />
                      <span className="truncate font-medium text-[rgb(var(--c-ink))]">
                        {person.person.name}
                      </span>
                    </span>
                    <span
                      className={`tnum font-mono text-[11.5px] font-medium ${
                        person.pending > 0
                          ? "text-[rgb(var(--c-sun))]"
                          : "text-[rgb(var(--c-accent))]"
                      }`}
                    >
                      {person.pending > 0 ? brl(person.pending) : "quitado"}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Tile C (3 cols): Pulse Stack */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-1">
            <Link
              href={monthQuery("/despesas", data.month)}
              className="panel panel-hover flex flex-col justify-between p-4"
            >
              <span className="stat-label">Avulsos do mês</span>
              <span className="tnum mt-1.5 font-mono text-xl font-semibold text-[rgb(var(--c-ink))]">
                {brl(summary.avulsosTotal)}
              </span>
              <span className="mt-1 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                {summary.avulsos.length} registro(s)
              </span>
            </Link>

            <Link
              href={riskInsight ? "/consultor" : monthQuery("/despesas", data.month)}
              className={`panel panel-hover flex flex-col justify-between p-4 ${
                riskInsight?.severity === "danger"
                  ? "border-[rgb(var(--c-coral)/0.35)]"
                  : ""
              }`}
            >
              {riskInsight ? (
                <>
                  <span
                    className={`stat-label flex items-center gap-1.5 ${
                      riskInsight.severity === "danger"
                        ? "text-[rgb(var(--c-coral))]"
                        : "text-[rgb(var(--c-sun))]"
                    }`}
                  >
                    <IconAlert size={12} /> Alerta ativo
                  </span>
                  <span className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-[rgb(var(--c-ink))]">
                    {riskInsight.title}
                  </span>
                  <span className="mt-1 font-mono text-[10px] text-[rgb(var(--c-accent))]">
                    Ver no consultor →
                  </span>
                </>
              ) : (
                <>
                  <span className="stat-label">Próximo ciclo</span>
                  <span className="tnum mt-1.5 font-mono text-xl font-semibold text-[rgb(var(--c-sun))]">
                    {brl(deferredTotal)}
                  </span>
                  <span className="mt-1 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                    {monthLabel(addMonths(data.month, 1))}
                  </span>
                </>
              )}
            </Link>
          </div>
        </section>

        {/* ============================================================
            STAGE 03 · 12-COLUMN CARDS DECK + EVOLUTION STUDIO
           ============================================================ */}
        <section className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left (7 cols): Credit Card Statements */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-end justify-between gap-3">
              <h2 className="editorial-heading text-xl text-[rgb(var(--c-ink))] sm:text-2xl">
                Cartões de crédito
              </h2>
              <Link
                href={monthQuery("/cartoes", data.month)}
                className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[rgb(var(--c-accent))] hover:opacity-80"
              >
                Ver faturas <IconArrowUpRight size={12} />
              </Link>
            </div>

            {summary.cards.length === 0 ? (
              <EmptyState
                icon={<IconCards size={20} />}
                title="Nenhuma fatura neste mês"
                description="Adicione lançamentos no cartão ou sincronize via Open Finance."
                action={
                  <Link href={monthQuery("/despesas", data.month)} className="btn-primary btn-xs">
                    <IconPlus size={13} /> Novo lançamento
                  </Link>
                }
              />
            ) : (
              <div className="space-y-4">
                {summary.cards.map((card) => (
                  <VisualCreditCard key={card.card.id} card={card} month={data.month} />
                ))}
              </div>
            )}
          </div>

          {/* Right (5 cols): Evolution + Avulsos/Deferred */}
          <div className="space-y-5 lg:col-span-5">
            {/* Evolution Chart */}
            <div className="space-y-3">
              <div className="flex items-end justify-between gap-2">
                <h2 className="editorial-heading text-xl text-[rgb(var(--c-ink))] sm:text-2xl">
                  Evolução
                </h2>
                <Link
                  href={monthQuery("/graficos", data.month)}
                  className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[rgb(var(--c-accent))] hover:opacity-80"
                >
                  Gráficos <IconArrowUpRight size={12} />
                </Link>
              </div>
              <div className="panel panel-pad">
                <MiniBarChart
                  data={data.history.map((point) => ({
                    label: point.label.split(" ")[0].slice(0, 3),
                    value: point.minhaParte,
                    secondary: point.faturaTotal,
                    highlight: point.month === data.month,
                  }))}
                  height={144}
                />
                <div className="mt-4 flex items-center justify-between border-t border-[rgb(var(--c-border)/0.07)] pt-3">
                  <Legend color="rgb(var(--c-accent))">Sua parte</Legend>
                  <Legend color="rgb(var(--c-border) / 0.25)">Fatura total</Legend>
                </div>
              </div>
            </div>

            {/* Avulsos Compact Ledger */}
            {summary.avulsos.length > 0 && (
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-[rgb(var(--c-border)/0.07)] px-4 py-3">
                  <span className="stat-label">Despesas avulsas</span>
                  <Link
                    href={monthQuery("/despesas", data.month)}
                    className="font-mono text-[10px] uppercase tracking-[0.08em] text-[rgb(var(--c-accent))]"
                  >
                    Gerenciar
                  </Link>
                </div>
                <div className="divide-y divide-[rgb(var(--c-border)/0.06)]">
                  {summary.avulsos.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <span className="truncate text-[rgb(var(--c-ink)/0.88)]">
                        {installmentLabel(item.transaction.description, item.number, item.total)}
                        {item.transaction.person ? ` · ${item.transaction.person.name}` : ""}
                      </span>
                      <span className="tnum shrink-0 font-mono font-medium text-[rgb(var(--c-ink))]">
                        {brl(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Deferred Compact Ledger */}
            {data.deferred.length > 0 && (
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-[rgb(var(--c-border)/0.07)] px-4 py-3">
                  <span className="stat-label">Retido p/ {monthLabel(addMonths(data.month, 1))}</span>
                  <span className="tnum font-mono text-xs font-semibold text-[rgb(var(--c-sun))]">
                    {brl(deferredTotal)}
                  </span>
                </div>
                <div className="divide-y divide-[rgb(var(--c-border)/0.06)]">
                  {data.deferred.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <span className="truncate text-[rgb(var(--c-ink)/0.88)]">
                        {item.description}
                      </span>
                      <span className="tnum shrink-0 font-mono text-[rgb(var(--c-sun))]">
                        {brl(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
