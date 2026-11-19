"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Início", emoji: "🏠" },
  { href: "/inbox", label: "Triagem", emoji: "📥" },
  { href: "/receber", label: "Receber", emoji: "💰" },
  { href: "/despesas", label: "Despesas", emoji: "💸" },
  { href: "/consultor", label: "Consultor", emoji: "🧠" },
];

const SECONDARY = [
  { href: "/cartoes", label: "Cartões", emoji: "💳" },
  { href: "/graficos", label: "Gráficos", emoji: "📊" },
  { href: "/config", label: "Ajustes", emoji: "⚙️" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-mint to-emerald-600 text-ink-950 shadow-glow">
        <span className="flex items-end gap-[3px]">
          <span className="h-2 w-[3px] rounded-full bg-ink-950/80" />
          <span className="h-3.5 w-[3px] rounded-full bg-ink-950/80" />
          <span className="h-5 w-[3px] rounded-full bg-ink-950/90" />
        </span>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-sm font-bold tracking-tight text-slate-50">Finanças</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-mint/80">
            Inteligentes
          </span>
        </span>
      )}
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/5 bg-ink-950/40 px-4 py-6 backdrop-blur lg:flex">
        <Logo />
        <nav className="mt-8 space-y-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive(pathname, item.href)
                  ? "bg-mint/10 text-mint"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
              }`}
            >
              <span className="text-base">{item.emoji}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="my-6 divider" />
        <nav className="space-y-1">
          {SECONDARY.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                isActive(pathname, item.href)
                  ? "bg-white/5 text-slate-100"
                  : "text-slate-500 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <span>{item.emoji}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-xl border border-white/5 bg-white/[0.02] p-3">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Seus dados ficam no seu banco. Open Finance via Pluggy, IA opcional.
          </p>
          <p className="mt-2 text-[10px] font-mono text-slate-600">v1.0.0</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-ink-950/90 px-4 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3 backdrop-blur-xl lg:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <Link href="/cartoes" prefetch={true} className="btn btn-ghost btn-xs" aria-label="Cartões">
              💳
            </Link>
            <Link href="/config" prefetch={true} className="btn btn-ghost btn-xs" aria-label="Ajustes">
              ⚙️
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 overflow-x-hidden px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8">
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-950/95 pb-[calc(0.4rem+env(safe-area-inset-bottom,0px))] pt-1 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-between px-2">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`relative flex flex-1 flex-col items-center gap-0.5 px-1 py-2.5 text-[10px] font-semibold transition ${
                  active ? "text-mint" : "text-slate-500"
                }`}
              >
                <span className={`text-lg transition ${active ? "scale-110" : ""}`}>{item.emoji}</span>
                {item.label}
                {active && <span className="absolute -top-px h-0.5 w-8 rounded-full bg-mint" />}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
