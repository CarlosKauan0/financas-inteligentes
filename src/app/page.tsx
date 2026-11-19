import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { Badge, EmptyState, Legend, MiniBarChart, Progress, SectionTitle, Stat } from "@/components/ui";
import { brl, installmentLabel, pct, type CardSummary } from "@/lib/finance";
import { addMonths, monthLabel } from "@/lib/months";
import { getDashboardData, parseRolloverParam } from "@/lib/queries";
export const dynamic = "force-dynamic";

function monthQuery(path: string, month: string) {
  return `${path}?mes=${month}`;
}

function CardBlock({ card, month }: { card: CardSummary; month: string }) {
  return (
    <article className="panel overflow-hidden">
      <div className="panel-pad">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg">{card.card.emoji}</span>
              <h3 className="truncate text-sm font-bold text-slate-100">{card.card.name}</h3>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Vence dia {card.card.dueDay ?? "—"} · {card.count} lançamento{card.count === 1 ? "" : "s"}
            </p>
          </div>
          <div className="text-right">
            <p className="stat-label">Total fatura</p>
            <p className="tnum text-lg font-extrabold tracking-tight text-slate-50">{brl(card.total)}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-mint/20 bg-mint/[0.07] px-3 py-2">
            <p className="stat-label text-mint/80">Sua parte</p>
            <p className="tnum mt-0.5 text-base font-bold text-mint">{brl(card.mine)}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <p className="stat-label">Terceiros</p>
            <p className="tnum mt-0.5 text-base font-bold text-slate-200">{brl(card.third)}</p>
            <p className="text-[9px] text-slate-500">{brl(card.thirdPaid)} já pago</p>
          </div>
        </div>

        <div className="mt-3">
          <Progress value={card.mine} total={card.total} tone="mint" />
          <div className="mt-1.5 flex items-center justify-between">
            <Legend color="#34d399">Sua parte ({pct(card.mine, card.total).toFixed(0)}%)</Legend>
            <Legend color="#fb7185">Terceiros</Legend>
          </div>
        </div>

        <div className="mt-3 space-y-0.5">
          {card.myItems.length === 0 && (
            <p className="rounded-lg bg-white/[0.02] px-3 py-3 text-[11px] text-slate-500">
              Nenhum gasto seu neste cartão neste mês.
            </p>
          )}
          {card.myItems.map((item) => (
            <Link
              key={item.id}
              href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(`/?mes=${month}`)}`}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-white/5"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="text-xs">{item.transaction.category?.emoji ?? "•"}</span>
                <span className="truncate text-[12px] text-slate-300">
                  {installmentLabel(item.transaction.description, item.number, item.total)}
                </span>
                {item.transaction.ownership === "SPLIT" && (
                  <Badge tone="lilac" className="shrink-0">
                    split
                  </Badge>
                )}
              </span>
              <span className="tnum shrink-0 text-[12px] font-semibold text-slate-200">
                {brl(item.mineAmount)}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {card.thirdItems.length > 0 && (
        <details className="details-box border-t border-white/5 bg-white/[0.015]">
          <summary className="flex items-center justify-between px-4 py-2.5 text-[11px] font-semibold text-slate-400 sm:px-5">
            <span>
              👥 Ver gastos de terceiros ({card.thirdItems.length}) · {brl(card.third)}
            </span>
            <span className="chevron text-[10px] transition">▼</span>
          </summary>
          <div className="space-y-0.5 px-3 pb-3 sm:px-4">
            {card.thirdItems.map((item) => (
              <Link
                key={item.id}
                href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(`/?mes=${month}`)}`}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-white/5"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-xs">{item.transaction.person?.emoji ?? "👤"}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] text-slate-300">
                      {item.transaction.person?.name ?? "Terceiro"} ·{" "}
                      {installmentLabel(item.transaction.description, item.number, item.total)}
                    </span>
                    <span className="text-[9px] text-slate-500">
                      {item.paid ? "✅ pago" : "⏳ a receber"}
                      {item.transaction.kind === "PIX_CREDIT" ? " · Pix no crédito" : ""}
                    </span>
                  </span>
                </span>
                <span className={`tnum shrink-0 text-[12px] font-semibold ${item.paid ? "text-slate-500" : "text-slate-200"}`}>
                  {brl(item.thirdAmount)}
                </span>
              </Link>
            ))}
          </div>
        </details>
      )}

      <div className="flex items-center justify-between border-t border-white/5 px-4 py-2.5 text-[10px] text-slate-500 sm:px-5">
        <span>Limite: {brl(card.card.limitAmount ?? 0)}</span>
        <Link href={`/cartoes?mes=${month}`} className="font-semibold text-mint hover:underline">
          Abrir cartão →
        </Link>
      </div>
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
  const { summary, projection, profile } = data;
  const rollover = parseRolloverParam(params.virada);
  const riskInsight = data.insights.find((i) => i.severity === "danger" || i.severity === "warning");
  const pendingPct = pct(summary.aReceberPago, summary.aReceberTotal);

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.15em] text-mint/80">
              {summary.monthName}
            </p>
            <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-50 sm:text-2xl">
              Olá, {profile.name} 👋
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {data.pendingTriage > 0
                ? `${data.pendingTriage} gasto(s) aguardando triagem`
                : "Tudo triado. Bora olhar o mês."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <MonthNav month={data.month} activeMonth={data.activeMonth} />
            <Link
              href={monthQuery("/graficos", data.month)}
              className="btn btn-ghost btn-xs hidden sm:inline-flex"
            >
              📊 Gráficos
            </Link>
          </div>
        </header>

        {rollover && (
          <div className="rounded-2xl border border-mint/25 bg-mint/10 px-4 py-3 text-[12px] text-mint">
            ✅ Virada concluída: {rollover.archived} parcela(s) arquivada(s) e{" "}
            {rollover.recurringCreated} recorrência(s) criada(s). Novo mês ativo:{" "}
            <strong>{data.monthName}</strong>.
          </div>
        )}
        {params.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint">
            ✅ Ação concluída com sucesso.
          </div>
        )}
        {params.erro && (
          <div className="rounded-2xl border border-coral/25 bg-coral/10 px-4 py-2.5 text-[11px] text-coral">
            Não foi possível concluir: {params.erro.replaceAll("-", " ")}.
          </div>
        )}

        {/* SALDO DO MÊS */}
        <section className="panel relative overflow-hidden">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-mint/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-lilac/10 blur-3xl" />
          <div className="relative panel-pad">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="stat-label text-mint">💵 Saldo Real do Seu Bolso</p>
                  <span className="text-[10px] text-slate-500 font-normal">
                    (sua renda − seus gastos reais)
                  </span>
                </div>
                <p
                  className={`tnum mt-1 text-[32px] font-black leading-none tracking-tight sm:text-4xl ${
                    summary.saldoProjetado >= 0 ? "text-mint" : "text-coral"
                  }`}
                >
                  {brl(summary.saldoProjetado)}
                </p>
                <p className="mt-2 max-w-md text-[11px] leading-relaxed text-slate-400">
                  Renda {brl(summary.incomeBaseline)} − sua parte nas despesas {brl(summary.minhaParteTotal)} ={" "}
                  <strong className={summary.saldoProjetado >= 0 ? "text-mint" : "text-coral"}>
                    sobra {brl(summary.saldoProjetado)}
                  </strong>
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-right">
                <p className="stat-label text-sun">Fluxo Imediato no Banco</p>
                <p className={`tnum mt-0.5 text-base font-bold ${summary.saldoLiquido >= 0 ? "text-mint" : "text-coral"}`}>
                  {brl(summary.saldoLiquido)}
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Faturas cheias: {brl(summary.faturaTotal)}
                </p>
                <p className="text-[9px] text-slate-500">
                  {summary.aReceberPendente > 0 ? `Aguardando ${brl(summary.aReceberPendente)} de terceiros` : "Todos já pagaram ✅"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={monthQuery("/consultor", data.month)} className="btn-primary">
                🧠 Posso gastar?
              </Link>
              <Link href="/receber" className="btn-ghost">
                💰 Cobrar terceiros ({brl(summary.aReceberPendente)} pendente)
              </Link>
              {data.pendingTriage > 0 && (
                <Link href="/inbox" className="btn-ghost border-sun/30 bg-sun/10 text-sun">
                  📥 Triar {data.pendingTriage}
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* MÉTRICAS */}
        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat
            label="A receber de terceiros"
            value={brl(summary.aReceberTotal)}
            emoji="💰"
            tone="mint"
            hint={`${brl(summary.aReceberPago)} recebido · ${brl(summary.aReceberPendente)} pendente`}
            href={monthQuery("/receber", data.month)}
          />
          <Stat
            label="Faturas brutas"
            value={brl(summary.faturaTotal)}
            emoji="🧾"
            tone="coral"
            hint={`${summary.cards.length} cartão(ões) · risco de caixa`}
            href={monthQuery("/cartoes", data.month)}
          />
          <Stat
            label="Minha parte a pagar"
            value={brl(summary.minhaParteTotal)}
            emoji="💸"
            tone="sun"
            hint={`Cartões ${brl(summary.minhaParteCartoes)} + avulsos ${brl(summary.minhaParteAvulsos)}`}
            href={monthQuery("/despesas", data.month)}
          />
          <Stat
            label="Renda do mês"
            value={brl(summary.incomeBaseline)}
            emoji="💵"
            hint={`${summary.thirdRiskPercent.toFixed(0)}% emprestado a terceiros`}
          />
        </section>

        {riskInsight && (
          <Link
            href="/consultor"
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 transition hover:brightness-110 ${
              riskInsight.severity === "danger"
                ? "border-coral/30 bg-coral/10"
                : "border-sun/25 bg-sun/[0.07]"
            }`}
          >
            <span className="text-lg">{riskInsight.emoji}</span>
            <span>
              <span className={`block text-[12px] font-bold ${riskInsight.severity === "danger" ? "text-coral" : "text-sun"}`}>
                {riskInsight.title}
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">
                {riskInsight.body}
              </span>
            </span>
          </Link>
        )}

        {/* CARTÕES */}
        <section>
          <SectionTitle
            emoji="💳"
            title="Cartões de crédito"
            subtitle="Fatura cheia x sua parte real — sem misturar terceiros."
            actionLabel="Ver todos"
            actionHref={monthQuery("/cartoes", data.month)}
          />
          {summary.cards.length === 0 ? (
            <EmptyState
              emoji="💳"
              title="Nenhuma fatura neste mês"
              description="Adicione gastos no cartão em Despesas para ver o resumo aqui."
              action={
                <Link href={monthQuery("/despesas", data.month)} className="btn-primary btn-xs">
                  + Lançar gasto
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {summary.cards.map((card) => (
                <CardBlock key={card.card.id} card={card} month={data.month} />
              ))}
            </div>
          )}
        </section>

        {/* A RECEBER */}
        <section>
          <SectionTitle
            emoji="💰"
            title="Valores a receber"
            subtitle={`${brl(summary.aReceberPago)} de ${brl(summary.aReceberTotal)} já recebidos (${pendingPct.toFixed(0)}%)`}
            actionLabel="Cobrar todos"
            actionHref={monthQuery("/receber", data.month)}
          />
          <div className="panel overflow-hidden">
            <div className="px-4 pt-3">
              <Progress value={summary.aReceberPago} total={summary.aReceberTotal} tone="mint" />
            </div>
            {summary.people.length === 0 ? (
              <p className="px-4 py-6 text-center text-[11px] text-slate-500">
                Nenhum valor a receber neste mês. 🎉
              </p>
            ) : (
              <div className="divide-y divide-white/5 px-2 py-2">
                {summary.people.slice(0, 5).map((person) => (
                  <Link
                    key={person.person.id}
                    href={monthQuery("/receber", data.month)}
                    className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/5"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-black"
                      style={{ backgroundColor: `${person.person.color}22`, color: person.person.color }}
                    >
                      {person.person.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-slate-200">{person.person.name}</span>
                        {person.incomeTotal > 0 && (
                          <Badge tone="sun">receita fixa</Badge>
                        )}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-slate-500">
                        {person.items.length} item(ns) · {brl(person.paid)} pago
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="tnum block text-[13px] font-bold text-slate-100">
                        {brl(person.total)}
                      </span>
                      <span
                        className={`block text-[9px] font-semibold ${
                          person.pending > 0 ? "text-sun" : "text-mint"
                        }`}
                      >
                        {person.pending > 0 ? `${brl(person.pending)} a receber` : "tudo pago ✅"}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* AVULSOS + PRÓXIMO MÊS */}
        <div className="grid gap-4 md:grid-cols-2">
          <section>
            <SectionTitle
              emoji="💸"
              title="Despesas avulsas"
              subtitle="Fora do cartão, direto no fluxo do mês."
              actionLabel="Adicionar"
              actionHref={monthQuery("/despesas", data.month)}
            />
            <div className="panel divide-y divide-white/5">
              {summary.avulsos.length === 0 ? (
                <p className="px-4 py-6 text-center text-[11px] text-slate-500">
                  Nenhuma despesa avulsa neste mês.
                </p>
              ) : (
                summary.avulsos.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="text-xs">{item.transaction.category?.emoji && item.transaction.category.emoji !== "📦" ? item.transaction.category.emoji : "🏷️"}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] text-slate-300">
                          {installmentLabel(item.transaction.description, item.number, item.total)}
                          {item.transaction.person ? ` · ${item.transaction.person.name}` : ""}
                        </span>
                        <span className="text-[9px] text-slate-500">
                          {item.thirdAmount > 0 ? "reembolsável" : "minha despesa"}
                        </span>
                      </span>
                    </span>
                    <span className="tnum text-[12px] font-semibold text-slate-200">
                      {brl(item.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <SectionTitle
              emoji="⏳"
              title="Somente no próximo mês"
              subtitle="Compras retidas ou agendadas para a próxima virada."
              actionLabel="Gerenciar"
              actionHref={monthQuery("/despesas", data.month)}
            />
            <div className="panel divide-y divide-white/5">
              {data.deferred.length === 0 ? (
                <p className="px-4 py-6 text-center text-[11px] text-slate-500">
                  Nada retido para {monthLabel(addMonths(data.month, 1))}.
                </p>
              ) : (
                data.deferred.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <span>{item.emoji}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] text-slate-300">{item.description}</span>
                        <span className="text-[9px] text-slate-500">
                          {item.cardName ?? "avulso"} · vira em {addMonths(data.month, 1)}
                        </span>
                      </span>
                    </span>
                    <span className="tnum text-[12px] font-semibold text-sun">{brl(item.amount)}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* HISTÓRICO */}
        <section>
          <SectionTitle
            emoji="📊"
            title="Evolução do mês"
            subtitle="Sua parte x fatura total nos últimos 6 meses."
            actionLabel="Ver gráficos"
            actionHref={monthQuery("/graficos", data.month)}
          />
          <div className="panel panel-pad">
            <MiniBarChart
              data={data.history.map((point) => ({
                label: point.label.split(" ")[0].slice(0, 3),
                value: point.minhaParte,
                secondary: point.faturaTotal,
                highlight: point.month === data.month,
              }))}
              height={110}
            />
            <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
              <span className="flex items-center gap-3">
                <Legend color="#34d399">Minha parte</Legend>
                <Legend color="#ffffff33">Fatura total</Legend>
              </span>
              <span>Saldo projetado: {brl(summary.saldoProjetado)}</span>
            </div>
          </div>
        </section>

        <footer className="pt-2 text-center text-[10px] leading-relaxed text-slate-600">
          <p>
            Feito para o seu modelo mental: a fatura é do banco, mas só uma parte é sua. 💚
          </p>
          <p className="mt-1">
            <Link href="/config" className="text-slate-500 hover:text-slate-300">
              Configurações
            </Link>{" "}
            ·{" "}
            <Link href="/cartoes" className="text-slate-500 hover:text-slate-300">
              Cartões
            </Link>{" "}
            ·{" "}
            <Link href="/inbox" className="text-slate-500 hover:text-slate-300">
              Triagem
            </Link>
          </p>
        </footer>
      </div>
    </AppShell>
  );
}
