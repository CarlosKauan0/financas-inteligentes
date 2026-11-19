import AppShell from "@/components/AppShell";
import InboxList from "@/components/InboxList";
import { getActiveMonth, getInboxData } from "@/lib/queries";
import { suggestCategory } from "@/lib/categorize";
import { aiConfigured } from "@/lib/ai";
import { findSuspectedDuplicate, type ConfirmedMonthItem } from "@/lib/dedup";
import { formatDateBR, monthLabel } from "@/lib/months";

export const dynamic = "force-dynamic";
export const metadata = { title: "Triagem" };

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const params = await searchParams;
  const [{ transactions, persons, confirmedInstallments }, activeMonth] = await Promise.all([
    getInboxData(),
    getActiveMonth(),
  ]);
  const month = params.mes ?? activeMonth;

  const confirmedItems: ConfirmedMonthItem[] = confirmedInstallments.map((inst) => ({
    id: inst.id,
    transactionId: inst.transactionId,
    description: inst.transaction.description,
    amount: inst.amount,
    cardId: inst.transaction.cardId,
    cardName: inst.transaction.card?.name ?? null,
    referenceMonth: inst.referenceMonth,
    ownerLabel:
      inst.transaction.ownership === "THIRD"
        ? inst.transaction.person?.name ?? "Terceiro"
        : inst.transaction.ownership === "SPLIT"
          ? `Você + ${inst.transaction.person?.name ?? "Terceiro"}`
          : "Você",
    categoryName: inst.transaction.category?.name ?? null,
    source: inst.transaction.source,
  }));

  const serializedItems = transactions.map((tx) => {
    const category = tx.category ?? suggestCategory(tx.description);
    const monthlyAmount =
      tx.installmentsTotal > 1
        ? Math.round((tx.amount / tx.installmentsTotal) * 100) / 100
        : tx.amount;
    const duplicateHint = findSuspectedDuplicate(
      {
        id: tx.id,
        description: tx.description,
        amount: monthlyAmount,
        cardId: tx.cardId,
        cardName: tx.card?.name ?? null,
        firstReferenceMonth: activeMonth,
        categoryName: category.name,
      },
      confirmedItems,
    );

    return {
      id: tx.id,
      description: tx.description,
      amount: tx.amount,
      kind: tx.kind,
      source: tx.source,
      purchaseDateLabel: formatDateBR(tx.purchaseDate),
      firstReferenceMonth: activeMonth,
      installmentsTotal: tx.installmentsTotal,
      cardName: tx.card?.name ?? null,
      categoryName: category.name,
      duplicateHint,
    };
  });

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="border-b border-[rgb(var(--c-border)/0.08)] pb-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[rgb(var(--c-sun))]">
            Fila de Triagem · Fatura {monthLabel(activeMonth)}
          </p>
          <h1 className="editorial-display mt-1.5 text-3xl tracking-tight text-[rgb(var(--c-ink))] sm:text-[38px]">
            De quem é esse gasto?
          </h1>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[rgb(var(--c-ink-muted))]">
            Apenas compras da fatura atual aparecem aqui. Compras parecidas com gastos já lançados recebem aviso de possível duplicidade para você decidir com segurança.
          </p>
        </header>

        <InboxList
          initialItems={serializedItems}
          persons={persons.map((p) => ({ id: p.id, name: p.name, color: p.color }))}
          month={month}
          aiEnabled={aiConfigured()}
        />
      </div>
    </AppShell>
  );
}
