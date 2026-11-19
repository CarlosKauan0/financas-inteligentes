"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { disconnectPluggyAction } from "@/lib/actions";
import { formatDateTimeBR } from "@/lib/months";
import { SubmitButton } from "@/components/forms";

export type PluggyConnectionView = {
  id: string;
  itemId: string;
  connectorName: string | null;
  status: string;
  lastSyncAt: string | null;
};

type PluggyConnectInstance = { init: () => void };

type PluggyWindow = Window & {
  PluggyConnect?: new (options: Record<string, unknown>) => PluggyConnectInstance;
};

export default function PluggyPanel({
  configured,
  connections = [],
}: {
  configured: boolean;
  connections?: PluggyConnectionView[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<"connect" | "sync" | null>(null);
  const syncingRef = useRef(false);

  async function syncItem(itemId: string, connectorName?: string) {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setLoading("sync");
    setError(null);
    try {
      const response = await fetch("/api/pluggy/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, connectorName }),
      });
      const payload = (await response.json()) as {
        created?: number;
        skipped?: number;
        accounts?: number;
        cards?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Falha na sincronização");
      setMessage(
        `✅ ${payload.created ?? 0} nova(s) transação(ões) enviada(s) para a triagem, ${payload.skipped ?? 0} já existente(s).`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao sincronizar.");
    } finally {
      syncingRef.current = false;
      setLoading(null);
    }
  }

  async function connectBank() {
    if (!configured) return;
    setLoading("connect");
    setError(null);
    setMessage("Iniciando conexão segura com seu banco...");
    try {
      const response = await fetch("/api/pluggy/connect-token", { method: "POST" });
      const payload = (await response.json()) as { accessToken?: string; error?: string };
      if (!response.ok || !payload.accessToken) {
        throw new Error(payload.error ?? "Não foi possível gerar a sessão bancária.");
      }

      if (!(window as PluggyWindow).PluggyConnect) {
        setMessage("Carregando ambiente seguro do Open Finance...");
        const sdkUrls = [
          "https://cdn.pluggy.ai/pluggy-connect/v2.11.0/pluggy-connect.js",
          "https://cdn.pluggy.ai/pluggy-connect/v2.8.2/pluggy-connect.js",
          "https://cdn.pluggy.ai/pluggy-connect/v2.5.0/pluggy-connect.js",
        ];
        let loaded = false;
        for (const src of sdkUrls) {
          try {
            await new Promise<void>((resolve, reject) => {
              const script = document.createElement("script");
              script.src = src;
              script.async = true;
              script.onload = () => resolve();
              script.onerror = () => {
                script.remove();
                reject(new Error(`Falha ao carregar ${src}`));
              };
              document.body.appendChild(script);
            });
            if ((window as PluggyWindow).PluggyConnect) {
              loaded = true;
              break;
            }
          } catch {
            // Tenta a próxima versão estável no CDN da Pluggy
          }
        }
        if (!loaded) {
          throw new Error("Falha ao carregar o widget do Open Finance. Verifique sua conexão.");
        }
      }

      setMessage("Abrindo janela de seleção de bancos...");
      const PluggyConnect = (window as PluggyWindow).PluggyConnect;
      if (!PluggyConnect) throw new Error("Widget do Open Finance indisponível.");

      const pluggy = new PluggyConnect({
        connectToken: payload.accessToken,
        includeSandbox: true,
        onSuccess: async (itemData: {
          item?: { id?: string; connector?: { name?: string } };
        }) => {
          const itemId = itemData.item?.id;
          const bankName = itemData.item?.connector?.name || "Banco";
          if (itemId) {
            setMessage(`✅ ${bankName} conectado! Sincronizando lançamentos do cartão...`);
            await syncItem(itemId, bankName);
          }
        },
        onError: (err: { message?: string }) => {
          setError(`Erro na conexão: ${err?.message || "Conexão cancelada ou expirada."}`);
          setLoading(null);
        },
        onClose: () => setLoading(null),
      });

      pluggy.init();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao conectar banco.");
      setLoading(null);
    }
  }

  async function syncAll() {
    setLoading("sync");
    setError(null);
    try {
      const response = await fetch("/api/pluggy/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json()) as {
        created?: number;
        skipped?: number;
        accounts?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Falha na sincronização");
      setMessage(
        `✅ ${payload.created ?? 0} nova(s) transação(ões) enviada(s) para a triagem, ${payload.skipped ?? 0} já existente(s).`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao sincronizar.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`chip ${
            configured ? "border-mint/20 bg-mint/10 text-mint" : "border-sun/20 bg-sun/10 text-sun"
          }`}
        >
          {configured ? "Open Finance ativo" : "Credenciais ausentes"}
        </span>
        <span className="text-[10px] text-slate-500">
          {configured
            ? "Conecte seus bancos dentro do app, sem passar pelo painel do Pluggy."
            : "Preencha PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET para conectar bancos."}
        </span>
      </div>

      <div className="rounded-2xl border border-mint/20 bg-gradient-to-r from-mint/[0.08] to-mint/[0.02] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-100">
              🏦 Conectar banco / cartão
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Nubank, PicPay, Renner, Inter ou qualquer banco suportado pelo Open Finance.
            </p>
          </div>
          <button
            type="button"
            onClick={connectBank}
            disabled={!configured || loading !== null}
            className="btn-primary whitespace-nowrap px-4 py-2.5 text-xs font-bold shadow-lg shadow-mint/10"
          >
            {loading === "connect" ? "Carregando..." : "➕ Conectar meu banco"}
          </button>
        </div>

        {connections.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-white/5 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Conexões ({connections.length})
              </span>
              <button
                type="button"
                onClick={syncAll}
                disabled={loading !== null}
                className="btn-ghost btn-xs text-mint hover:bg-mint/10"
              >
                {loading === "sync" ? "Sincronizando..." : "🔄 Sincronizar agora"}
              </button>
            </div>
            {connections.map((connection) => (
              <div
                key={connection.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-slate-200">
                    {connection.connectorName || "Conexão bancária"}
                  </p>
                  <p className="font-mono text-[10px] text-slate-500">
                    {connection.itemId.slice(0, 14)}… ·{" "}
                    {connection.lastSyncAt
                      ? `sincronizado ${formatDateTimeBR(connection.lastSyncAt)}`
                      : "nunca sincronizado"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => syncItem(connection.itemId)}
                    disabled={loading !== null}
                    className="btn-ghost btn-xs"
                  >
                    Sincronizar
                  </button>
                  <form action={disconnectPluggyAction}>
                    <input type="hidden" name="id" value={connection.id} />
                    <SubmitButton
                      className="btn-ghost btn-xs text-coral hover:bg-coral/10"
                      pendingLabel="Removendo..."
                      confirm="Desconectar esta conta bancária? A conexão também será revogada na Pluggy."
                    >
                      Desconectar
                    </SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {message && (
        <div className="animate-fade-up rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-slate-200">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-coral/20 bg-coral/10 px-3.5 py-2.5 text-xs text-coral">
          ❌ {error}
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-slate-600">
        Webhook: <code className="text-slate-400">POST /api/webhooks/pluggy</code> com{" "}
        <code className="text-slate-400">PLUGGY_WEBHOOK_SECRET</code>. Apenas cartões de crédito são
        importados para a triagem.
      </p>
    </div>
  );
}
