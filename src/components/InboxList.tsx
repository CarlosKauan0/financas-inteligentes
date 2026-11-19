"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, EmptyState } from "@/components/ui";
import {
  IconAdvisor,
  IconAlert,
  IconCheck,
  IconChevronDown,
  IconInbox,
  IconPlus,
} from "@/components/Icons";
import { brl } from "@/lib/finance";
import type { DuplicateHint } from "@/lib/dedup";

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
  duplicateHint: DuplicateHint | null;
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
  aiEnabled,
}: {
  initialItems: InboxItemView[];
  persons: InboxPersonView[];
  month: string;
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<InboxItemView[]>(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [checkingAi, setCheckingAi] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const suspectedCount = items.filter((item) => item.duplicateHint).length;

  async function runAiDuplicateCheck() {
    if (checkingAi || items.length === 0) return;
    setCheckingAi(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/check-duplicates", { method: "POST" });
      const data = (await res.json()) as {
        matches?: Record<string, DuplicateHint>;
        provider?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Falha ao analisar duplicidades.");
      const matches = data.matches ?? {};
      const found = Object.keys(matches).length;
      setItems((curr) =>
        curr.map((item) => ({
          ...item,
          duplicateHint: matches[item.id] ?? item.duplicateHint,
        })),
      );
      setFeedback(
        found > 0
          ? `${found} possível(is) duplicidade(s) sinalizada(s) (${data.provider === "local" ? "análise local" : `IA ${data.provider}`}). Revise cada aviso antes de ignorar.`
          : "Nenhuma duplicidade adicional encontrada na fatura atual.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao verificar duplicidades.");
    } finally {
      setCheckingAi(false);
    }
  }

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
          ? `"${tx.description}" marcada como já lançada/ignorada.`
          : `"${tx.description}" atribuída para ${payload.label}.`,
      );
      router.refresh();
    } catch (err) {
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
          {/* Toolbar: pending counter + AI duplicate check */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[rgb(var(--c-ink-subtle))]">
                {items.length} item(ns) pendente(s)
              </span>
              {suspectedCount > 0 && (
                <Badge tone="sun">{suspectedCount} possível(is) duplicata(s)</Badge>
              )}
            </div>

            {aiEnabled && (
              <button
                type="button"
                onClick={runAiDuplicateCheck}
                disabled={checkingAi}
                className="btn-ghost btn-xs"
              >
                <IconAdvisor size={13} className="text-[rgb(var(--c-accent))]" />
                <span>{checkingAi ? "Analisando com IA..." : "Verificar duplicidades com IA"}</span>
              </button>
            )}
          </div>

          {items.map((tx) => {
            const dup = tx.duplicateHint;
            return (
              <article
                key={tx.id}
                className={`panel overflow-hidden ${
                  dup ? "border-[rgb(var(--c-sun)/0.35)]" : ""
                }`}
              >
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

                  {/* Aviso inteligente de possível duplicidade (nunca apaga sozinho) */}
                  {dup && (
                    <div
                      className="mt-3.5 flex flex-col gap-2.5 border border-[rgb(var(--c-sun)/0.35)] bg-[rgb(var(--c-sun)/0.08)] p-3 sm:flex-row sm:items-center sm:justify-between"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <IconAlert
                          size={15}
                          className="mt-0.5 shrink-0 text-[rgb(var(--c-sun))]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-[rgb(var(--c-sun))]">
                              Possível duplicidade
                            </span>
                            <Badge tone="sun">
                              {dup.confidence === "high" ? "alta chance" : "parecido"}
                            </Badge>
                            {dup.via === "ai" && <Badge tone="lilac">IA</Badge>}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[rgb(var(--c-ink)/0.88)]">
                            Já existe <strong>“{dup.existingDescription}”</strong> (
                            <span className="font-mono">{brl(dup.existingAmount)}</span>
                            {dup.existingCardName ? ` · ${dup.existingCardName}` : ""} ·{" "}
                            {dup.existingOwner}) nesta fatura.
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                            {dup.reason} — se for uma segunda compra diferente, basta atribuir normalmente abaixo.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => assign(tx, { target: "ignore", label: "" })}
                        className="btn-ghost btn-xs shrink-0 border-[rgb(var(--c-sun)/0.45)] bg-[rgb(var(--c-sun)/0.14)] text-[rgb(var(--c-sun))] hover:bg-[rgb(var(--c-sun)/0.22)]"
                      >
                        Já lancei (ignorar)
                      </button>
                    </div>
                  )}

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
            );
          })}
        </section>
      )}
    </div>
  );
}
