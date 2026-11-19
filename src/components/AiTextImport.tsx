"use client";

import { useState } from "react";
import type { ParsedEntry } from "@/lib/import-types";

type Card = { id: string; name: string };
type Person = { id: string; name: string };

const KIND_LABEL: Record<string, string> = {
  EXPENSE: "💸 Despesa",
  PIX_CREDIT: "💙 Pix crédito",
  INCOME: "💰 Receita",
};

const OWNERSHIP_LABEL: Record<string, string> = {
  MINE: "Minha",
  THIRD: "Terceiro",
  SPLIT: "Split",
};

function brl(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function AiTextImport({
  month,
  cards,
  persons,
}: {
  month: string;
  cards: Card[];
  persons: Person[];
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [step, setStep] = useState<"idle" | "parsing" | "preview" | "importing" | "done">("idle");
  const [entries, setEntries] = useState<ParsedEntry[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; errors: string[] } | null>(null);

  // Mapas para o usuário ajustar
  const [cardAssign, setCardAssign] = useState<Record<number, string>>({});
  const [personAssign, setPersonAssign] = useState<Record<number, string>>({});

  async function handleParse() {
    if (!text.trim()) return;
    setStep("parsing");
    setError(null);
    try {
      const res = await fetch("/api/ai/import-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Erro ao analisar texto.");
      const e: ParsedEntry[] = data.entries;
      setEntries(e);
      setSelected(e.map(() => true));
      // pré-preenche cartões e pessoas pelo hint
      const ca: Record<number, string> = {};
      const pa: Record<number, string> = {};
      e.forEach((entry, i) => {
        if (entry.cardHint) {
          const hint = entry.cardHint.toLowerCase();
          const match = cards.find(
            (c) => c.name.toLowerCase().includes(hint) || hint.includes(c.name.toLowerCase()),
          );
          if (match) ca[i] = match.id;
        }
        if (entry.personName) {
          const pName = entry.personName.toUpperCase();
          const match = persons.find(
            (p) => p.name.toUpperCase() === pName || pName.includes(p.name.toUpperCase()),
          );
          if (match) pa[i] = match.id;
        }
      });
      setCardAssign(ca);
      setPersonAssign(pa);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido.");
      setStep("idle");
    }
  }

  async function handleImport() {
    setStep("importing");
    setError(null);
    const toImport = entries.filter((_, i) => selected[i]);
    if (toImport.length === 0) {
      setStep("preview");
      return;
    }

    // Monta os mapas de cartão e pessoa pelo id
    const cardMap: Record<string, string> = {};
    cards.forEach((c) => { cardMap[c.name.toLowerCase()] = c.id; });
    const personMap: Record<string, string> = {};
    persons.forEach((p) => { personMap[p.name.toUpperCase()] = p.id; });

    // Aplica as seleções manuais do usuário (respeitando limpeza explícita para "none")
    const finalEntries = entries
      .map((entry, globalIdx) => ({ entry, globalIdx }))
      .filter(({ globalIdx }) => selected[globalIdx])
      .map(({ entry, globalIdx }) => {
        const assignedCard = cardAssign[globalIdx];
        const assignedPerson = personAssign[globalIdx];
        const cardHint =
          assignedCard === undefined
            ? entry.cardHint
            : assignedCard === "none"
            ? null
            : (cards.find((c) => c.id === assignedCard)?.name ?? null);
        const personName =
          assignedPerson === undefined
            ? entry.personName
            : assignedPerson === "none"
            ? null
            : (persons.find((p) => p.id === assignedPerson)?.name ?? null);
        return {
          ...entry,
          cardHint,
          personName,
          ownership: !personName ? ("MINE" as const) : entry.ownership,
        };
      });

    try {
      const res = await fetch("/api/ai/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: finalEntries, month, cardMap, personMap }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Erro ao importar.");
      setResult({ created: data.created, errors: data.errors ?? [] });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido.");
      setStep("preview");
    }
  }

  function handleReset() {
    setText("");
    setEntries([]);
    setSelected([]);
    setStep("idle");
    setError(null);
    setResult(null);
    setCardAssign({});
    setPersonAssign({});
  }

  return (
    <section className="panel overflow-hidden border-mint/25 bg-gradient-to-r from-mint/[0.04] to-transparent">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3.5 sm:px-5 transition hover:bg-white/[0.02]"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3 text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mint/15 text-lg shadow-inner">
            🤖
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-100">
                Importar com IA (colar bloco de notas)
              </span>
              <span className="rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[9px] font-semibold text-mint">
                Recomendado ✨
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Cole sua lista de gastos e a IA preenche despesas, faturas e cobranças de terceiros automaticamente.
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[11px] font-bold text-mint pl-2">
          {open ? "▲ Fechar" : "▼ Abrir"}
        </span>
      </button>

      {open && (
        <div className="border-t border-white/5 px-4 py-4 sm:px-5">
          {/* ── STEP: idle / paste ── */}
          {(step === "idle" || step === "parsing") && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  Cole seu bloco de notas abaixo. A IA identifica cartões (Nubank, PicPay, Renner), cobranças (Junior, Mãe...) e parcelas:
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (navigator?.clipboard?.readText) {
                        const clip = await navigator.clipboard.readText();
                        if (clip) setText(clip);
                      }
                    } catch {
                      // clipboard permission denied
                    }
                  }}
                  className="btn-ghost btn-xs shrink-0 text-mint"
                >
                  📋 Colar do clipboard
                </button>
              </div>
              <textarea
                className="input min-h-[200px] resize-y font-mono text-[11px]"
                placeholder={"💰 VALORES A RECEBER\n🟢 JUNIOR:\n* pix no crédito (2 de 2): R$ 37,50\n...\n\n💸 DESPESAS A PAGAR\n🔴 NUBANK (Total Fatura: R$ 491,82)\n* Plano (6 de 12): R$ 20,00\n..."}
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={step === "parsing"}
              />
              {error && (
                <p className="rounded-xl border border-coral/25 bg-coral/10 px-3 py-2 text-[11px] text-coral">
                  ❌ {error}
                </p>
              )}
              <button
                type="button"
                onClick={handleParse}
                disabled={step === "parsing" || !text.trim()}
                className="btn-primary w-full shadow-lg shadow-mint/10"
              >
                {step === "parsing" ? "⏳ Analisando com IA..." : "✨ Analisar texto e extrair lançamentos"}
              </button>
            </div>
          )}

          {/* ── STEP: preview ── */}
          {(step === "preview" || step === "importing") && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  <strong className="text-slate-200">{entries.length} lançamentos</strong> detectados.
                  Desmarque os que não quer importar e ajuste cartão/pessoa se necessário.
                </p>
                <button type="button" onClick={handleReset} className="btn-ghost btn-xs shrink-0">
                  ← Voltar
                </button>
              </div>

              {/* Selecionar / Desmarcar todos */}
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-ghost btn-xs"
                  onClick={() => setSelected(entries.map(() => true))}
                >
                  Marcar todos
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-xs"
                  onClick={() => setSelected(entries.map(() => false))}
                >
                  Desmarcar todos
                </button>
                <span className="ml-auto text-[10px] text-slate-500">
                  {selected.filter(Boolean).length} selecionados
                </span>
              </div>

              <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                {entries.map((entry, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border px-3 py-2.5 transition ${
                      selected[i]
                        ? "border-white/10 bg-white/[0.03]"
                        : "border-white/5 bg-white/[0.01] opacity-40"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {/* Checkbox */}
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 accent-mint"
                        checked={selected[i]}
                        onChange={(e) => {
                          const copy = [...selected];
                          copy[i] = e.target.checked;
                          setSelected(copy);
                        }}
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {/* Descrição + valor */}
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[12px] font-semibold text-slate-100">
                            {entry.description}
                            {entry.installmentsTotal && entry.installmentsTotal > 1
                              ? ` (${entry.installmentNumber ?? "?"} de ${entry.installmentsTotal})`
                              : ""}
                          </span>
                          <span className="tnum text-[13px] font-bold text-slate-50">
                            {brl(entry.amount)}
                          </span>
                        </div>

                        {/* Badges */}
                        <div className="flex flex-wrap gap-1 text-[9px]">
                          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-slate-400">
                            {KIND_LABEL[entry.kind] ?? entry.kind}
                          </span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-slate-400">
                            {OWNERSHIP_LABEL[entry.ownership ?? "MINE"]}
                            {entry.ownership === "SPLIT" ? ` ${entry.splitMinePercent}% meu` : ""}
                          </span>
                          {entry.deferredToNext && (
                            <span className="rounded-full border border-sun/25 bg-sun/10 px-2 py-0.5 text-sun">
                              ⏳ só no próx.
                            </span>
                          )}
                        </div>

                        {/* Cartão */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <span className="label mb-0.5 block">Cartão</span>
                            <select
                              className="select text-[11px] py-1"
                              value={cardAssign[i] ?? "none"}
                              onChange={(e) => setCardAssign({ ...cardAssign, [i]: e.target.value })}
                              disabled={step === "importing"}
                            >
                              <option value="none">
                                {entry.cardHint ? `Avulso (hint: ${entry.cardHint})` : "Avulso"}
                              </option>
                              {cards.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Pessoa */}
                          <div>
                            <span className="label mb-0.5 block">Pessoa</span>
                            <select
                              className="select text-[11px] py-1"
                              value={personAssign[i] ?? "none"}
                              onChange={(e) => setPersonAssign({ ...personAssign, [i]: e.target.value })}
                              disabled={step === "importing"}
                            >
                              <option value="none">
                                {entry.personName ? `Criar/buscar: ${entry.personName}` : "Nenhuma"}
                              </option>
                              {persons.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {error && (
                <p className="rounded-xl border border-coral/25 bg-coral/10 px-3 py-2 text-[11px] text-coral">
                  ❌ {error}
                </p>
              )}

              <button
                type="button"
                onClick={handleImport}
                disabled={step === "importing" || selected.filter(Boolean).length === 0}
                className="btn-primary w-full"
              >
                {step === "importing"
                  ? "⏳ Salvando lançamentos..."
                  : `💾 Salvar ${selected.filter(Boolean).length} lançamento(s)`}
              </button>
            </div>
          )}

          {/* ── STEP: done ── */}
          {step === "done" && result && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-3 text-[12px] text-mint">
                ✅ {result.created} lançamento(s) criado(s) com sucesso!
              </div>
              {result.errors.length > 0 && (
                <div className="rounded-xl border border-coral/25 bg-coral/10 px-3 py-2 text-[11px] text-coral space-y-1">
                  <p className="font-semibold">⚠️ {result.errors.length} erro(s):</p>
                  {result.errors.map((e, i) => (
                    <p key={i} className="text-[10px]">
                      {e}
                    </p>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn-ghost flex-1"
                >
                  ← Importar mais
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="btn-primary flex-1"
                >
                  🔄 Atualizar página
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

