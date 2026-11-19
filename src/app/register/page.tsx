import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "@/lib/auth-actions";
import { SubmitButton } from "@/components/forms";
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
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-mint to-emerald-600 shadow-glow">
            <span className="flex items-end gap-1">
              <span className="h-3 w-1 rounded-full bg-ink-950/80" />
              <span className="h-5 w-1 rounded-full bg-ink-950/80" />
              <span className="h-7 w-1 rounded-full bg-ink-950/90" />
            </span>
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-50">
            {firstUser ? "Configurar o primeiro acesso" : "Criar sua conta"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {firstUser
              ? "Sua conta será a proprietária e receberá os dados já existentes no app."
              : "Cada conta tem cartões, pessoas e lançamentos totalmente isolados."}
          </p>
        </div>

        <form action={registerAction} className="panel panel-pad space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="name" className="label">
              Seu nome
            </label>
            <input id="name" name="name" autoComplete="name" required maxLength={80} placeholder="Como quer ser chamado?" className="input" />
          </div>
          <div>
            <label htmlFor="email" className="label">
              E-mail
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required placeholder="voce@exemplo.com" className="input" />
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
            <div className="rounded-xl border border-sun/20 bg-sun/[0.06] p-3">
              <label htmlFor="setupCode" className="label text-sun">
                Código de configuração (primeiro acesso)
              </label>
              <input
                id="setupCode"
                name="setupCode"
                type="password"
                required
                placeholder="SETUP_TOKEN ou a senha antiga do app"
                className="input"
              />
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                Necessário apenas uma vez, para impedir que outra pessoa reivindique os dados existentes.
              </p>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-coral/20 bg-coral/10 px-3 py-2 text-[11px] text-coral">
              {error}
            </p>
          )}

          <SubmitButton className="btn-primary w-full" pendingLabel="Criando conta...">
            {firstUser ? "Criar conta do proprietário" : "Criar minha conta"}
          </SubmitButton>
        </form>

        {!firstUser && googleEnabled && (
          <p className="mt-3 text-center text-[10px] text-slate-500">
            Prefere Google? Entre com Google na tela de login — se ainda não houver conta, ela será criada automaticamente.
          </p>
        )}

        <p className="mt-5 text-center text-[11px] text-slate-400">
          Já tem conta?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-mint hover:underline">
            Entrar
          </Link>
        </p>

        <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-600">
          Ao criar a conta você concorda em manter suas credenciais em segurança. Nós nunca vendemos seus dados.
        </p>
      </div>
    </div>
  );
}
