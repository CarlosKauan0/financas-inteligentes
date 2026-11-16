import Link from "next/link";
import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import { SubmitButton } from "@/components/forms";
import { Badge, SectionTitle } from "@/components/ui";
import { brl } from "@/lib/finance";
import { monthLabel } from "@/lib/months";
import { getCategories, getDashboardData, getTransactionById } from "@/lib/queries";
import { deleteTransactionAction, updateTransactionAction } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editar lançamento" };

export default async function TransactionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ voltar?: string; erro?: string; ok?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const [transaction, categories, dashboard] = await Promise.all([
    getTransactionById(id),
    getCategories(),
    getDashboardData(),
  ]);

  if (!transaction) notFound();

  const back = query.voltar?.startsWith("/") ? query.voltar : "/despesas";
  const remaining = transaction.installments.filter((item) => !item.archived);
  const paidTotal = transaction.installments
    .filter((item) => item.paid)
    .reduce((acc, item) => acc + item.thirdAmount, 0);

  return (
    <AppShell>
      <div className="animate-fade-up space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link href={back} className="text-[11px] font-semibold text-slate-500 hover:text-slate-300">
              ← Voltar
            </Link>
            <h1 className="mt-1 text-xl font-black tracking-tight text-slate-50">
              {transaction.description}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <Badge tone={transaction.kind === "INCOME" ? "mint" : transaction.kind === "PIX_CREDIT" ? "lilac" : "default"}>
                {transaction.kind === "INCOME" ? "Receita" : transaction.kind === "PIX_CREDIT" ? "Pix no crédito" : "Despesa"}
              </Badge>
              <span>{transaction.installmentsTotal}x</span>
              <span>·</span>
              <span>{transaction.card?.name ?? "Fora do cartão"}</span>
              {transaction.person && (
                <>
                  <span>·</span>
                  <span>{transaction.person.emoji} {transaction.person.name}</span>
                </>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="stat-label">Valor total</p>
            <p className="tnum text-2xl font-black text-slate-50">{brl(transaction.amount)}</p>
            {paidTotal > 0 && <p className="text-[10px] text-mint">{brl(paidTotal)} já recebido</p>}
          </div>
        </header>

        {query.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint">
            ✅ Lançamento atualizado. Parcelas recalculadas.
          </div>
        )}
        {query.erro && (
          <div className="rounded-2xl border border-coral/25 bg-coral/10 px-4 py-2.5 text-[11px] text-coral">
            {query.erro.replaceAll("-", " ")}
          </div>
        )}

        <form action={updateTransactionAction} className="panel panel-pad grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={transaction.id} />
          <input type="hidden" name="redirectTo" value={back} />
          <label className="sm:col-span-2">
            <span className="label">Descrição</span>
            <input name="description" defaultValue={transaction.description} className="input" required />
          </label>
          <label>
            <span className="label">Valor total (R$)</span>
            <input name="amount" type="number" step="0.01" min={0.01} defaultValue={transaction.amount} className="input" required />
          </label>
          <label>
            <span className="label">Tipo</span>
            <select name="kind" defaultValue={transaction.kind} className="select">
              <option value="EXPENSE">Compra / despesa</option>
              <option value="PIX_CREDIT">Pix no crédito</option>
              <option value="INCOME">Receita</option>
            </select>
          </label>
          <label>
            <span className="label">Mês da 1ª parcela</span>
            <input type="month" name="month" defaultValue={transaction.firstReferenceMonth} className="input" />
          </label>
          <label>
            <span className="label">Parcelas</span>
            <input name="installments" type="number" min={1} max={48} defaultValue={transaction.installmentsTotal} className="input" />
          </label>
          <label>
            <span className="label">Cartão</span>
            <select name="cardId" defaultValue={transaction.cardId ?? "none"} className="select">
              <option value="none">Fora do cartão</option>
              {dashboard.cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Pessoa / terceiro</span>
            <select name="personId" defaultValue={transaction.personId ?? "none"} className="select">
              <option value="none">Minha</option>
              {dashboard.persons.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Titularidade</span>
            <select name="ownership" defaultValue={transaction.ownership} className="select">
              <option value="MINE">Minha parte (100%)</option>
              <option value="THIRD">Terceiro (100%)</option>
              <option value="SPLIT">Dividir (split)</option>
            </select>
          </label>
          <label>
            <span className="label">Minha parte no split (%)</span>
            <input name="splitMinePercent" type="number" min={0} max={100} defaultValue={transaction.splitMinePercent} className="input" />
          </label>
          <label>
            <span className="label">Categoria</span>
            <select name="categoryId" defaultValue={transaction.categoryId ?? "none"} className="select">
              <option value="none">Sem categoria</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.emoji} {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className="label">Observações</span>
            <input name="notes" defaultValue={transaction.notes ?? ""} className="input" />
          </label>
          <div className="sm:col-span-2">
            <label className="flex items-center gap-2 text-[11px] text-slate-400">
              <input type="checkbox" name="recurring" defaultChecked={transaction.recurring} className="h-4 w-4 accent-mint" />
              Recorrente (replica na virada do mês)
            </label>
            <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
              <input type="checkbox" name="deferredToNext" defaultChecked={transaction.deferredToNext} className="h-4 w-4 accent-sun" />
              Somente no próximo mês
            </label>
          </div>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <SubmitButton className="btn-primary" pendingLabel="Salvando...">
              Salvar alterações
            </SubmitButton>
            <Link href={back} className="btn-ghost">
              Cancelar
            </Link>
          </div>
        </form>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🧾"
            title="Cronograma de parcelas"
            subtitle={`${remaining.length} ativa(s) · ${transaction.installments.filter((item) => item.archived).length} arquivada(s)`}
          />
          <div className="space-y-1">
            {transaction.installments.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                <div className="flex items-center gap-2">
                  <Badge tone={item.archived ? "default" : item.paid ? "mint" : "default"}>
                    {item.number}/{item.total}
                  </Badge>
                  <span className="text-[11px] text-slate-300">{monthLabel(item.referenceMonth)}</span>
                  {item.paid && <span className="text-[9px] text-mint">pago</span>}
                  {item.archived && <span className="text-[9px] text-slate-600">arquivada</span>}
                </div>
                <div className="text-right">
                  <p className="tnum text-[11px] font-semibold text-slate-200">{brl(item.amount)}</p>
                  <p className="text-[9px] text-slate-500">
                    sua {brl(item.mineAmount)} · terceiros {brl(item.thirdAmount)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-coral/20 bg-coral/[0.04] p-4">
          <p className="text-[11px] font-semibold text-coral">Zona de risco</p>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
            Excluir remove a compra, todas as parcelas e as cobranças vinculadas. Não há como desfazer.
          </p>
          <form action={deleteTransactionAction} className="mt-2">
            <input type="hidden" name="id" value={transaction.id} />
            <input type="hidden" name="redirectTo" value={back} />
            <SubmitButton
              className="btn-danger btn-xs"
              pendingLabel="Excluindo..."
              confirm="Excluir este lançamento e todas as parcelas vinculadas?"
            >
              Excluir lançamento
            </SubmitButton>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
