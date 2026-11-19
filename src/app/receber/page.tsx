import Link from "next/link";
import AppShell from "@/components/AppShell";
import { MonthNav } from "@/components/MonthNav";
import { CopyButton, SubmitButton, WhatsAppButton } from "@/components/forms";
import { Badge, EmptyState, Progress, SectionTitle, Stat } from "@/components/ui";
import { AiTextImport } from "@/components/AiTextImport";
import { IconChevronDown, IconWallet } from "@/components/Icons";
import {
  brl,
  buildChargeMessage,
  cleanDescription,
  pct,
  round2,
  type InstLite,
  type PersonReceivable,
} from "@/lib/finance";
import { getDashboardData } from "@/lib/queries";
import { setPersonPaidAction, toggleInstallmentPaidAction } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Valores a receber" };

function normalizeGroupKey(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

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
  // Unifica itens repetidos com o mesmo nome (ex.: "Ração" comprada 3x no mês)
  // mantendo todos acessíveis ao expandir para edição individual.
  const groupsMap = new Map<
    string,
    {
      key: string;
      label: string;
      items: InstLite[];
      totalMine: number;
      cardNames: Set<string>;
    }
  >();

  for (const inst of items) {
    const label = cleanDescription(inst.transaction.description);
    const isSplit = inst.thirdAmount > 0;
    const baseKey = normalizeGroupKey(label);
    // Splits diferentes ficam separados para não misturar percentuais/terceiros; compras iguais unificam.
    const key = isSplit ? `${baseKey}::split::${inst.id}` : baseKey;
    const existing = groupsMap.get(key);
    const cardLabel = inst.transaction.card?.name ? inst.transaction.card.name : "Avulso";
    if (existing) {
      existing.items.push(inst);
      existing.totalMine = round2(existing.totalMine + inst.mineAmount);
      existing.cardNames.add(cardLabel);
    } else {
      groupsMap.set(key, {
        key,
        label,
        items: [inst],
        totalMine: round2(inst.mineAmount),
        cardNames: new Set([cardLabel]),
      });
    }
  }

  const groups = Array.from(groupsMap.values()).sort((a, b) => b.totalMine - a.totalMine);

  return (
    <article className="panel overflow-hidden border-[rgb(var(--c-accent)/0.25)]">
      <div className="panel-pad">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[rgb(var(--c-accent)/0.35)] bg-[rgb(var(--c-accent)/0.12)] text-[rgb(var(--c-accent))]">
              <IconWallet size={17} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-sm font-semibold text-[rgb(var(--c-ink))]">
                  Minha Parte ({userName || "Você"})
                </h3>
                <Badge tone="mint">seu custo real</Badge>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-[rgb(var(--c-ink-muted))]">
                {groups.length} item(ns){groups.length !== items.length ? ` (${items.length} lançamentos)` : ""} · Cartões: {brl(cardsTotal)}
                {avulsosTotal > 0 ? ` · Avulsos: ${brl(avulsosTotal)}` : ""}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="stat-label">Sua parte total</p>
            <p className="tnum font-mono text-lg font-semibold text-[rgb(var(--c-accent))]">{brl(total)}</p>
            <p className="font-mono text-[9.5px] text-[rgb(var(--c-ink-subtle))]">sai do seu bolso</p>
          </div>
        </div>
      </div>

      <details className="details-box border-t border-[rgb(var(--c-border)/0.07)]">
        <summary className="flex items-center justify-between bg-[rgb(var(--c-surface-inset)/0.35)] px-4 py-2.5 text-xs font-medium text-[rgb(var(--c-ink-muted))] transition hover:bg-[rgb(var(--c-border)/0.04)] hover:text-[rgb(var(--c-ink))]">
          <span>
            Ver todos os gastos ({groups.length}
            {groups.length !== items.length ? ` unificados · ${items.length} lançamentos` : " item(ns)"})
          </span>
          <IconChevronDown size={15} className="chevron transition-transform" />
        </summary>

        <div className="divide-y divide-[rgb(var(--c-border)/0.07)] border-t border-[rgb(var(--c-border)/0.07)]">
          {groups.length === 0 ? (
            <p className="px-4 py-4 text-xs text-[rgb(var(--c-ink-subtle))]">
              Você não tem gastos registrados para si neste mês.
            </p>
          ) : (
            groups.map((group) => {
              if (group.items.length === 1) {
                const inst = group.items[0];
                const isSplit = inst.thirdAmount > 0;
                return (
                  <div
                    key={group.key}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-[rgb(var(--c-border)/0.03)]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[rgb(var(--c-ink))]">
                        <span className="truncate font-medium">{group.label}</span>
                        {isSplit && (
                          <Badge tone="lilac">
                            Split {inst.transaction.splitMinePercent}% seu /{" "}
                            {100 - inst.transaction.splitMinePercent}%{" "}
                            {inst.transaction.person?.name ?? "terceiro"}
                          </Badge>
                        )}
                        {inst.transaction.kind === "PIX_CREDIT" && (
                          <Badge tone="lilac">Pix crédito</Badge>
                        )}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                        {inst.transaction.card?.name
                          ? `Cartão ${inst.transaction.card.name}`
                          : "Avulso"}
                        {inst.total > 1 ? ` · parcela ${inst.number}/${inst.total}` : ""}
                        {isSplit ? ` · total ${brl(inst.amount)}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <p className="tnum font-mono text-[13px] font-semibold text-[rgb(var(--c-accent))]">
                        {brl(inst.mineAmount)}
                      </p>
                      <Link
                        href={`/lancamento/${inst.transactionId}?voltar=${encodeURIComponent(redirectTo)}`}
                        className="font-mono text-[10px] text-[rgb(var(--c-ink-subtle))] transition hover:text-[rgb(var(--c-ink))]"
                        title="Editar lançamento"
                      >
                        Editar
                      </Link>
                    </div>
                  </div>
                );
              }

              // Grupo unificado (2+ compras iguais no mês)
              const cardsSummary = Array.from(group.cardNames).join(", ");
              return (
                <details key={group.key} className="details-box">
                  <summary className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-[rgb(var(--c-border)/0.03)]">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-[rgb(var(--c-ink))]">
                        <span className="truncate font-semibold">{group.label}</span>
                        <Badge tone="mint">{group.items.length}×</Badge>
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                        {group.items.length} compras unificadas · {cardsSummary}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <p className="tnum font-mono text-[13px] font-semibold text-[rgb(var(--c-accent))]">
                        {brl(group.totalMine)}
                      </p>
                      <IconChevronDown
                        size={14}
                        className="chevron text-[rgb(var(--c-ink-subtle))] transition-transform"
                      />
                    </div>
                  </summary>

                  <div className="divide-y divide-[rgb(var(--c-border)/0.05)] border-t border-[rgb(var(--c-border)/0.06)] bg-[rgb(var(--c-surface-inset)/0.4)] px-4 py-1">
                    {group.items.map((inst) => (
                      <div
                        key={inst.id}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <span className="min-w-0 truncate font-mono text-[10.5px] text-[rgb(var(--c-ink-muted))]">
                          {inst.transaction.card?.name
                            ? `Cartão ${inst.transaction.card.name}`
                            : "Avulso"}
                          {inst.total > 1 ? ` · parcela ${inst.number}/${inst.total}` : ""}
                        </span>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="tnum font-mono text-xs font-medium text-[rgb(var(--c-ink))]">
                            {brl(inst.mineAmount)}
                          </span>
                          <Link
                            href={`/lancamento/${inst.transactionId}?voltar=${encodeURIComponent(redirectTo)}`}
                            className="font-mono text-[10px] text-[rgb(var(--c-accent))] hover:underline"
                          >
                            Editar
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              );
            })
          )}
        </div>
      </details>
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

      <details className="details-box border-t border-[rgb(var(--c-border)/0.07)]">
        <summary className="flex items-center justify-between bg-[rgb(var(--c-surface-inset)/0.35)] px-4 py-2.5 text-xs font-medium text-[rgb(var(--c-ink-muted))] transition hover:bg-[rgb(var(--c-border)/0.04)] hover:text-[rgb(var(--c-ink))]">
          <span>Ver todos os gastos ({person.items.length} item(ns))</span>
          <IconChevronDown size={15} className="chevron transition-transform" />
        </summary>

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
      </details>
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
