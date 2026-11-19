import AppShell from "@/components/AppShell";
import InboxList from "@/components/InboxList";
import { getActiveMonth, getInboxData } from "@/lib/queries";
import { suggestCategory } from "@/lib/categorize";
import { formatDateBR, monthLabel } from "@/lib/months";

export const dynamic = "force-dynamic";
export const metadata = { title: "Triagem" };

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const params = await searchParams;
  const [{ transactions, persons }, activeMonth] = await Promise.all([
    getInboxData(),
    getActiveMonth(),
  ]);
  const month = params.mes ?? activeMonth;

  const serializedItems = transactions.map((tx) => {
    const category = tx.category ?? suggestCategory(tx.description);
    return {
      id: tx.id,
      description: tx.description,
      amount: tx.amount,
      kind: tx.kind,
      source: tx.source,
      purchaseDateLabel: formatDateBR(tx.purchaseDate),
      firstReferenceMonth: tx.firstReferenceMonth,
      installmentsTotal: tx.installmentsTotal,
      cardName: tx.card?.name ?? null,
      categoryName: category.name,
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
            Apenas compras da fatura atual aparecem aqui. Um toque atribui a despesa e remove da fila na hora.
          </p>
        </header>

        <InboxList
          initialItems={serializedItems}
          persons={persons.map((p) => ({ id: p.id, name: p.name, color: p.color }))}
          month={month}
        />
      </div>
    </AppShell>
  );
}
