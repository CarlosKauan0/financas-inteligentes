"use client";

/**
 * Última linha de defesa: erro no layout raiz. Precisa definir <html> e <body>
 * e não depende do CSS global (que pode falhar junto com o layout).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#070b11",
          color: "#e2e8f0",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          padding: 24,
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            textAlign: "center",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 18,
            padding: 28,
            background: "rgba(15,23,42,0.8)",
          }}
        >
          <div style={{ fontSize: 34 }}>⚠️</div>
          <h1 style={{ fontSize: 18, margin: "12px 0 6px" }}>Não foi possível carregar o app</h1>
          <p style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.5, margin: 0 }}>
            Seus dados estão salvos. Recarregue a página ou tente novamente.
          </p>
          {error.digest ? (
            <p style={{ fontSize: 10, color: "#64748b", marginTop: 8 }}>
              código: {error.digest}
            </p>
          ) : null}
          <div style={{ marginTop: 18, display: "flex", gap: 8, justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                padding: "9px 14px",
                borderRadius: 10,
                border: "none",
                background: "#34d399",
                color: "#04110c",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Tentar novamente
            </button>
            <a
              href="/"
              style={{
                padding: "9px 14px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#e2e8f0",
                textDecoration: "none",
                fontSize: 13,
              }}
            >
              Ir para o início
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
