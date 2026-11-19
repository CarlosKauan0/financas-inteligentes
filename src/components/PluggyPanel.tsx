"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { disconnectPluggyAction } from "@/lib/actions";
import { formatDateTimeBR } from "@/lib/months";
import { SubmitButton } from "@/components/forms";
import { IconArrowUpRight, IconPlus } from "@/components/Icons";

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

type SyncResponse = {
  created?: number;
  skipped?: number;
  pastBillSkipped?: number;
  accounts?: number;
  cards?: number;
  errors?: string[];
  error?: string;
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

  function formatSyncFeedback(payload: SyncResponse) {
    const created = payload.created ?? 0;
    const skipped = payload.skipped ?? 0;
    const past = payload.pastBillSkipped ?? 0;
    const parts = [`${created} nova(s) na fatura atual`];
    if (past > 0) parts.push(`${past} de faturas anteriores ignorada(s)`);
    if (skipped > 0) parts.push(`${skipped} já existente(s)`);
    return parts.join(" · ");
  }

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
      const payload = (await response.json()) as SyncResponse;
      if (!response.ok) throw new Error(payload.error ?? "Falha na sincronização");
      if (payload.errors && payload.errors.length > 0) {
        setError(`Sincronizado com aviso: ${payload.errors[0]}`);
      }
      setMessage(formatSyncFeedback(payload));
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
    setMessage("Iniciando conexão segura...");
    try {
      const response = await fetch("/api/pluggy/connect-token", { method: "POST" });
      const payload = (await response.json()) as { accessToken?: string; error?: string };
      if (!response.ok || !payload.accessToken) {
        throw new Error(payload.error ?? "Não foi possível gerar a sessão bancária.");
      }

      if (!(window as PluggyWindow).PluggyConnect) {
        setMessage("Carregando ambiente do Open Finance...");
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
            // Tenta próxima versão estável
          }
        }
        if (!loaded) {
          throw new Error("Falha ao carregar o widget do Open Finance. Verifique sua conexão.");
        }
      }

      setMessage("Abrindo seleção de conta...");
      const PluggyConnect = (window as PluggyWindow).PluggyConnect;
      if (!PluggyConnect) throw new Error("Widget do Open Finance indisponível.");

      const pluggy = new PluggyConnect({
        connectToken: payload.accessToken,
        includeSandbox: false,
        onSuccess: async (itemData: {
          item?: { id?: string; connector?: { name?: string } };
        }) => {
          const itemId = itemData.item?.id;
          const bankName = itemData.item?.connector?.name || "Banco";
          if (itemId) {
            setMessage(`${bankName} conectado! Buscando lançamentos do cartão...`);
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
      const payload = (await response.json()) as SyncResponse;
      if (!response.ok) throw new Error(payload.error ?? "Falha na sincronização");
      if (payload.errors && payload.errors.length > 0) {
        setError(`Aviso na sincronização: ${payload.errors[0]}`);
      }
      setMessage(formatSyncFeedback(payload));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao sincronizar.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Guia claro de 2 passos para o plano gratuito Meu Pluggy */}
      <div
        className="border border-[rgb(var(--c-border)/0.1)] bg-[rgb(var(--c-surface-inset)/0.45)] p-4"
        style={{ borderRadius: "var(--radius-md)" }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="text-sm font-semibold text-[rgb(var(--c-ink))]">
              Conectar bancos via Open Finance
            </h4>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-[rgb(var(--c-ink-muted))]">
              No plano gratuito da Pluggy, novos bancos (Nubank, PicPay, Inter, Itaú, etc.) são
              adicionados primeiro no <strong>Meu Pluggy</strong> e depois vinculados aqui. Apenas
              compras no cartão de crédito vão para a triagem.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="https://meu.pluggy.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost btn-xs whitespace-nowrap"
            >
              <span>1. Adicionar banco no Meu Pluggy</span>
              <IconArrowUpRight size={13} />
            </a>
            <button
              type="button"
              onClick={connectBank}
              disabled={!configured || loading !== null}
              className="btn-primary btn-xs whitespace-nowrap"
            >
              <IconPlus size={13} />
              <span>{loading === "connect" ? "Abrindo..." : "2. Vincular ao app"}</span>
            </button>
          </div>
        </div>

        {connections.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[rgb(var(--c-border)/0.08)] pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="stat-label">Conexões ativas ({connections.length})</span>
              <button
                type="button"
                onClick={syncAll}
                disabled={loading !== null}
                className="btn-ghost btn-xs text-[rgb(var(--c-accent))]"
              >
                {loading === "sync" ? "Sincronizando..." : "Sincronizar agora"}
              </button>
            </div>

            {connections.map((connection) => {
              const needsAttention =
                connection.status === "LOGIN_ERROR" ||
                connection.status === "OUTDATED" ||
                connection.status === "WAITING_USER_INPUT";
              return (
                <div
                  key={connection.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface)/0.55)] px-3 py-2.5"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-[rgb(var(--c-ink))]">
                        {connection.connectorName || "Conexão bancária"}
                      </p>
                      {needsAttention && (
                        <span className="rounded-full bg-[rgb(var(--c-sun)/0.16)] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-[rgb(var(--c-sun))]">
                          Reconectar
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                      {connection.lastSyncAt
                        ? `Última sincronia: ${formatDateTimeBR(connection.lastSyncAt)}`
                        : "Aguardando primeira sincronização"}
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
                        className="btn-danger btn-xs"
                        pendingLabel="Removendo..."
                        confirm="Desconectar esta conta bancária?"
                      >
                        Desconectar
                      </SubmitButton>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {message && (
        <div
          className="border border-[rgb(var(--c-accent)/0.3)] bg-[rgb(var(--c-accent)/0.08)] px-3.5 py-2.5 text-xs text-[rgb(var(--c-accent))]"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          {message}
        </div>
      )}
      {error && (
        <div
          className="border border-[rgb(var(--c-coral)/0.3)] bg-[rgb(var(--c-coral)/0.1)] px-3.5 py-2.5 text-xs text-[rgb(var(--c-coral))]"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
