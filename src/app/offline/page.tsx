import Link from "next/link";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <span className="text-4xl">📡</span>
      <h1 className="mt-4 text-lg font-bold text-slate-100">Você está offline</h1>
      <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-500">
        O app precisa de conexão para carregar seus dados financeiros atualizados. Verifique sua
        internet e tente novamente.
      </p>
      <Link href="/" className="btn-primary mt-6">
        Tentar novamente
      </Link>
    </div>
  );
}
