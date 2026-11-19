import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "@/lib/auth-actions";
import { SubmitButton } from "@/components/forms";
import { BrandMark } from "@/components/Icons";
import { prisma } from "@/lib/prisma";
import { isAuthDisabled } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { safeInternalPath } from "@/lib/security";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Criar conta" };

const ERRORS: Record<string, string> = {
  "email-invalido": "Informe um e-mail válido.",
  "email-em-uso": "Já existe uma conta com este e-mail. Faça login.",
  "senhas-diferentes": "As senhas não conferem.",
  "senha-fraca": "A senha precisa ter 8+ caracteres, com letras e números.",
  "muitas-tentativas": "Muitas tentativas. Aguarde alguns minutos.",
  "codigo-setup": "Código de configuração inválido.",
  "setup-nao-configurado": "O primeiro acesso exige SETUP_TOKEN configurado no servidor.",
  "google-primeiro-acesso": "Conclua o primeiro cadastro com e-mail/senha e o código de configuração antes de usar o Google.",
  "erro-ao-criar": "Não foi possível criar sua conta agora. Tente novamente em instantes.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeInternalPath(params.next, "/");
  if (!isAuthDisabled() && (await getCurrentUser())) {
    redirect(next);
  }
  const error = params.erro ? ERRORS[params.erro] ?? "Não foi possível criar a conta." : null;
  const userCount = await prisma.user.count();
  const firstUser = userCount === 0;
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-7 flex flex-col items-center text-center">
          <BrandMark className="h-11 w-11" />
          <h1 className="editorial-display mt-4 text-3xl text-[rgb(var(--c-ink))]">
            {firstUser ? "Primeiro acesso" : "Criar sua conta"}
          </h1>
          <p className="mt-1.5 max-w-sm text-xs text-[rgb(var(--c-ink-muted))]">
            {firstUser
              ? "Sua conta será a proprietária e receberá os dados já existentes no app."
              : "Cada conta mantém cartões, pessoas e lançamentos totalmente isolados."}
          </p>
        </div>

        <form action={registerAction} className="panel space-y-4 p-6 sm:p-7">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="name" className="label">
              Seu nome
            </label>
            <input
              id="name"
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              placeholder="Como quer ser chamado?"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="email" className="label">
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="voce@exemplo.com"
              className="input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="password" className="label">
                Senha
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="8+ caracteres"
                className="input"
              />
            </div>
            <div>
              <label htmlFor="confirmPassword" className="label">
                Confirmar senha
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="repita a senha"
                className="input"
              />
            </div>
          </div>

          {firstUser && (
            <div
              className="border border-[rgb(var(--c-sun)/0.3)] bg-[rgb(var(--c-sun)/0.08)] p-3.5"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <label htmlFor="setupCode" className="label text-[rgb(var(--c-sun))]">
                Código de configuração (primeiro acesso)
              </label>
              <input
                id="setupCode"
                name="setupCode"
                type="password"
                required
                placeholder="SETUP_TOKEN configurado no servidor"
                className="input"
              />
              <p className="mt-1.5 text-[10px] leading-relaxed text-[rgb(var(--c-ink-muted))]">
                Necessário apenas uma vez para vincular os dados existentes à conta proprietária.
              </p>
            </div>
          )}

          {error && (
            <p
              className="border border-[rgb(var(--c-coral)/0.3)] bg-[rgb(var(--c-coral)/0.1)] px-3 py-2 text-xs text-[rgb(var(--c-coral))]"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {error}
            </p>
          )}

          <SubmitButton className="btn-primary w-full py-2.5" pendingLabel="Criando conta...">
            {firstUser ? "Criar conta do proprietário" : "Criar minha conta"}
          </SubmitButton>
        </form>

        {!firstUser && googleEnabled && (
          <p className="mt-3 text-center text-[11px] text-[rgb(var(--c-ink-subtle))]">
            Prefere Google? Entre na tela de login — sua conta será criada automaticamente.
          </p>
        )}

        <p className="mt-5 text-center text-xs text-[rgb(var(--c-ink-muted))]">
          Já tem conta?{" "}
          <Link
            href={`/login?next=${encodeURIComponent(next)}`}
            className="font-semibold text-[rgb(var(--c-accent))] hover:underline"
          >
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
