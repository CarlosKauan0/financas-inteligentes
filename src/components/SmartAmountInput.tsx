"use client";

import { useId, useState } from "react";
import { brl } from "@/lib/finance";
import { addMonths, monthLabel } from "@/lib/months";

export function SmartAmountInput({
  initialAmount = 0,
  initialInstallments = 1,
  currentMonth,
  className = "",
}: {
  initialAmount?: number;
  initialInstallments?: number;
  currentMonth: string;
  className?: string;
}) {
  const id = useId();
  const [mode, setMode] = useState<"installment" | "total">("total");

  // Estado do modo Parcela
  const initialInstallmentVal =
    initialInstallments > 0
      ? (initialAmount / initialInstallments).toFixed(2).replace(".", ",")
      : "";
  const [installmentVal, setInstallmentVal] = useState(initialInstallmentVal);
  const [installmentsCount, setInstallmentsCount] = useState(Math.max(1, initialInstallments));
  const [currentInst, setCurrentInst] = useState(1);

  // Estado do modo Total
  const [totalVal, setTotalVal] = useState(
    initialAmount > 0 ? initialAmount.toFixed(2).replace(".", ",") : "",
  );

  function parseNum(str: string): number {
    const raw = str.replace(/[^\d,.-]/g, "").trim();
    if (!raw) return 0;
    const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
    const n = Number(normalized);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }

  // Cálculos dinâmicos
  const instNum = parseNum(installmentVal);
  const calculatedTotal = Math.round(instNum * installmentsCount * 100) / 100;
  const shiftedStartMonth =
    currentInst > 1
      ? addMonths(currentMonth, -(currentInst - 1))
      : currentMonth;

  const totalNum = parseNum(totalVal);
  const calculatedPerInst =
    installmentsCount > 0 ? Math.round((totalNum / installmentsCount) * 100) / 100 : 0;

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Seletor de Modo */}
      <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
        <span className="text-[11px] font-semibold text-slate-400">
          Como está o valor na sua fatura?
        </span>
        <div className="flex rounded-lg border border-white/10 bg-black/30 p-0.5">
          <button
            type="button"
            onClick={() => setMode("installment")}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
              mode === "installment"
                ? "bg-mint/20 text-mint shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            🧾 Valor da Parcela
          </button>
          <button
            type="button"
            onClick={() => setMode("total")}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
              mode === "total"
                ? "bg-mint/20 text-mint shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            💵 Valor Total
          </button>
        </div>
      </div>

      <input type="hidden" name="amountMode" value={mode} />

      {mode === "installment" ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* Campo: Valor de cada parcela */}
            <div>
              <label htmlFor={`${id}-instVal`} className="label">
                Valor da parcela (R$)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs text-slate-500">R$</span>
                <input
                  id={`${id}-instVal`}
                  name="installmentAmount"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="Ex: 65,10"
                  value={installmentVal}
                  onChange={(e) => setInstallmentVal(e.target.value)}
                  className="input pl-9 font-mono"
                />
              </div>
            </div>

            {/* Campo: Total de parcelas */}
            <div>
              <label htmlFor={`${id}-instTot`} className="label">
                Total de parcelas
              </label>
              <input
                id={`${id}-instTot`}
                name="installments"
                type="number"
                min={1}
                max={48}
                value={installmentsCount}
                onChange={(e) => setInstallmentsCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="input font-mono"
                required
              />
            </div>

            {/* Campo: Parcela atual na fatura */}
            <div>
              <label htmlFor={`${id}-curInst`} className="label">
                Parcela atual deste mês
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id={`${id}-curInst`}
                  name="currentInstallment"
                  type="number"
                  min={1}
                  max={installmentsCount}
                  value={currentInst}
                  onChange={(e) =>
                    setCurrentInst(
                      Math.min(installmentsCount, Math.max(1, parseInt(e.target.value, 10) || 1)),
                    )
                  }
                  className="input font-mono"
                />
                <span className="text-[11px] text-slate-500 whitespace-nowrap">
                  de {installmentsCount}
                </span>
              </div>
            </div>
          </div>

          {/* Hidden inputs: envia o mês base; o servidor aplica o deslocamento (currentInst - 1) uma única vez */}
          <input type="hidden" name="amount" value={calculatedTotal} />
          <input type="hidden" name="month" value={currentMonth} />

          {/* Feedback visual dinâmico com o cálculo */}
          {instNum > 0 && (
            <div className="rounded-xl border border-mint/20 bg-mint/[0.06] p-2.5 text-[11px] text-mint flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <span>💡</span>
                <span>
                  Total calculado: <strong>{brl(calculatedTotal)}</strong> ({installmentsCount}x de{" "}
                  {brl(instNum)})
                </span>
              </span>
              <span className="text-slate-400 text-[10px]">
                {currentInst > 1
                  ? `Parcela ${currentInst} cai em ${monthLabel(currentMonth)} (1ª foi em ${monthLabel(shiftedStartMonth)})`
                  : `Inicia em ${monthLabel(currentMonth)}`}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-totalVal`} className="label">
                Valor total (R$)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs text-slate-500">R$</span>
                <input
                  id={`${id}-totalVal`}
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="Ex: 651,00"
                  value={totalVal}
                  onChange={(e) => setTotalVal(e.target.value)}
                  className="input pl-9 font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor={`${id}-totInst`} className="label">
                Parcelas
              </label>
              <input
                id={`${id}-totInst`}
                name="installments"
                type="number"
                min={1}
                max={48}
                value={installmentsCount}
                onChange={(e) => setInstallmentsCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="input font-mono"
                required
              />
            </div>
          </div>

          <input type="hidden" name="month" value={currentMonth} />

          {installmentsCount > 1 && totalNum > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2.5 text-[11px] text-slate-300 flex items-center gap-2">
              <span>🧾</span>
              <span>
                Ficará em {installmentsCount}x de <strong>{brl(calculatedPerInst)}</strong> por mês a partir de {monthLabel(currentMonth)}.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

