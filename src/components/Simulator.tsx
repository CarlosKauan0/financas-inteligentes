"use client";

import { useMemo, useState } from "react";
import {
  brl,
  rankBestMonths,
  simulatePurchase,
  type ProjectionPoint,
  type Semaforo,
} from "@/lib/finance";

const STATUS_STYLE: Record<Semaforo, { bg: string; border: string; text: string; emoji: string }> = {
  green: { bg: "bg-mint/10", border: "border-mint/30", text: "text-mint", emoji: "🟢" },
  yellow: { bg: "bg-sun/10", border: "border-sun/30", text: "text-sun", emoji: "🟡" },
  red: { bg: "bg-coral/10", border: "border-coral/30", text: "text-coral", emoji: "🔴" },
};

function parseAmount(value: string): number {
  const raw = value.replace(/[^\d,.-]/g, "").trim();
  if (!raw) return 0;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function Simulator({
  month,
  projection,
  safetyMargin,
  incomeBaseline,
}: {
  month: string;
  projection: ProjectionPoint[];
  safetyMargin: number;
  incomeBaseline: number;
}) {
  const [amountInput, setAmountInput] = useState("250");
  const [installments, setInstallments] = useState(5);
  const amount = parseAmount(amountInput);

  const simulation = useMemo(
    () =>
      simulatePurchase(
        { amount, installments, month },
        projection,
        safetyMargin,
        incomeBaseline,
      ),
    [amount, installments, month, projection, safetyMargin, incomeBaseline],
  );

  const best = useMemo(
    () =>
      rankBestMonths(
        { amount, installments, month },
        projection,
        safetyMargin,
        incomeBaseline,
      ),
    [amount, installments, month, projection, safetyMargin, incomeBaseline],
  );

  const style = STATUS_STYLE[simulation.status];
  const maxFree = Math.max(...projection.map((p) => Math.abs(p.freeCash)), 1);
  const hasAmount = amount > 0;

  return (
    <div className="space-y-4 max-w-full overflow-hidden">
      <section className="panel panel-pad overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
              🧮 Calculadora “Posso gastar?”
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Considera renda, sua parte das faturas, terceiros e margem de segurança de{" "}
              {safetyMargin.toFixed(0)}%.
            </p>
          </div>
          <span className="chip">🟢 Compra segura · 🟡 atenção · 🔴 compromete</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px]">
          <label>
            <span className="label">Valor da compra (R$)</span>
            <input
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value)}
              inputMode="decimal"
              placeholder="250,00"
              className="input text-lg font-bold"
            />
          </label>
          <label>
            <span className="label">Parcelas</span>
            <input
              value={installments}
              onChange={(event) => setInstallments(Math.max(1, Math.min(48, Number(event.target.value) || 1)))}
              type="number"
              min={1}
              max={48}
              className="input text-lg font-bold"
            />
          </label>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => { setAmountInput("250"); setInstallments(1); }} className="btn-ghost btn-xs">
            R$ 250 à vista
          </button>
          <button type="button" onClick={() => { setAmountInput("250"); setInstallments(5); }} className="btn-ghost btn-xs">
            R$ 250 em 5x
          </button>
          <button type="button" onClick={() => { setAmountInput("1200"); setInstallments(10); }} className="btn-ghost btn-xs">
            R$ 1.200 em 10x
          </button>
          <button type="button" onClick={() => { setAmountInput("60"); setInstallments(1); }} className="btn-ghost btn-xs">
            R$ 60 à vista
          </button>
        </div>

        {hasAmount && (
          <>
            <div className={`mt-4 rounded-2xl border ${style.border} ${style.bg} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className={`flex items-center gap-2 text-sm font-black ${style.text}`}>
                    <span>{style.emoji}</span>
                    {simulation.statusLabel}
                  </p>
                  <p className="mt-1 max-w-lg text-[11px] leading-relaxed text-slate-400">
                    {simulation.statusMessage}
                  </p>
                </div>
                <div className="text-right">
                  <p className="stat-label">Parcela</p>
                  <p className="tnum text-xl font-black text-slate-50">{brl(simulation.monthlyAmount)}</p>
                  <p className="text-[9px] text-slate-500">{installments}x · total {brl(amount)}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-ink-950/40 px-3 py-2">
                  <p className="stat-label">Livre hoje</p>
                  <p className="tnum text-sm font-bold text-slate-100">{brl(simulation.freeNow)}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-ink-950/40 px-3 py-2">
                  <p className="stat-label">Após a compra</p>
                  <p className={`tnum text-sm font-bold ${simulation.freeAfterPurchase >= 0 ? "text-slate-100" : "text-coral"}`}>
                    {brl(simulation.freeAfterPurchase)}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-ink-950/40 px-3 py-2">
                  <p className="stat-label">Pior mês (com reserva)</p>
                  <p className={`tnum text-sm font-bold ${simulation.minFreeAfter >= 0 ? "text-mint" : "text-coral"}`}>
                    {brl(simulation.minFreeAfter)}
                  </p>
                  <p className="text-[9px] text-slate-500">{simulation.worstMonthLabel}</p>
                </div>
              </div>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl border border-white/5">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 bg-white/[0.03] px-3 py-2 text-[9px] font-bold uppercase tracking-wide text-slate-500 sm:grid-cols-[1fr_auto_auto_auto]">
                <span>Mês</span>
                <span className="text-right">Livre antes</span>
                <span className="text-right">Parcela</span>
                <span className="hidden text-right sm:block">Sobra s/ reserva</span>
              </div>
              {simulation.perMonth.map((row) => (
                <div
                  key={row.month}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-t border-white/5 px-3 py-2 text-[11px] sm:grid-cols-[1fr_auto_auto_auto]"
                >
                  <span className="text-slate-300">{row.label}</span>
                  <span className="tnum text-right text-slate-500">{brl(row.freeBefore)}</span>
                  <span className="tnum text-right text-coral">−{brl(row.installment)}</span>
                  <span className={`tnum hidden text-right font-semibold sm:block ${row.margin >= 0 ? "text-mint" : "text-coral"}`}>
                    {brl(row.margin)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {hasAmount && (
        <section className="panel panel-pad overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-100">📅 Qual o melhor mês para comprar?</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Projeção dos próximos 12 meses considerando o fim de todas as parcelas atuais.
              </p>
            </div>
            <span className="chip">Recomendação automática</span>
          </div>

          <div className="mt-3 rounded-2xl border border-lilac/25 bg-lilac/[0.07] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-lilac/90">Melhor janela</p>
            <p className="mt-0.5 text-lg font-black text-slate-50">{best.recommendation.label}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{best.reason}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip">
                Folga antes: <strong className="text-slate-200">{brl(best.recommendation.freeBefore)}</strong>
              </span>
              <span className="chip">
                Após parcelas: <strong className={best.recommendation.minFreeAfter >= 0 ? "text-mint" : "text-coral"}>
                  {brl(best.recommendation.minFreeAfter)}
                </strong>
              </span>
              {best.recommendation.endingCount > 0 && (
                <span className="chip border-mint/20 bg-mint/10 text-mint">
                  {best.recommendation.endingCount} parcelas terminam · +{brl(best.recommendation.endingRelief)}
                </span>
              )}
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Alívio de fatura futura — sua parte por mês
            </p>
            <div className="flex h-32 items-end gap-1 overflow-x-auto no-scrollbar pb-1">
              {projection.map((point) => {
                const value = point.minhaParte;
                const isBest = point.month === best.recommendation.month;
                return (
                  <div key={point.month} className="group flex h-full flex-1 min-w-[20px] flex-col items-center justify-end gap-1">
                    <span className="text-[8px] font-semibold text-slate-500 opacity-0 transition group-hover:opacity-100">
                      {brl(value)}
                    </span>
                    <div
                      className={`w-full max-w-[18px] rounded-t transition ${
                        isBest ? "bg-lilac" : "bg-lilac/30 group-hover:bg-lilac/60"
                      }`}
                      style={{ height: `${Math.max(3, (value / Math.max(...projection.map((p) => p.minhaParte), 1)) * 100)}%` }}
                      title={`${point.label}: ${brl(value)}`}
                    />
                    <span className={`text-[7px] ${isBest ? "text-lilac" : "text-slate-600"}`}>
                      {point.labelShort}
                    </span>
                  </div>
                );
              })}
            </div>
            {best.nextEndings.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {best.nextEndings.map((point) => (
                  <span key={point.month} className="chip">
                    {point.labelShort}: +{brl(point.endingRelief)} ({point.endingCount} fim)
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {best.options.slice(0, 6).map((option) => (
              <div
                key={option.month}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  option.month === best.recommendation.month
                    ? "border-lilac/30 bg-lilac/10"
                    : "border-white/5 bg-white/[0.02]"
                }`}
              >
                <span>
                  <span className="block text-[11px] font-semibold text-slate-200">{option.label}</span>
                  <span className="text-[9px] text-slate-500">
                    {option.endingCount > 0 ? `${option.endingCount} parcelas terminam` : "sem fim de parcelas"}
                  </span>
                </span>
                <span className={`tnum text-right text-[11px] font-bold ${option.status === "green" ? "text-mint" : option.status === "yellow" ? "text-sun" : "text-coral"}`}>
                  {brl(option.minFreeAfter)}
                  <span className="block text-[8px] font-medium text-slate-500">após reserva</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="panel panel-pad overflow-hidden">
        <h2 className="text-sm font-bold text-slate-100">📈 Fôlego do mês</h2>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Quanto sobra da renda após sua parte das faturas em cada mês projetado.
        </p>
        <div className="mt-3 flex h-24 items-end gap-1 overflow-x-auto no-scrollbar pb-1">
          {projection.map((point) => (
            <div key={point.month} className="flex h-full flex-1 min-w-[20px] flex-col items-center justify-end gap-1">
              <div
                className={`w-full max-w-[18px] rounded-t ${point.freeCash >= 0 ? "bg-mint/50" : "bg-coral/60"}`}
                style={{ height: `${Math.max(3, (Math.abs(point.freeCash) / maxFree) * 100)}%` }}
                title={`${point.label}: ${brl(point.freeCash)}`}
              />
              <span className="text-[7px] text-slate-600">{point.labelShort}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
