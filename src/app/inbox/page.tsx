import Link from "next/link";
import AppShell from "@/components/AppShell";
import { SubmitButton } from "@/components/forms";
import { Badge, EmptyState } from "@/components/ui";
import { brl } from "@/lib/finance";
import { getActiveMonth, getInboxData } from "@/lib/queries";
import { deleteTransactionAction, triageAction } from "@/lib/actions";
import { suggestCategory } from "@/lib/categorize";
import { formatDateBR } from "@/lib/months";

export const dynamic = "force-dynamic";
export const metadata = { title: "Triagem" };

const KIND_LABEL: Record<string, string> = {
  EXPENSE: "Compra",
  PIX_CREDIT: "Pix no crédito",
  INCOME: "Receita",
};

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ok?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const [{ transactions, persons }, activeMonth] = await Promise.all([
    getInboxData(),
    getActiveMonth(),
  ]);
  const month = params.mes ?? activeMonth;
  const redirectTo = `/inbox`;

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header>
          <p className="text-[11px] font-medium uppercase tracking-[0.15em] text-sun/90">
            📥 Fila de triagem
          </p>
          <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-50 sm:text-2xl">
            De quem é esse gasto?
          </h1>
          <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-slate-500">
            Gastos capturados pelo Open Finance ou lançados rapidamente aparecem aqui. Um toque
            define a titularidade e já gera a cobrança (ou a sua despesa) automaticamente.
          </p>
        </header>

        {params.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint">
            ✅ Triagem concluída. O lançamento já está no mês correto.
          </div>
        )}

        {transactions.length === 0 ? (
          <EmptyState
            emoji="🎯"
            title="Fila zerada"
            description="Nenhuma transação esperando triagem. Novos gastos do Pluggy e lançamentos rápidos aparecem aqui."
            action={
              <Link href={`/despesas?mes=${month}`} className="btn-primary btn-xs">
                + Lançar gasto manual
              </Link>
            }
          />
        ) : (
          <section className="space-y-3">
            {transactions.map((tx) => {
              const category = tx.category ?? suggestCategory(tx.description);
              return (
                <article key={tx.id} className="panel overflow-hidden">
                  <div className="panel-pad">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-base">
                          {category.emoji}
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate text-sm font-bold text-slate-100">
                            {tx.description}
                          </h2>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            <span>{KIND_LABEL[tx.kind] ?? "Gasto"}</span>
                            <span>·</span>
                            <span>{tx.card ? `${tx.card.emoji} ${tx.card.name}` : "Fora do cartão"}</span>
                            <span>·</span>
                            <span>{formatDateBR(tx.purchaseDate)}</span>
                            {tx.source === "OPEN_FINANCE" && <Badge tone="lilac">Open Finance</Badge>}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            Sugestão: {category.emoji} {category.name}
                            {tx.installmentsTotal > 1 ? ` · ${tx.installmentsTotal}x` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="tnum text-lg font-extrabold text-slate-50">{brl(tx.amount)}</p>
                        <p className="text-[9px] text-slate-500">
                          {tx.installmentsTotal > 1 ? `parcela de ${brl(tx.amount / tx.installmentsTotal)}` : "à vista"}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Atribuir para
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <form action={triageAction}>
                        <input type="hidden" name="transactionId" value={tx.id} />
                        <input type="hidden" name="target" value="me" />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
                        <SubmitButton className="btn-ghost btn-xs border-mint/30 bg-mint/10 text-mint">
                          ⭐ Meu
                        </SubmitButton>
                      </form>
                      {persons.map((person) => (
                        <form key={person.id} action={triageAction}>
                          <input type="hidden" name="transactionId" value={tx.id} />
                          <input type="hidden" name="target" value={person.id} />
                          <input type="hidden" name="redirectTo" value={redirectTo} />
                          <SubmitButton className="btn-ghost btn-xs">
                            {person.emoji} {person.name}
                          </SubmitButton>
                        </form>
                      ))}
                    </div>

                    <details className="details-box mt-3">
                      <summary className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-[11px] text-slate-400">
                        <span>✂️ Dividir com alguém (split)</span>
                        <span className="chevron text-[9px] transition">▼</span>
                      </summary>
                      <form action={triageAction} className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-2.5 sm:grid-cols-3">
                        <input type="hidden" name="transactionId" value={tx.id} />
                        <input type="hidden" name="target" value="split" />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
                        <label className="block">
                          <span className="label">Pessoa</span>
                          <select name="personId" className="select" defaultValue={persons[0]?.id}>
                            {persons.map((person) => (
                              <option key={person.id} value={person.id}>
                                {person.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="label">Minha parte (%)</span>
                          <input
                            name="splitMinePercent"
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            defaultValue={50}
                            className="input"
                          />
                        </label>
                        <div className="flex items-end">
                          <SubmitButton className="btn-primary btn-xs w-full" pendingLabel="Dividindo...">
                            Aplicar divisão
                          </SubmitButton>
                        </div>
                      </form>
                    </details>

                    <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5">
                      <Link
                        href={`/lancamento/${tx.id}`}
                        className="text-[10px] font-semibold text-slate-500 hover:text-slate-300"
                      >
                        ✏️ Editar detalhes
                      </Link>
                      <form action={deleteTransactionAction}>
                        <input type="hidden" name="id" value={tx.id} />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
                        <SubmitButton
                          className="text-[10px] font-semibold text-slate-600 hover:text-coral"
                          pendingLabel="..."
                          confirm="Remover esta transação da triagem? Ela não voltará a aparecer."
                        >
                          Ignorar
                        </SubmitButton>
                      </form>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <section className="panel panel-pad text-[11px] leading-relaxed text-slate-500">
          <p className="mb-1 font-semibold text-slate-300">🔁 Reconhecimento automático</p>
          <p>
            Descrições repetidas (ex.: Real Debrid, Academia, Ração) recebem categoria sugerida
            automaticamente. Receitas recorrentes como “Pai - Pensão” são reconhecidas e
            reproduzidas na virada do mês. Configure palavras-chave em{" "}
            <span className="text-slate-300">src/lib/categorize.ts</span>.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
