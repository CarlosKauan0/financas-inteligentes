import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { SubmitButton } from "@/components/forms";
import { Badge, EmptyState, Progress, SectionTitle, Stat } from "@/components/ui";
import { AiTextImport } from "@/components/AiTextImport";
import { brl, installmentLabel } from "@/lib/finance";
import { addMonths, monthLabel } from "@/lib/months";
import { getCategories, getDashboardData } from "@/lib/queries";
import { createTransactionAction, rolloverAction } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Despesas a pagar" };

export default async function DespesasPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ok?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const [data, categories] = await Promise.all([
    getDashboardData(params.mes),
    getCategories(),
  ]);
  const { summary } = data;
  const redirectTo = `/despesas?mes=${data.month}`;
  const nextMonth = addMonths(data.month, 1);
  const nextPoint = data.projection.find((point) => point.month === nextMonth);
  const deferredTotal = data.deferred.reduce((acc, item) => acc + item.amount, 0);
  const debtRatio = summary.faturaTotal > 0 ? (summary.minhaParteCartoes / summary.faturaTotal) * 100 : 0;

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.15em] text-coral/90">
              💸 Saídas
            </p>
            <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-50 sm:text-2xl">
              Despesas a Pagar
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Faturas, dívidas avulsas e o que fica retido para {monthLabel(nextMonth)}.
            </p>
          </div>
          <MonthNav month={data.month} basePath="/despesas" activeMonth={data.activeMonth} />
        </header>

        {params.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint">
            ✅ Lançamento salvo e parcelas recalculadas.
          </div>
        )}
        {params.erro && (
          <div className="rounded-2xl border border-coral/25 bg-coral/10 px-4 py-2.5 text-[11px] text-coral">
            Não foi possível salvar: {params.erro.replaceAll("-", " ")}.
          </div>
        )}

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat label="Faturas brutas" value={brl(summary.faturaTotal)} emoji="🧾" tone="coral" hint="Sai integral do banco" />
          <Stat label="Minha parte nos cartões" value={brl(summary.minhaParteCartoes)} emoji="⭐" tone="mint" hint={`${debtRatio.toFixed(0)}% da fatura total`} />
          <Stat label="Avulsos do mês" value={brl(summary.avulsosTotal)} emoji="📎" tone="sun" hint={`Sua parte: ${brl(summary.minhaParteAvulsos)}`} />
          <Stat label={`Retido p/ ${monthLabel(nextMonth).split(" ")[0]}`} value={brl(deferredTotal)} emoji="⏳" hint={`${data.deferred.length} compra(s) agendada(s)`} />
        </section>

        {/* ── SEÇÃO DE ENTRADA: IA OU MANUAL (BEM NO TOPO) ── */}
        <div className="space-y-3">
          <AiTextImport
            month={data.month}
            cards={data.cards.map((c) => ({ id: c.id, name: c.name }))}
            persons={data.persons.map((p) => ({ id: p.id, name: p.name }))}
          />

          <section className="panel overflow-hidden">
            <details className="details-box" open={params.ok === "criado" ? false : false}>
              <summary className="flex items-center justify-between px-4 py-3 sm:px-5">
                <span className="flex items-center gap-2 text-sm font-bold text-slate-100">
                  ➕ Novo lançamento manual (formulário)
                </span>
                <span className="chevron text-[10px] text-slate-500 transition">▼</span>
              </summary>
              <form action={createTransactionAction} className="space-y-3 border-t border-white/5 px-4 py-4 sm:px-5">
                <input type="hidden" name="redirectTo" value={redirectTo} />
                <input type="hidden" name="month" value={data.month} />
                {/* Defaults ocultos para campos avançados */}
                <input type="hidden" name="ownership" value="MINE" />
                <input type="hidden" name="splitMinePercent" value="100" />

                {/* Linha 1: Descrição */}
                <label>
                  <span className="label">Descrição</span>
                  <input name="description" required placeholder="Ex.: Fralda, Pix no crédito, Academia..." className="input" />
                </label>

                {/* Linha 2: Valor + Parcelas */}
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    <span className="label">Valor (R$)</span>
                    <input name="amount" required inputMode="decimal" placeholder="120,77" className="input" />
                  </label>
                  <label>
                    <span className="label">Parcelas</span>
                    <input name="installments" type="number" min={1} max={48} defaultValue={1} className="input" />
                  </label>
                </div>

                {/* Linha 3: Cartão + Tipo */}
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    <span className="label">Cartão</span>
                    <select name="cardId" className="select" defaultValue="none">
                      <option value="none">Avulso (sem cartão)</option>
                      {data.cards.map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="label">Tipo</span>
                    <select name="kind" className="select">
                      <option value="EXPENSE">💸 Despesa</option>
                      <option value="PIX_CREDIT">💙 Pix crédito</option>
                      <option value="INCOME">💰 Receita</option>
                    </select>
                  </label>
                </div>

                {/* Opções avançadas recolhidas */}
                <details className="group">
                  <summary className="cursor-pointer select-none text-[11px] text-slate-500 hover:text-slate-300 transition list-none flex items-center gap-1">
                    <span className="group-open:hidden">▶</span>
                    <span className="hidden group-open:inline">▼</span>
                    Mais opções (pessoa que deve, categoria, split, observações)
                  </summary>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label>
                      <span className="label">Pessoa que deve (reembolsável)</span>
                      <select name="personId" className="select" defaultValue="none">
                        <option value="none">Minha despesa (não cobrar ninguém)</option>
                        {data.persons.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span className="label">Categoria</span>
                      <select name="categoryId" className="select" defaultValue="none">
                        <option value="none">Sem categoria</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.emoji} {category.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="col-span-2">
                      <span className="label">Observações</span>
                      <input name="notes" placeholder="Ex.: combinado com a pessoa, parcela extra..." className="input" />
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-400">
                      <input type="checkbox" name="recurring" className="h-4 w-4 accent-mint" />
                      Recorrente (replica todo mês)
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-400">
                      <input type="checkbox" name="deferredToNext" className="h-4 w-4 accent-sun" />
                      Só no próximo mês
                    </label>
                  </div>
                </details>

                <SubmitButton className="btn-primary w-full" pendingLabel="Salvando...">
                  Salvar lançamento
                </SubmitButton>
              </form>
            </details>
          </section>
        </div>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="💳"
            title="Faturas por cartão"
            subtitle="Total cheio x sua parte — sem poluir sua visão."
            actionLabel="Detalhes"
            actionHref={`/cartoes?mes=${data.month}`}
          />
          <div className="space-y-2">
            {summary.cards.length === 0 && (
              <p className="rounded-xl bg-white/[0.02] px-3 py-4 text-center text-[11px] text-slate-500">
                Nenhuma fatura neste mês.
              </p>
            )}
            {summary.cards.map((card) => (
              <Link
                key={card.card.id}
                href={`/cartoes?mes=${data.month}`}
                className="block rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5 transition hover:border-white/15"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[12px] font-semibold text-slate-200">
                    <span>{card.card.emoji}</span>
                    {card.card.name}
                    <Badge>{card.count} lanç.</Badge>
                  </span>
                  <span className="text-right">
                    <span className="tnum block text-[13px] font-bold text-slate-100">{brl(card.total)}</span>
                    <span className="block text-[9px] text-mint">sua parte {brl(card.mine)}</span>
                  </span>
                </div>
                <Progress value={card.mine} total={card.total} className="mt-2" />
              </Link>
            ))}
          </div>
        </section>

        <section>
          <SectionTitle
            emoji="📎"
            title="Avulsos e lembretes"
            subtitle="Despesas fora do cartão, com ou sem reembolso de terceiros."
          />
          <div className="panel divide-y divide-white/5">
            {summary.avulsos.length === 0 ? (
              <p className="px-4 py-6 text-center text-[11px] text-slate-500">
                Nenhuma despesa avulsa neste mês.
              </p>
            ) : (
              summary.avulsos.map((item) => (
                <Link
                  key={item.id}
                  href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(redirectTo)}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-white/[0.02]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="text-sm">{item.transaction.category?.emoji ?? "📦"}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] text-slate-200">
                        {installmentLabel(item.transaction.description, item.number, item.total)}
                      </span>
                      <span className="text-[9px] text-slate-500">
                        {item.transaction.person
                          ? `Terceiro: ${item.transaction.person.name} · ${brl(item.thirdAmount)} reembolsável`
                          : "Minha despesa"}
                        {item.transaction.notes ? ` · ${item.transaction.notes}` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="tnum shrink-0 text-[13px] font-bold text-slate-100">{brl(item.amount)}</span>
                </Link>
              ))
            )}
          </div>
        </section>

        <section>
          <SectionTitle
            emoji="⏳"
            title={`Somente em ${monthLabel(nextMonth)}`}
            subtitle="Compras retidas ou agendadas que ainda não pesam neste mês."
          />
          <div className="panel divide-y divide-white/5">
            {data.deferred.length === 0 ? (
              <p className="px-4 py-6 text-center text-[11px] text-slate-500">
                Nada retido para o próximo mês.
              </p>
            ) : (
              data.deferred.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span>{item.emoji}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] text-slate-200">{item.description}</span>
                      <span className="text-[9px] text-slate-500">
                        {item.cardName ?? "avulso"} · entra em {monthLabel(item.month)}
                      </span>
                    </span>
                  </span>
                  <span className="tnum text-[13px] font-bold text-sun">{brl(item.amount)}</span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🔁"
            title="Virada do mês (rollover)"
            subtitle="Avança o ciclo: arquiva planos concluídos, replica recorrências e libera as compras retidas."
          />
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="rounded-xl border border-sun/20 bg-sun/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-slate-400">
              <p>
                Mês ativo atual: <strong className="text-slate-100">{monthLabel(data.activeMonth)}</strong>.
                Parcelas que terminam neste mês serão arquivadas; a próxima parcela de cada plano
                ativo já aparece automaticamente em {monthLabel(nextMonth)}.
              </p>
              {nextPoint && (
                <p className="mt-1 text-[10px] text-slate-500">
                  Prévia de {monthLabel(nextMonth)}: fatura {brl(nextPoint.faturaTotal)} · sua parte{" "}
                  {brl(nextPoint.minhaParte)} · {nextPoint.endingCount} parcelamento(s) terminam.
                </p>
              )}
            </div>
            <form action={rolloverAction}>
              <SubmitButton
                className="btn-ghost w-full border-sun/30 bg-sun/10 text-sun sm:w-auto"
                pendingLabel="Virando o mês..."
                confirm={`Fechar ${monthLabel(data.activeMonth)} e abrir ${monthLabel(nextMonth)}? Os lançamentos recorrentes serão replicados e os planos concluídos arquivados.`}
              >
                🔁 Fechar mês e avançar
              </SubmitButton>
            </form>
          </div>
        </section>

        {data.pendingTriage > 0 && (
          <Link
            href="/inbox"
            className="panel panel-pad flex items-center justify-between gap-3 border-sun/25 bg-sun/[0.06] transition hover:border-sun/40"
          >
            <span className="flex items-center gap-2 text-[12px] text-slate-300">
              <span className="text-lg">📥</span>
              {data.pendingTriage} gasto(s) aguardando triagem
            </span>
            <span className="text-[11px] font-semibold text-sun">Triar agora →</span>
          </Link>
        )}

        {summary.avulsos.length === 0 && summary.cards.length === 0 && (
          <EmptyState emoji="🧾" title="Mês sem despesas" description="Use o formulário acima para lançar a primeira compra." />
        )}
      </div>
    </AppShell>
  );
}
