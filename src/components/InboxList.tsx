"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, EmptyState } from "@/components/ui";
import { IconCheck, IconChevronDown, IconInbox, IconPlus } from "@/components/Icons";
import { brl } from "@/lib/finance";

export interface InboxItemView {
  id: string;
  description: string;
  amount: number;
  kind: string;
  source: string;
  purchaseDateLabel: string;
  firstReferenceMonth: string;
  installmentsTotal: number;
  cardName: string | null;
  categoryName: string;
}

export interface InboxPersonView {
  id: string;
  name: string;
  color: string;
}

const KIND_LABEL: Record<string, string> = {
  EXPENSE: "Compra",
  PIX_CREDIT: "Pix no crédito",
  INCOME: "Receita",
};

export default function InboxList({
  initialItems,
  persons,
  month,
}: {
  initialItems: InboxItemView[];
  persons: InboxPersonView[];
  month: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<InboxItemView[]>(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function assign(
    tx: InboxItemView,
    payload: {
      target: string;
      personId?: string;
      splitMinePercent?: number;
      label: string;
    },
  ) {
    if (busyId === tx.id) return;
    setError(null);
    setBusyId(tx.id);

    // Remoção otimista imediata da fila
    const previous = items;
    setItems((curr) => curr.filter((item) => item.id !== tx.id));

    try {
      const res = await fetch("/api/inbox/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId: tx.id,
          target: payload.target,
          personId: payload.personId,
          splitMinePercent: payload.splitMinePercent,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Não foi possível salvar a triagem.");
      }
      setFeedback(
        payload.target === "ignore"
          ? `"${tx.description}" ignorado.`
          : `"${tx.description}" atribuído para ${payload.label}.`,
      );
      router.refresh();
    } catch (err) {
      // Restaura o item na lista em caso de erro de rede
      setItems(previous);
      setError(err instanceof Error ? err.message : "Erro ao processar triagem.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className="flex items-center gap-2 border border-[rgb(var(--c-accent)/0.3)] bg-[rgb(var(--c-accent)/0.09)] px-4 py-2.5 text-xs text-[rgb(var(--c-accent))]"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <IconCheck size={14} />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div
          className="border border-[rgb(var(--c-coral)/0.3)] bg-[rgb(var(--c-coral)/0.1)] px-4 py-2.5 text-xs text-[rgb(var(--c-coral))]"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={<IconInbox size={20} />}
          title="Fila zerada"
          description="Nenhuma compra da fatura atual aguardando triagem."
          action={
            <Link href={`/despesas?mes=${month}`} className="btn-primary btn-xs">
              <IconPlus size={13} /> Lançar gasto manual
            </Link>
          }
        />
      ) : (
        <section className="space-y-3">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[rgb(var(--c-ink-subtle))]">
            {items.length} item(ns) pendente(s)
          </p>

          {items.map((tx) => (
            <article key={tx.id} className="panel overflow-hidden">
              <div className="panel-pad">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-[rgb(var(--c-ink))]">
                      {tx.description}
                    </h2>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                      <span>{KIND_LABEL[tx.kind] ?? "Gasto"}</span>
                      <span>·</span>
                      <span>{tx.cardName ?? "Avulso"}</span>
                      <span>·</span>
                      <span>{tx.purchaseDateLabel}</span>
                      <span>·</span>
                      <span>Fatura {tx.firstReferenceMonth}</span>
                      {tx.source === "OPEN_FINANCE" && <Badge tone="lilac">Open Finance</Badge>}
                    </p>
                    <p className="mt-1 text-[11px] text-[rgb(var(--c-ink-muted))]">
                      Categoria sugerida: {tx.categoryName}
                      {tx.installmentsTotal > 1 ? ` · ${tx.installmentsTotal}x` : ""}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="tnum font-mono text-lg font-semibold text-[rgb(var(--c-ink))]">
                      {brl(tx.amount)}
                    </p>
                    <p className="font-mono text-[9.5px] text-[rgb(var(--c-ink-subtle))]">
                      {tx.installmentsTotal > 1
                        ? `${tx.installmentsTotal}x de ${brl(tx.amount / tx.installmentsTotal)}`
                        : "à vista"}
                    </p>
                  </div>
                </div>

                <p className="mt-4 stat-label">Atribuir para</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyId === tx.id}
                    onClick={() => assign(tx, { target: "me", label: "Você" })}
                    className="btn-primary btn-xs"
                  >
                    Meu
                  </button>
                  {persons.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      disabled={busyId === tx.id}
                      onClick={() => assign(tx, { target: person.id, label: person.name })}
                      className="btn-ghost btn-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: person.color }}
                      />
                      {person.name}
                    </button>
                  ))}
                </div>

                {persons.length > 0 && (
                  <details className="details-box mt-3">
                    <summary
                      className="flex items-center justify-between border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] px-3 py-2 text-xs text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <span>Dividir com alguém (split)</span>
                      <IconChevronDown size={13} className="chevron transition-transform" />
                    </summary>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const fd = new FormData(event.currentTarget);
                        const personId = String(fd.get("personId") || "");
                        const pct = Number(fd.get("splitMinePercent") || 50);
                        const personName =
                          persons.find((p) => p.id === personId)?.name ?? "Terceiro";
                        assign(tx, {
                          target: "split",
                          personId,
                          splitMinePercent: pct,
                          label: `Split (${pct}% seu / ${personName})`,
                        });
                      }}
                      className="mt-2 grid grid-cols-2 gap-2 border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3 sm:grid-cols-3"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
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
                        <button type="submit" className="btn-primary btn-xs w-full">
                          Aplicar divisão
                        </button>
                      </div>
                    </form>
                  </details>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-[rgb(var(--c-border)/0.07)] pt-2.5">
                  <Link
                    href={`/lancamento/${tx.id}?voltar=/inbox`}
                    className="font-mono text-[10.5px] font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]"
                  >
                    Editar detalhes
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === tx.id}
                    onClick={() => assign(tx, { target: "ignore", label: "" })}
                    className="font-mono text-[10.5px] font-medium text-[rgb(var(--c-ink-subtle))] transition hover:text-[rgb(var(--c-coral))]"
                  >
                    Ignorar
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

