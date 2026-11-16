"use client";

import { useState } from "react";

export default function AiInsightsPanel({
  month,
  hasKey,
}: {
  month: string;
  hasKey: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const [source, setSource] = useState<"ai" | "fallback" | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      });
      if (!response.ok) throw new Error("Falha ao gerar análise");
      const payload = (await response.json()) as {
        text: string;
        source: "ai" | "fallback";
      };
      setText(payload.text);
      setSource(payload.source);
    } catch {
      setError("Não foi possível gerar a análise agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel panel-pad">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-100">✨ Consultor financeiro de IA</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Análise ativa dos seus números para risco de terceiros, vazamentos e próximos passos.
          </p>
        </div>
        <span className={`chip ${hasKey ? "border-mint/20 bg-mint/10 text-mint" : ""}`}>
          {hasKey ? "IA conectada" : "modo heurístico local"}
        </span>
      </div>

      <button type="button" onClick={generate} disabled={loading} className="btn-primary mt-3 w-full sm:w-auto">
        {loading ? "Analisando seus dados..." : "Gerar análise do mês"}
      </button>

      {!hasKey && (
        <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
          Configure <code className="text-slate-400">GEMINI_API_KEY</code> ou{" "}
          <code className="text-slate-400">OPENAI_API_KEY</code> no <code className="text-slate-400">.env</code>{" "}
          para respostas personalizadas por LLM. Sem chave, o app usa o motor de heurísticas local.
        </p>
      )}

      {error && (
        <p className="mt-3 rounded-xl border border-coral/20 bg-coral/10 px-3 py-2 text-[11px] text-coral">
          {error}
        </p>
      )}

      {text && (
        <div className="mt-3 rounded-2xl border border-white/10 bg-ink-950/50 p-3.5">
          <p className="mb-2 text-[9px] font-bold uppercase tracking-wide text-slate-500">
            {source === "ai" ? "Análise gerada por IA" : "Análise local (heurísticas)"}
          </p>
          <div className="whitespace-pre-line text-[12px] leading-relaxed text-slate-300">{text}</div>
        </div>
      )}
    </section>
  );
}
