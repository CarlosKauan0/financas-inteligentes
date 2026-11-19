"use client";

import { useEffect, useState } from "react";

export default function PluggyPanel({
  configured,
  defaultItemId = "",
}: {
  configured: boolean;
  defaultItemId?: string;
}) {
  const [itemId, setItemId] = useState(defaultItemId);
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<"connect" | "sync" | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("pluggy_item_id");
      if (saved) {
        setItemId(saved);
      } else if (defaultItemId) {
        setItemId(defaultItemId);
      }
    } catch {
      // Ignora erro em ambientes restritos de storage
    }
  }, [defaultItemId]);

  function handleItemIdChange(val: string) {
    setItemId(val);
    try {
      localStorage.setItem("pluggy_item_id", val);
    } catch {
      // noop
    }
  }

  async function connectBank() {
    if (!configured) return;
    setLoading("connect");
    setMessage("Iniciando conexão segura com seu banco...");
    try {
      // 1. Obter Connect Token da API
      const response = await fetch("/api/pluggy/connect-token", { method: "POST" });
      const payload = (await response.json()) as { accessToken?: string; error?: string };
      if (!response.ok || !payload.accessToken) {
        throw new Error(payload.error ?? "Não foi possível gerar a sessão bancária.");
      }

      setToken(payload.accessToken);

      // 2. Carregar o script oficial do Pluggy Connect se ainda não estiver na página
      if (!(window as any).PluggyConnect) {
        setMessage("Carregando ambiente seguro do Open Finance...");
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.pluggy.ai/pluggy-connect/v1/pluggy-connect.js";
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () =>
            reject(new Error("Falha ao carregar o widget do Open Finance. Verifique sua conexão."));
          document.body.appendChild(script);
        });
      }

      setMessage("Abrindo janela de seleção de bancos...");
      const PluggyConnect = (window as any).PluggyConnect;
      const pluggy = new PluggyConnect({
        connectToken: payload.accessToken,
        includeSandbox: true,
        onSuccess: async (itemData: any) => {
          const newId = itemData.item?.id;
          const bankName = itemData.item?.connector?.name || "Banco";
          if (newId) {
            const currentIds = itemId
              .split(/[,;\n]+/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (!currentIds.includes(newId)) {
              currentIds.push(newId);
            }
            const updated = currentIds.join(", ");
            handleItemIdChange(updated);
            setMessage(`✅ ${bankName} conectado com sucesso! Sincronizando lançamentos do cartão...`);
            await syncWithId(updated);
          }
        },
        onError: (err: any) => {
          console.error("Pluggy error:", err);
          setMessage(`Erro na conexão: ${err?.message || "Conexão cancelada ou expirada."}`);
          setLoading(null);
        },
        onClose: () => {
          setLoading(null);
        },
      });

      pluggy.init();
    } catch (error) {
      setMessage(`❌ ${error instanceof Error ? error.message : "Falha ao conectar banco."}`);
      setLoading(null);
    }
  }

  async function syncWithId(idToSync: string) {
    setLoading("sync");
    try {
      const response = await fetch("/api/pluggy/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: idToSync }),
      });
      const payload = (await response.json()) as {
        created?: number;
        skipped?: number;
        accounts?: number;
        cards?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Falha na sincronização");
      const count = idToSync.split(/[,;\n]+/).filter(Boolean).length;
      setMessage(
        `✅ ${count > 1 ? `${count} bancos sincronizados: ` : ""}${payload.created ?? 0} nova(s) transação(ões) enviada(s) para a triagem, ${payload.skipped ?? 0} já existente(s) (${payload.accounts ?? 0} cartão(ões)).`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao sincronizar.");
    } finally {
      setLoading(null);
    }
  }

  const connectedList = itemId
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`chip ${
            configured ? "border-mint/20 bg-mint/10 text-mint" : "border-sun/20 bg-sun/10 text-sun"
          }`}
        >
          {configured ? "Open Finance Ativo" : "Credenciais Open Finance Ausentes"}
        </span>
        <span className="text-[10px] text-slate-500">
          {configured
            ? "Conecte seus bancos automaticamente sem sair do app."
            : "Preencha PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET na Vercel para conectar bancos."}
        </span>
      </div>

      {/* ── BOTÃO PRINCIPAL PARA O USUÁRIO FINAL ── */}
      <div className="rounded-2xl border border-mint/20 bg-gradient-to-r from-mint/[0.08] to-mint/[0.02] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
              🏦 Conectar Banco / Cartão
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Conecte Nubank, PicPay, Renner, Inter ou qualquer outro banco suportado em 1 clique.
            </p>
          </div>
          <button
            type="button"
            onClick={connectBank}
            disabled={!configured || loading !== null}
            className="btn-primary text-xs font-bold py-2.5 px-4 shadow-lg shadow-mint/10 whitespace-nowrap"
          >
            {loading === "connect" ? "Carregando..." : "➕ Conectar Meu Banco"}
          </button>
        </div>

        {connectedList.length > 0 && (
          <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Bancos conectados ({connectedList.length}):
              </span>
              {connectedList.map((id) => (
                <span
                  key={id}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-mono text-slate-300"
                >
                  {id.slice(0, 10)}...
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => syncWithId(itemId)}
              disabled={loading !== null}
              className="btn-ghost btn-xs text-mint hover:bg-mint/10"
            >
              {loading === "sync" ? "Sincronizando..." : "🔄 Sincronizar Faturas Agora"}
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-slate-200 animate-fade-up">
          {message}
        </div>
      )}

      {/* ── OPÇÕES AVANÇADAS / IDs MANUAIS ── */}
      <details className="group">
        <summary className="cursor-pointer select-none text-[11px] text-slate-500 hover:text-slate-300 transition list-none flex items-center gap-1">
          <span className="group-open:hidden">▶</span>
          <span className="hidden group-open:inline">▼</span>
          Opções avançadas (IDs manuais de bancos e Webhook)
        </summary>
        <div className="mt-3 space-y-3 rounded-xl border border-white/5 bg-white/[0.01] p-3 text-xs">
          <label className="block">
            <span className="label">IDs dos Bancos (separados por vírgula)</span>
            <input
              value={itemId}
              onChange={(event) => handleItemIdChange(event.target.value)}
              placeholder="id_banco1, id_banco2"
              className="input font-mono text-xs mt-1"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => syncWithId(itemId)}
              disabled={!itemId.trim() || loading !== null}
              className="btn-ghost btn-xs"
            >
              Forçar sincronização manual
            </button>
          </div>
          {token && (
            <div className="rounded-lg border border-white/5 bg-ink-950/80 p-2">
              <span className="text-[10px] text-slate-500 block">Último connect token gerado:</span>
              <code className="text-[10px] text-mint break-all">{token}</code>
            </div>
          )}
          <p className="text-[10px] text-slate-600 leading-relaxed">
            Webhook: <code className="text-slate-400">POST /api/webhooks/pluggy</code> com secret{" "}
            <code className="text-slate-400">PLUGGY_WEBHOOK_SECRET</code>. Apenas cartões de crédito são
            importados para a triagem.
          </p>
        </div>
      </details>
    </div>
  );
}
