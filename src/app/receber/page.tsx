import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { CopyButton, SubmitButton, WhatsAppButton } from "@/components/forms";
import { Badge, EmptyState, Progress, SectionTitle, Stat } from "@/components/ui";
import { AiTextImport } from "@/components/AiTextImport";
import {
  brl,
  buildChargeMessage,
  cleanDescription,
  pct,
  type InstLite,
  type PersonReceivable,
} from "@/lib/finance";
import { getDashboardData } from "@/lib/queries";
import { setPersonPaidAction, toggleInstallmentPaidAction } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Valores a receber" };

function MyShareCard({
  items,
  total,
  cardsTotal,
  avulsosTotal,
  userName,
  redirectTo,
}: {
  items: InstLite[];
  total: number;
  cardsTotal: number;
  avulsosTotal: number;
  userName: string;
  redirectTo: string;
}) {
  return (
    <article className="panel overflow-hidden border-mint/20 bg-gradient-to-b from-mint/[0.04] to-transparent">
      <div className="panel-pad">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-mint/40 bg-mint/15 text-sm font-black text-mint">
              ⭐
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-sm font-bold text-slate-100">
                  Minha Parte ({userName || "Você"})
                </h3>
                <Badge tone="mint">seu custo real</Badge>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {items.length} item(ns) sob sua responsabilidade · Cartões: {brl(cardsTotal)}
                {avulsosTotal > 0 ? ` · Avulsos: ${brl(avulsosTotal)}` : ""}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="stat-label">Sua parte total</p>
            <p className="tnum text-lg font-extrabold text-mint">{brl(total)}</p>
            <p className="text-[10px] text-slate-500">sai do seu bolso</p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-white/5 border-t border-white/5">
        {items.length === 0 ? (
          <p className="px-4 py-3 text-xs text-slate-500">Você não tem gastos registrados para si neste mês.</p>
        ) : (
          items.map((inst) => {
            const isSplit = inst.thirdAmount > 0;
            const categoryEmoji = inst.transaction.category?.emoji;
            const emoji =
              categoryEmoji && categoryEmoji !== "📦"
                ? categoryEmoji
                : inst.transaction.kind === "PIX_CREDIT"
                ? "💙"
                : "💳";

            return (
              <div
                key={inst.id}
                className="flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.02] sm:px-4"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-xs">
                  {emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-200">
                    <span className="truncate font-semibold">
                      {cleanDescription(inst.transaction.description)}
                    </span>
                    {isSplit && (
                      <Badge tone="lilac">
                        Split {inst.transaction.splitMinePercent}% seu /{" "}
                        {100 - inst.transaction.splitMinePercent}%{" "}
                        {inst.transaction.person?.name ?? "terceiro"}
                      </Badge>
                    )}
                    {inst.transaction.kind === "PIX_CREDIT" && <Badge tone="lilac">Pix crédito</Badge>}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {inst.transaction.card?.name
                      ? `Cartão ${inst.transaction.card.name}`
                      : "Gasto avulso"}
                    {inst.total > 1 ? ` · parcela ${inst.number} de ${inst.total}` : ""}
                    {isSplit ? ` · compra total ${brl(inst.amount)}` : ""}
                  </p>
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  <div className="text-right">
                    <p className="tnum text-[13px] font-bold text-mint">
                      {brl(inst.mineAmount)}
                    </p>
                  </div>
                  <Link
                    href={`/lancamento/${inst.transactionId}?voltar=${encodeURIComponent(redirectTo)}`}
                    className="p-1 text-slate-500 hover:text-slate-200 transition text-[11px]"
                    title="Editar lançamento"
                  >
                    ✏️
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </article>
  );
}

function PersonCard({
  person,
  month,
  pixKey,
  redirectTo,
}: {
  person: PersonReceivable;
  month: string;
  pixKey: string | null;
  redirectTo: string;
}) {
  const message = buildChargeMessage(person.person, person.items, month, pixKey);
  const paidPct = pct(person.paid, person.total);

  return (
    <article className="panel overflow-hidden">
      <div className="panel-pad">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[12px] font-black"
              style={{
                backgroundColor: `${person.person.color}1a`,
                borderColor: `${person.person.color}55`,
                color: person.person.color,
              }}
            >
              {person.person.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-sm font-bold text-slate-100">{person.person.name}</h3>
                {person.incomeTotal > 0 && <Badge tone="sun">receita fixa</Badge>}
                {person.pending === 0 && <Badge tone="mint">em dia</Badge>}
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {person.items.length} item(ns) · {brl(person.paid)} pago
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="stat-label">Total do mês</p>
            <p className="tnum text-lg font-extrabold text-slate-50">{brl(person.total)}</p>
            <p className={`text-[10px] font-semibold ${person.pending > 0 ? "text-sun" : "text-mint"}`}>
              {person.pending > 0 ? `${brl(person.pending)} pendente` : "tudo pago ✅"}
            </p>
          </div>
        </div>

        <div className="mt-3">
          <Progress value={person.paid} total={person.total} tone={person.pending > 0 ? "sun" : "mint"} />
          <p className="mt-1 text-[9px] text-slate-500">{paidPct.toFixed(0)}% recebido</p>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <WhatsAppButton message={message} className="btn-primary btn-xs" />
          <CopyButton text={message} label="📋 Copiar cobrança" className="btn-ghost btn-xs" />
          <form action={setPersonPaidAction}>
            <input type="hidden" name="personId" value={person.person.id} />
            <input type="hidden" name="month" value={month} />
            <input type="hidden" name="redirectTo" value={redirectTo} />
            {person.pending > 0 ? <input type="hidden" name="paid" value="on" /> : null}
            <SubmitButton className="btn-ghost btn-xs" pendingLabel="...">
              {person.pending > 0 ? "✅ Marcar tudo pago" : "↩️ Desmarcar tudo"}
            </SubmitButton>
          </form>
        </div>
      </div>

      <div className="divide-y divide-white/5 border-t border-white/5">
        {person.items.map((item) => (
          <form
            key={item.installmentId}
            action={toggleInstallmentPaidAction}
            className="flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.02] sm:px-4"
          >
            <input type="hidden" name="installmentId" value={item.installmentId} />
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <SubmitButton
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[11px] transition ${
                item.paid
                  ? "border-mint/30 bg-mint/15 text-mint"
                  : "border-white/15 bg-white/[0.03] text-transparent hover:border-mint/40 hover:text-mint/40"
              }`}
              pendingLabel="…"
            >
              ✓
            </SubmitButton>
            <div className="min-w-0 flex-1">
              <p
                className={`flex flex-wrap items-center gap-1.5 text-[12px] ${
                  item.paid ? "text-slate-500 line-through" : "text-slate-200"
                }`}
              >
                <span>
                  {item.categoryEmoji && item.categoryEmoji !== "📦"
                    ? item.categoryEmoji
                    : item.kind === "PIX_CREDIT"
                    ? "💙"
                    : item.isIncome
                    ? "💵"
                    : "💳"}
                </span>
                <span className="truncate font-semibold">
                  {cleanDescription(item.description, person.person.name)}
                </span>
                {item.isIncome && <Badge tone="sun">fixa</Badge>}
                {item.kind === "PIX_CREDIT" && <Badge tone="lilac">Pix crédito</Badge>}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {item.isIncome ? "Receita recorrente" : item.cardName ? `Cartão ${item.cardName}` : "Avulso"}
                {item.total > 1 ? ` · parcela ${item.number} de ${item.total}` : ""}
                {item.paid ? " · recebido ✅" : ""}
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <div className="text-right">
                <p
                  className={`tnum text-[13px] font-bold ${
                    item.paid ? "text-slate-500" : item.isIncome ? "text-sun" : "text-slate-100"
                  }`}
                >
                  {brl(item.amount)}
                </p>
                {item.paid && <p className="text-[8px] font-semibold text-mint">PAGO</p>}
              </div>
              <Link
                href={`/lancamento/${item.transactionId}?voltar=${encodeURIComponent(redirectTo)}`}
                className="p-1 text-slate-500 hover:text-slate-200 transition text-[11px]"
                title="Editar lançamento"
              >
                ✏️
              </Link>
            </div>
          </form>
        ))}
      </div>
    </article>
  );
}

export default async function ReceberPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ok?: string }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData(params.mes);
  const { summary } = data;
  const redirectTo = `/receber?mes=${data.month}`;
  const totalPeople = summary.people.filter((person) => person.pending > 0).length;

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgb(var(--c-border)/0.08)] pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[rgb(var(--c-accent))]">
              Cobranças & Reembolsos
            </p>
            <h1 className="editorial-display mt-1.5 text-3xl tracking-tight text-[rgb(var(--c-ink))] sm:text-[38px]">
              Valores a Receber
            </h1>
            <p className="mt-1.5 text-xs text-[rgb(var(--c-ink-muted))]">
              Sua parte consolidada e o que terceiros devem em {summary.monthName}.
            </p>
          </div>
          <MonthNav month={data.month} basePath="/receber" activeMonth={data.activeMonth} />
        </header>

        {params.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint">
            ✅ Recebimento atualizado.
          </div>
        )}

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat label="Total a receber" value={brl(summary.aReceberTotal)} emoji="💰" tone="mint" />
          <Stat label="Já recebido" value={brl(summary.aReceberPago)} emoji="✅" hint={`${pct(summary.aReceberPago, summary.aReceberTotal).toFixed(0)}% do total`} />
          <Stat label="Pendente" value={brl(summary.aReceberPendente)} emoji="⏳" tone="sun" hint={`${totalPeople} pessoa(s) com saldo`} />
          <Stat label="Receitas fixas" value={brl(summary.incomeThird)} emoji="💵" hint="Pensão e recorrências de terceiros" />
        </section>

        <AiTextImport
          month={data.month}
          cards={data.cards.map((c) => ({ id: c.id, name: c.name }))}
          persons={data.persons.map((p) => ({ id: p.id, name: p.name }))}
        />

        {/* Card de Gastos do Usuário (Sua Parte) */}
        <MyShareCard
          items={summary.myExpenses}
          total={summary.minhaParteTotal}
          cardsTotal={summary.minhaParteCartoes}
          avulsosTotal={summary.minhaParteAvulsos}
          userName={data.profile.name}
          redirectTo={redirectTo}
        />

        <div className="pt-2">
          <SectionTitle
            emoji="👥"
            title="Cobranças de Terceiros"
            subtitle={`${summary.people.length} pessoa(s) com débitos neste mês.`}
          />
        </div>

        {summary.people.length === 0 ? (
          <EmptyState
            emoji="🎉"
            title="Nada a receber neste mês"
            description="Quando você atribuir um gasto do cartão a um terceiro (ou dividir), ele aparece aqui automaticamente."
            action={
              <Link href={`/inbox?mes=${data.month}`} className="btn-primary btn-xs">
                📥 Ir para triagem
              </Link>
            }
          />
        ) : (
          <section className="space-y-3">
            {summary.people.map((person) => (
              <PersonCard
                key={person.person.id}
                person={person}
                month={data.month}
                pixKey={data.profile.pixKey}
                redirectTo={redirectTo}
              />
            ))}
          </section>
        )}

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🧾"
            title="Como funciona a partida dupla"
            subtitle="O mesmo gasto aparece na fatura do cartão e na cobrança da pessoa — mas nunca duas vezes no seu bolso."
          />
          <div className="grid gap-2 text-[11px] leading-relaxed text-slate-400 sm:grid-cols-3">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="font-semibold text-slate-200">1. Fatura</p>
              <p className="mt-1">O valor integral entra na fatura do cartão (inclusive de terceiros).</p>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="font-semibold text-slate-200">2. Sua parte</p>
              <p className="mt-1">Só o que é seu entra no seu custo real e no saldo do mês.</p>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="font-semibold text-slate-200">3. A receber</p>
              <p className="mt-1">A parte de cada pessoa vira uma cobrança com status pago/pendente.</p>
            </div>
          </div>
          {data.profile.pixKey && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
              <p className="text-[11px] text-slate-400">
                Chave Pix para cobranças:{" "}
                <span className="font-mono text-slate-200">{data.profile.pixKey}</span>
              </p>
              <CopyButton text={data.profile.pixKey} label="Copiar Pix" />
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
