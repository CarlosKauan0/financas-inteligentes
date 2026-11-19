import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/lib/auth-actions";
import { SubmitButton } from "@/components/forms";
import { GoogleLoginButton } from "@/components/GoogleLoginButton";
import { BrandMark } from "@/components/Icons";
import { isAuthDisabled } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { safeInternalPath } from "@/lib/security";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  credenciais: "E-mail ou senha incorretos.",
  "muitas-tentativas": "Muitas tentativas. Aguarde alguns minutos.",
  "use-google": "Esta conta usa login com Google.",
  "google-nao-configurado": "Login com Google indisponível.",
  "google-falhou": "Não foi possível concluir o login com Google.",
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

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-[390px] animate-fade-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark className="h-11 w-11" />
          <h1 className="editorial-display mt-4 text-4xl tracking-tight text-[rgb(var(--c-ink))]">
            Finanças<span className="text-[rgb(var(--c-accent))]">.</span>
          </h1>
        </div>

        <div className="panel p-6 sm:p-7">
          <form action={loginAction} className="space-y-4">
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
              <p
                className="border border-[rgb(var(--c-coral)/0.3)] bg-[rgb(var(--c-coral)/0.1)] px-3 py-2 text-xs text-[rgb(var(--c-coral))]"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {error}
              </p>
            )}
            {success && (
              <p
                className="border border-[rgb(var(--c-accent)/0.3)] bg-[rgb(var(--c-accent)/0.1)] px-3 py-2 text-xs text-[rgb(var(--c-accent))]"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {success}
              </p>
            )}
            <SubmitButton className="btn-primary w-full py-2.5" pendingLabel="Entrando...">
              Entrar
            </SubmitButton>
          </form>

          {googleEnabled && (
            <>
              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-[rgb(var(--c-border)/0.1)]" />
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[rgb(var(--c-ink-subtle))]">
                  ou
                </span>
                <span className="h-px flex-1 bg-[rgb(var(--c-border)/0.1)]" />
              </div>
              <GoogleLoginButton next={next} />
            </>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-[rgb(var(--c-ink-muted))]">
          Ainda não tem conta?{" "}
          <Link
            href={`/register?next=${encodeURIComponent(next)}`}
            className="font-semibold text-[rgb(var(--c-accent))] hover:underline"
          >
            Criar conta
          </Link>
        </p>
      </div>
    </div>
  );
}
