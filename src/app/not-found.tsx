import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="panel panel-pad w-full max-w-md animate-fade-up text-center">
        <span className="text-4xl">🧭</span>
        <h1 className="mt-3 text-lg font-bold text-slate-50">Página não encontrada</h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          O endereço acessado não existe ou foi movido. Volte para o painel para continuar.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn-primary btn-xs">
            Ir para o início
          </Link>
          <Link href="/config" className="btn-ghost btn-xs">
            Abrir ajustes
          </Link>
        </div>
      </div>
    </div>
  );
}
