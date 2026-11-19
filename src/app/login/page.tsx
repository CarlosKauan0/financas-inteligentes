import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/lib/auth-actions";
import { SubmitButton } from "@/components/forms";
import { isAuthDisabled } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { safeInternalPath } from "@/lib/security";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  credenciais: "E-mail ou senha incorretos.",
  "muitas-tentativas": "Muitas tentativas. Aguarde alguns minutos.",
  "use-google": "Esta conta usa login com Google. Use o botão abaixo ou defina uma senha após entrar.",
  "google-nao-configurado": "Login com Google não está configurado neste servidor.",
  "google-falhou": "Não foi possível concluir o login com Google. Tente novamente.",
  "sessao-expirada": "Sua sessão expirou. Entre novamente.",
};

const OKS: Record<string, string> = {
  saiu: "Você saiu da sua conta.",
  "sessoes-encerradas": "Todas as sessões foram encerradas.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; ok?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeInternalPath(params.next, "/");
  if (!isAuthDisabled() && (await getCurrentUser())) {
    redirect(next);
  }
  const error = params.erro ? ERRORS[params.erro] ?? "Não foi possível entrar." : null;
  const success = params.ok ? OKS[params.ok] ?? null : null;
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const googleHref = `/api/auth/google/start?next=${encodeURIComponent(next)}`;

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
            <label htmlFor="email" className="label">
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              placeholder="voce@exemplo.com"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="password" className="label">
              Senha
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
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
          {success && (
            <p className="rounded-xl border border-mint/20 bg-mint/10 px-3 py-2 text-[11px] text-mint">
              {success}
            </p>
          )}
          <SubmitButton className="btn-primary w-full" pendingLabel="Entrando...">
            Entrar
          </SubmitButton>
        </form>

        {googleEnabled ? (
          <a href={googleHref} className="btn-ghost mt-3 flex w-full items-center justify-center gap-2">
            <span className="text-base">G</span> Entrar com Google
          </a>
        ) : (
          <p className="mt-3 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 text-center text-[10px] text-slate-500">
            Login com Google indisponível: configure <code>GOOGLE_CLIENT_ID</code> e{" "}
            <code>GOOGLE_CLIENT_SECRET</code>.
          </p>
        )}

        <p className="mt-5 text-center text-[11px] text-slate-400">
          Ainda não tem conta?{" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-mint hover:underline">
            Criar conta grátis
          </Link>
        </p>

        <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-600">
          Sessão protegida por cookie HttpOnly assinado. Seus dados financeiros são isolados por conta.
        </p>

        {isAuthDisabled() && (
          <p className="mt-4 rounded-xl border border-sun/20 bg-sun/10 px-3 py-2 text-center text-[11px] text-sun">
            AUTH_DISABLED=true — autenticação desativada em desenvolvimento.
          </p>
        )}
      </div>
    </div>
  );
}
