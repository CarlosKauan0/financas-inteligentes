"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  const unauthorized =
    /não autenticado|não autorizado|unauthorized/i.test(error.message) ||
    error.digest === "NEXT_REDIRECT";

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-10">
      <div className="panel panel-pad w-full max-w-md animate-fade-up text-center">
        <span className="text-4xl">{unauthorized ? "🔒" : "⚠️"}</span>
        <h1 className="mt-3 text-lg font-bold text-slate-50">
          {unauthorized ? "Sua sessão expirou" : "Algo deu errado ao carregar esta tela"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          {unauthorized
            ? "Entre novamente para continuar de onde parou. Nenhum dado foi perdido."
            : "Os seus dados continuam salvos. Tente recarregar; se o problema persistir, volte ao início."}
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[10px] text-slate-600">código: {error.digest}</p>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => reset()} className="btn-primary btn-xs">
            Tentar novamente
          </button>
          <Link href="/" className="btn-ghost btn-xs">
            Ir para o início
          </Link>
          {unauthorized && (
            <Link href="/login" className="btn-ghost btn-xs">
              Entrar
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
