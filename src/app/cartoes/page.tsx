import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { SubmitButton } from "@/components/forms";
import { Badge, Legend, Progress, SectionTitle, Stat } from "@/components/ui";
import { brl, cleanDescription, installmentLabel, pct } from "@/lib/finance";
import { addMonths, monthLabel } from "@/lib/months";
import { getDashboardData } from "@/lib/queries";
import { setCardInvoiceOverrideAction } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cartões" };

export default async function CartoesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ok?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData(params.mes);
  const { summary } = data;

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgb(var(--c-border)/0.08)] pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[rgb(var(--c-coral))]">
              Cartões de Crédito
            </p>
            <h1 className="editorial-display mt-1.5 text-3xl tracking-tight text-[rgb(var(--c-ink))] sm:text-[38px]">
              Faturas e Limites
            </h1>
            <p className="mt-1.5 text-xs text-[rgb(var(--c-ink-muted))]">
              {summary.cards.length} cartão(ões) com movimento · fatura cheia comparada à sua parte.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <MonthNav month={data.month} basePath="/cartoes" activeMonth={data.activeMonth} />
            <Link href="/config" className="btn btn-ghost btn-xs">
              + Cartão
            </Link>
          </div>
        </header>

        {params.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint flex items-center gap-2">
            <span>✅</span>
            <span>Valor total da fatura atualizado com sucesso!</span>
          </div>
        )}

        {params.erro && (
          <div className="rounded-2xl border border-coral/25 bg-coral/10 px-4 py-2.5 text-[11px] text-coral flex items-center gap-2">
            <span>⚠️</span>
            <span>Não foi possível salvar a fatura: {params.erro.replaceAll("-", " ")}.</span>
          </div>
        )}

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat label="Fatura total" value={brl(summary.faturaTotal)} emoji="🧾" tone="coral" />
          <Stat label="Sua parte" value={brl(summary.minhaParteCartoes)} emoji="⭐" tone="mint" />
          <Stat label="Terceiros" value={brl(summary.terceirosCartoes)} emoji="👥" tone="sun" hint="Risco de caixa se atrasarem" />
          <Stat label="Risco s/ renda" value={`${summary.thirdRiskPercent.toFixed(0)}%`} emoji="🚨" hint="Ideal abaixo de 20%" />
        </section>

        <div className="space-y-4">
          {data.cards.map((card) => {
            const cardData = summary.cards.find((item) => item.card.id === card.id);
            const total = cardData?.total ?? 0;
            const mine = cardData?.mine ?? 0;
            const third = cardData?.third ?? 0;
            const itemsTotal = Math.round((mine + third) * 100) / 100;
            const hasOverride = Boolean(data.invoiceOverrides[card.id]);
            const commit = data.cardCommitments[card.id];
            const usedLimit = total + (commit?.future ?? 0);
            const limit = card.limitAmount ?? 0;
            const limitPct = pct(usedLimit, limit);

            return (
              <article key={card.id} className="panel overflow-hidden">
                <div className="panel-pad">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-bold text-slate-50">
                        <span>{card.emoji}</span>
                        {card.name}
                        {hasOverride && (
                          <Badge tone="sun">Ajuste manual</Badge>
                        )}
                        {limit > 0 && (
                          <Badge tone={limitPct > 80 ? "coral" : limitPct > 60 ? "sun" : "mint"}>
                            {limitPct.toFixed(0)}% do limite
                          </Badge>
                        )}
                      </h2>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        Fecha dia {card.closingDay} · vence dia {card.dueDay} · limite {brl(limit)}
                      </p>
                    </div>
                    <div className="flex gap-4 text-right">
                      <div>
                        <p className="stat-label">Total fatura</p>
                        <p className="tnum text-lg font-extrabold text-slate-50">{brl(total)}</p>
                        {hasOverride && (
                          <p className="text-[9px] text-sun">soma real: {brl(itemsTotal)}</p>
                        )}
                      </div>
                      <div>
                        <p className="stat-label text-mint/80">Sua parte</p>
                        <p className="tnum text-lg font-extrabold text-mint">{brl(mine)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Ajuste manual do valor real da fatura */}
                  <details className="mt-2 rounded-lg border border-white/5 bg-white/[0.015] px-3 py-2 text-right">
                    <summary className="text-[11px] text-slate-400 hover:text-mint cursor-pointer list-none select-none inline-flex items-center gap-1.5">
                      <span>✏️</span>
                      <span>
                        {hasOverride
                          ? `Fatura com ajuste manual (${brl(total)}) · soma dos lançamentos: ${brl(itemsTotal)}`
                          : `Definir valor real do boleto/fatura (${monthLabel(data.month)})`}
                      </span>
                    </summary>
                    <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                      <form action={setCardInvoiceOverrideAction} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="cardId" value={card.id} />
                        <input type="hidden" name="month" value={data.month} />
                        <input type="hidden" name="redirectTo" value={`/cartoes?mes=${data.month}`} />
                        <span className="text-[10px] text-slate-400">Total fechado no app do banco:</span>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1.5 text-xs text-slate-500">R$</span>
                          <input
                            name="amount"
                            type="text"
                            inputMode="decimal"
                            defaultValue={hasOverride ? total.toFixed(2).replace(".", ",") : ""}
                            placeholder={itemsTotal.toFixed(2).replace(".", ",")}
                            className="input py-1 pl-8 pr-2 text-xs w-36 text-right font-mono"
                          />
                        </div>
                        <SubmitButton className="btn-primary btn-xs" pendingLabel="Salvando...">
                          Salvar fatura real
                        </SubmitButton>
                      </form>
                      {hasOverride && (
                        <form action={setCardInvoiceOverrideAction}>
                          <input type="hidden" name="cardId" value={card.id} />
                          <input type="hidden" name="month" value={data.month} />
                          <input type="hidden" name="amount" value="0" />
                          <input type="hidden" name="redirectTo" value={`/cartoes?mes=${data.month}`} />
                          <SubmitButton className="btn-ghost btn-xs text-coral hover:text-coral/80" pendingLabel="...">
                            Restaurar soma ({brl(itemsTotal)})
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </details>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                      <p className="stat-label">Terceiros</p>
                      <p className="tnum text-[13px] font-bold text-slate-200">{brl(third)}</p>
                    </div>
                    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                      <p className="stat-label">Já pago</p>
                      <p className="tnum text-[13px] font-bold text-mint">{brl(cardData?.thirdPaid ?? 0)}</p>
                    </div>
                    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                      <p className="stat-label">Comprometido futuro</p>
                      <p className="tnum text-[13px] font-bold text-sun">{brl(commit?.future ?? 0)}</p>
                    </div>
                    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                      <p className="stat-label">Próx. mês</p>
                      <p className="tnum text-[13px] font-bold text-slate-200">{brl(commit?.nextMonth ?? 0)}</p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <Progress value={usedLimit} total={limit || usedLimit || 1} tone={limitPct > 80 ? "coral" : "lilac"} />
                    <div className="mt-1.5 flex items-center justify-between">
                      <Legend color="#a78bfa">Limite usado (mês + futuro)</Legend>
                      <span className="text-[10px] text-slate-500">{brl(Math.max(0, limit - usedLimit))} livre</span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-mint/80">
                        ⭐ Seus gastos neste cartão
                      </p>
                      <div className="space-y-0.5">
                        {!cardData || cardData.myItems.length === 0 ? (
                          <p className="rounded-lg bg-white/[0.02] px-3 py-2 text-[11px] text-slate-500">
                            Nenhum gasto seu.
                          </p>
                        ) : (
                          cardData.myItems.map((item) => (
                            <Link
                              key={item.id}
                              href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(`/cartoes?mes=${data.month}`)}`}
                              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-white/5"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="text-[11px]">{item.transaction.category?.emoji && item.transaction.category.emoji !== "📦" ? item.transaction.category.emoji : "💳"}</span>
                                <span className="truncate text-[11px] text-slate-300">
                                  {cleanDescription(item.transaction.description)}
                                </span>
                                {item.total > 1 && (
                                  <span className="text-[10px] text-slate-500 font-mono shrink-0">
                                    ({item.number}/{item.total})
                                  </span>
                                )}
                              </span>
                              <span className="tnum shrink-0 text-[11px] font-semibold text-slate-200">
                                {brl(item.mineAmount)}
                              </span>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-sun/80">
                        👥 Cobranças de terceiros
                      </p>
                      <div className="space-y-0.5">
                        {!cardData || cardData.thirdItems.length === 0 ? (
                          <p className="rounded-lg bg-white/[0.02] px-3 py-2 text-[11px] text-slate-500">
                            Nenhum gasto de terceiros.
                          </p>
                        ) : (
                          cardData.thirdItems.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-white/5"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="text-[11px]">{item.transaction.person?.emoji ?? "👤"}</span>
                                <span className="min-w-0">
                                  <span className="block truncate text-[11px] text-slate-300">
                                    {item.transaction.person?.name} · {cleanDescription(item.transaction.description, item.transaction.person?.name)}
                                  </span>
                                  <span className="text-[9px] text-slate-500">
                                    {item.total > 1 ? `parcela ${item.number} de ${item.total} · ` : ""}{item.paid ? "✅ pago" : "⏳ pendente"}
                                  </span>
                                </span>
                              </span>
                              <div className="shrink-0 flex items-center gap-2">
                                <span className={`tnum text-[11px] font-semibold ${item.paid ? "text-slate-500" : "text-slate-200"}`}>
                                  {brl(item.thirdAmount)}
                                </span>
                                <Link
                                  href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(`/cartoes?mes=${data.month}`)}`}
                                  className="p-1 text-slate-500 hover:text-slate-200 transition text-[11px]"
                                  title="Editar lançamento"
                                >
                                  ✏️
                                </Link>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {limit > 0 && usedLimit > limit && (
                    <p className="mt-3 rounded-xl border border-coral/25 bg-coral/10 px-3 py-2 text-[10px] text-coral">
                      🚨 Limite comprometido acima do disponível. Considere antecipar parcelas ou
                      renegociar compras de terceiros.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🧮"
            title="Como o limite é calculado"
            subtitle={`Comprometido futuro = parcelas de ${monthLabel(addMonths(data.month, 1))} em diante, incluindo terceiros (eles ocupam limite até pagarem).`}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            O valor “sua parte” é o que realmente sai do seu bolso. O restante é reembolsável, mas
            ocupa limite e exige caixa para pagar a fatura cheia antes de receber de volta.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
