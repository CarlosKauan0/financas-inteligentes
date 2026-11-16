import type { Metadata } from "next";
import { loginAction } from "@/lib/actions";
import { SubmitButton } from "@/components/forms";
import { isAuthDisabled } from "@/lib/auth";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  senha: "Senha incorreta. Tente novamente.",
  "muitas-tentativas": "Muitas tentativas. Aguarde alguns minutos.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; next?: string }>;
}) {
  const params = await searchParams;
  const error = params.erro ? ERRORS[params.erro] ?? "Não foi possível entrar." : null;
  const next = params.next?.startsWith("/") ? params.next : "/";

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-mint to-emerald-600 shadow-glow">
            <span className="flex items-end gap-1">
              <span className="h-3 w-1 rounded-full bg-ink-950/80" />
              <span className="h-5 w-1 rounded-full bg-ink-950/80" />
              <span className="h-7 w-1 rounded-full bg-ink-950/90" />
            </span>
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-50">Finanças Inteligentes</h1>
          <p className="mt-1 text-xs text-slate-500">
            Cartões compartilhados, parcelas e previsibilidade — em um só lugar.
          </p>
        </div>

        <form action={loginAction} className="panel panel-pad space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="password" className="label">
              Senha de acesso
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              placeholder="••••••••"
              className="input"
            />
          </div>
          {error && (
            <p className="rounded-xl border border-coral/20 bg-coral/10 px-3 py-2 text-[11px] text-coral">
              {error}
            </p>
          )}
          <SubmitButton className="btn-primary w-full" pendingLabel="Entrando...">
            Entrar
          </SubmitButton>
          <p className="text-center text-[10px] leading-relaxed text-slate-600">
            Sessão protegida por cookie assinado. Os dados financeiros nunca saem do seu banco.
          </p>
        </form>

        {isAuthDisabled() && (
          <p className="mt-4 rounded-xl border border-sun/20 bg-sun/10 px-3 py-2 text-center text-[11px] text-sun">
            AUTH_DISABLED=true — autenticação desativada em desenvolvimento.
          </p>
        )}

        {process.env.NODE_ENV !== "production" && !isAuthDisabled() && (
          <p className="mt-4 text-center text-[10px] text-slate-600">
            Dev: a senha padrão está em <code className="text-slate-400">APP_PASSWORD</code> no{" "}
            <code className="text-slate-400">.env</code>
          </p>
        )}
      </div>
    </div>
  );
}
