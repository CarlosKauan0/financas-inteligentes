"use client";

import { useState } from "react";

export default function PluggyPanel({ configured }: { configured: boolean }) {
  const [itemId, setItemId] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<"token" | "sync" | null>(null);

  async function getToken() {
    setLoading("token");
    setMessage(null);
    setToken(null);
    try {
      const response = await fetch("/api/pluggy/connect-token", { method: "POST" });
      const payload = (await response.json()) as { accessToken?: string; error?: string };
      if (!response.ok || !payload.accessToken) throw new Error(payload.error ?? "Falha");
      setToken(payload.accessToken);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao gerar token.");
    } finally {
      setLoading(null);
    }
  }

  async function sync() {
    setLoading("sync");
    setMessage(null);
    try {
      const response = await fetch("/api/pluggy/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const payload = (await response.json()) as {
        created?: number;
        skipped?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Falha na sincronização");
      setMessage(`✅ ${payload.created ?? 0} transação(ões) importada(s), ${payload.skipped ?? 0} já existente(s).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao sincronizar.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${configured ? "border-mint/20 bg-mint/10 text-mint" : "border-sun/20 bg-sun/10 text-sun"}`}>
          {configured ? "Credenciais configuradas" : "Credenciais ausentes"}
        </span>
        <span className="text-[10px] text-slate-500">
          {configured
            ? "PLUGGY_CLIENT_ID / PLUGGY_CLIENT_SECRET detectados."
            : "Preencha PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET no .env para ativar."}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={getToken} disabled={!configured || loading !== null} className="btn-ghost btn-xs">
          {loading === "token" ? "Gerando..." : "1. Gerar connect token"}
        </button>
        <input
          value={itemId}
          onChange={(event) => setItemId(event.target.value)}
          placeholder="Item ID do Pluggy"
          className="input max-w-[240px] py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={sync}
          disabled={!configured || !itemId || loading !== null}
          className="btn-primary btn-xs"
        >
          {loading === "sync" ? "Sincronizando..." : "2. Sincronizar transações"}
        </button>
      </div>

      {token && (
        <div className="rounded-xl border border-white/10 bg-ink-950/60 p-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">
            Connect token (use no Pluggy Widget)
          </p>
          <code className="mt-1 block break-all text-[10px] text-mint">{token}</code>
        </div>
      )}

      {message && (
        <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-300">
          {message}
        </p>
      )}

      <p className="text-[10px] leading-relaxed text-slate-600">
        Webhook: <code className="text-slate-400">POST /api/webhooks/pluggy</code> com header{" "}
        <code className="text-slate-400">x-webhook-secret</code> ={" "}
        <code className="text-slate-400">PLUGGY_WEBHOOK_SECRET</code>. Novas transações entram como{" "}
        <strong className="text-slate-400">PENDING_TRIAGE</strong> na fila.
      </p>
    </div>
  );
}
