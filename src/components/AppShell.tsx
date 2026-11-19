"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AutoPluggySync } from "@/components/AutoPluggySync";
import {
  BrandMark,
  IconAdvisor,
  IconCards,
  IconCharts,
  IconExpenses,
  IconHome,
  IconInbox,
  IconReceive,
  IconSettings,
} from "@/components/Icons";

const DESKTOP_NAV = [
  { href: "/", label: "Início", Icon: IconHome },
  { href: "/inbox", label: "Triagem", Icon: IconInbox },
  { href: "/receber", label: "Receber", Icon: IconReceive },
  { href: "/despesas", label: "Despesas", Icon: IconExpenses },
  { href: "/cartoes", label: "Cartões", Icon: IconCards },
  { href: "/consultor", label: "Consultor", Icon: IconAdvisor },
  { href: "/graficos", label: "Gráficos", Icon: IconCharts },
];

const MOBILE_DOCK = [
  { href: "/", label: "Início", Icon: IconHome },
  { href: "/inbox", label: "Triagem", Icon: IconInbox },
  { href: "/receber", label: "Receber", Icon: IconReceive },
  { href: "/despesas", label: "Despesas", Icon: IconExpenses },
  { href: "/consultor", label: "Consultor", Icon: IconAdvisor },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function BrandWordmark() {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <BrandMark className="h-8 w-8 group-hover:scale-[1.04]" />
      <span className="editorial-display text-[20px] leading-none tracking-tight text-[rgb(var(--c-ink))]">
        Finanças<span className="text-[rgb(var(--c-accent))]">.</span>
      </span>
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const configActive = isActive(pathname, "/config");

  return (
    <div className="flex min-h-screen flex-col">
      <AutoPluggySync />
      {/* Desktop Floating Glass Top Bar — zero sidebar, full canvas */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 hidden px-6 pt-4 lg:block">
        <div
          className="pointer-events-auto mx-auto flex h-14 max-w-[1220px] items-center justify-between gap-4 border border-[rgb(var(--c-border)/0.11)] px-4 shadow-editorial"
          style={{
            borderRadius: "var(--radius-lg)",
            backgroundColor: "rgb(var(--c-surface) / 0.78)",
            backdropFilter: "blur(22px) saturate(140%)",
            WebkitBackdropFilter: "blur(22px) saturate(140%)",
          }}
        >
          <BrandWordmark />

          <nav className="flex items-center gap-1" aria-label="Navegação principal">
            {DESKTOP_NAV.map(({ href, label, Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={true}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium transition-all ${
                    active
                      ? "bg-[rgb(var(--c-accent))] text-[rgb(var(--c-accent-fg))] font-semibold shadow-sm"
                      : "text-[rgb(var(--c-ink-muted))] hover:bg-[rgb(var(--c-border)/0.06)] hover:text-[rgb(var(--c-ink))]"
                  }`}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Icon size={14} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <Link
            href="/config"
            prefetch={true}
            className={`inline-flex items-center gap-2 border px-3 py-1.5 text-[12px] font-medium transition-all ${
              configActive
                ? "border-[rgb(var(--c-accent)/0.45)] bg-[rgb(var(--c-accent)/0.14)] text-[rgb(var(--c-accent))]"
                : "border-[rgb(var(--c-border)/0.11)] bg-[rgb(var(--c-border)/0.04)] text-[rgb(var(--c-ink-muted))] hover:border-[rgb(var(--c-border)/0.24)] hover:text-[rgb(var(--c-ink))]"
            }`}
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <IconSettings size={14} />
            <span>Ajustes</span>
          </Link>
        </div>
      </header>

      {/* Mobile Header */}
      <header
        className="sticky top-0 z-30 flex items-center justify-between border-b border-[rgb(var(--c-border)/0.08)] px-4 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3 lg:hidden"
        style={{
          backgroundColor: "rgb(var(--c-bg) / 0.84)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
      >
        <BrandWordmark />
        <div className="flex items-center gap-1.5">
          <Link
            href="/cartoes"
            prefetch={true}
            className="btn-ghost btn-xs px-2.5"
            aria-label="Cartões"
          >
            <IconCards size={15} />
          </Link>
          <Link
            href="/graficos"
            prefetch={true}
            className="btn-ghost btn-xs px-2.5"
            aria-label="Gráficos"
          >
            <IconCharts size={15} />
          </Link>
          <Link
            href="/config"
            prefetch={true}
            className={`btn-ghost btn-xs px-2.5 ${
              configActive ? "border-[rgb(var(--c-accent)/0.45)] text-[rgb(var(--c-accent))]" : ""
            }`}
            aria-label="Ajustes"
          >
            <IconSettings size={15} />
          </Link>
        </div>
      </header>

      {/* Full-Width Breathing Canvas */}
      <main className="mx-auto w-full max-w-[1220px] min-w-0 flex-1 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] pt-5 sm:px-6 lg:px-8 lg:pb-16 lg:pt-24">
        {children}
      </main>

      {/* Mobile Floating Bottom Dock */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] pt-1 lg:hidden">
        <div
          className="mx-auto flex max-w-md items-stretch justify-between border border-[rgb(var(--c-border)/0.12)] px-1.5 py-1 shadow-editorial"
          style={{
            borderRadius: "var(--radius-lg)",
            backgroundColor: "rgb(var(--c-bg-elevated) / 0.9)",
            backdropFilter: "blur(24px) saturate(140%)",
            WebkitBackdropFilter: "blur(24px) saturate(140%)",
          }}
        >
          {MOBILE_DOCK.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                className={`relative flex flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] font-medium transition ${
                  active
                    ? "bg-[rgb(var(--c-accent)/0.14)] text-[rgb(var(--c-accent))]"
                    : "text-[rgb(var(--c-ink-subtle))]"
                }`}
                style={{ borderRadius: "var(--radius-md)" }}
              >
                <Icon size={17} />
                <span className={active ? "font-semibold" : ""}>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
