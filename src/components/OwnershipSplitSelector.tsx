"use client";

import { useState } from "react";

export function OwnershipSplitSelector({
  persons,
  initialPersonId = "none",
  initialOwnership = "MINE",
  initialSplitPercent = 50,
}: {
  persons: { id: string; name: string; emoji?: string }[];
  initialPersonId?: string;
  initialOwnership?: string;
  initialSplitPercent?: number;
}) {
  const [personId, setPersonId] = useState(initialPersonId);
  const [ownershipMode, setOwnershipMode] = useState<"MINE" | "THIRD" | "SPLIT">(
    initialPersonId && initialPersonId !== "none"
      ? initialOwnership === "SPLIT"
        ? "SPLIT"
        : initialOwnership === "MINE"
        ? "MINE"
        : "THIRD"
      : "MINE",
  );
  const [splitPercent, setSplitPercent] = useState<number>(initialSplitPercent || 50);

  const selectedPerson = persons.find((p) => p.id === personId);

  function handlePersonChange(newPersonId: string) {
    setPersonId(newPersonId);
    if (newPersonId === "none") {
      setOwnershipMode("MINE");
    } else if (ownershipMode === "MINE") {
      setOwnershipMode("THIRD");
    }
  }

  const effectiveOwnership =
    personId === "none" ? "MINE" : ownershipMode;

  const effectiveSplitPercent =
    effectiveOwnership === "MINE"
      ? 100
      : effectiveOwnership === "THIRD"
      ? 0
      : splitPercent;

  return (
    <div className="space-y-3 col-span-2">
      {/* Hidden inputs para submissão no FormData */}
      <input type="hidden" name="ownership" value={effectiveOwnership} />
      <input type="hidden" name="splitMinePercent" value={effectiveSplitPercent} />
      <input type="hidden" name="personId" value={personId} />

      <div>
        <label className="block">
          <span className="label">Responsável pelo gasto / Cobrança</span>
          <select
            value={personId}
            onChange={(e) => handlePersonChange(e.target.value)}
            className="select"
          >
            <option value="none">🙋‍♂️ 100% Minha despesa (não cobrar ninguém)</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.emoji ?? "🟢"} Cobrar de {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {personId !== "none" && selectedPerson && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3 animate-fade-up">
          <div>
            <span className="label">Como será a divisão com {selectedPerson.name}?</span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setOwnershipMode("THIRD")}
                className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold transition ${
                  ownershipMode === "THIRD"
                    ? "border-mint/50 bg-mint/15 text-mint"
                    : "border-white/10 bg-white/[0.02] text-slate-400 hover:text-slate-200"
                }`}
              >
                👥 100% {selectedPerson.name}
                <span className="block text-[9px] font-normal opacity-80 mt-0.5">
                  Reembolso integral
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOwnershipMode("SPLIT")}
                className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold transition ${
                  ownershipMode === "SPLIT"
                    ? "border-lilac/50 bg-lilac/20 text-lilac"
                    : "border-white/10 bg-white/[0.02] text-slate-400 hover:text-slate-200"
                }`}
              >
                ⚖️ Dividir (Split)
                <span className="block text-[9px] font-normal opacity-80 mt-0.5">
                  Você e {selectedPerson.name}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOwnershipMode("MINE")}
                className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold transition ${
                  ownershipMode === "MINE"
                    ? "border-sun/50 bg-sun/15 text-sun"
                    : "border-white/10 bg-white/[0.02] text-slate-400 hover:text-slate-200"
                }`}
              >
                🙋‍♂️ 100% Meu
                <span className="block text-[9px] font-normal opacity-80 mt-0.5">
                  Só referenciar pessoa
                </span>
              </button>
            </div>
          </div>

          {ownershipMode === "SPLIT" && (
            <div className="rounded-lg border border-lilac/20 bg-lilac/[0.05] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Quanto você vai pagar?</span>
                <span className="tnum font-bold text-mint">{splitPercent}% (sua parte)</span>
              </div>

              <input
                type="range"
                min={1}
                max={99}
                step={1}
                value={splitPercent}
                onChange={(e) => setSplitPercent(Number(e.target.value))}
                className="w-full accent-mint h-2 rounded-lg cursor-pointer bg-white/10"
              />

              <div className="flex items-center justify-between gap-1 text-[10px]">
                <div className="flex gap-1.5">
                  {[25, 50, 70].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSplitPercent(preset)}
                      className={`px-2 py-0.5 rounded border text-[10px] transition ${
                        splitPercent === preset
                          ? "border-mint bg-mint/20 text-mint font-bold"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
                <div className="text-slate-400 text-right">
                  {selectedPerson.name} pagará: <strong className="text-slate-200">{100 - splitPercent}%</strong>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 pt-1 border-t border-white/5">
                💡 O valor do lançamento será dividido automaticamente nessa proporção mês a mês.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

