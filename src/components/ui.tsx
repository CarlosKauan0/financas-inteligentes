import Link from "next/link";
import type { ReactNode } from "react";
import { pct } from "@/lib/finance";
import {
  IconAdvisor,
  IconAlert,
  IconArrowUpRight,
  IconCards,
  IconCharts,
  IconClock,
  IconExpenses,
  IconInbox,
  IconPalette,
  IconReceive,
  IconSettings,
  IconShield,
  IconUsers,
  IconWallet,
} from "@/components/Icons";

function resolveSemanticIcon(emoji?: string, size = 15): ReactNode {
  if (!emoji) return null;
  switch (emoji) {
    case "💳":
      return <IconCards size={size} />;
    case "💰":
      return <IconReceive size={size} />;
    case "💸":
    case "🧾":
    case "📎":
      return <IconExpenses size={size} />;
    case "💵":
    case "⭐":
    case "🟢":
      return <IconWallet size={size} />;
    case "👥":
    case "👤":
      return <IconUsers size={size} />;
    case "🚨":
    case "🔴":
    case "⚠️":
      return <IconAlert size={size} />;
    case "📊":
    case "📉":
    case "📈":
    case "🌊":
      return <IconCharts size={size} />;
    case "⏳":
    case "📅":
    case "🗓️":
      return <IconClock size={size} />;
    case "📥":
    case "🎯":
      return <IconInbox size={size} />;
    case "🧠":
    case "🤖":
    case "🌱":
      return <IconAdvisor size={size} />;
    case "⚙️":
    case "🏷️":
    case "📱":
      return <IconSettings size={size} />;
    case "🔑":
    case "🔐":
    case "🏦":
      return <IconShield size={size} />;
    case "🎨":
      return <IconPalette size={size} />;
    default:
      return <span className="text-xs leading-none opacity-80">{emoji}</span>;
  }
}

export function Progress({
  value,
  total,
  tone = "mint",
  className = "",
}: {
  value: number;
  total: number;
  tone?: "mint" | "coral" | "sun" | "lilac";
  className?: string;
}) {
  const percent = Math.min(100, Math.max(0, pct(value, total)));
  const colors: Record<string, string> = {
    mint: "bg-[rgb(var(--c-accent))]",
    coral: "bg-[rgb(var(--c-coral))]",
    sun: "bg-[rgb(var(--c-sun))]",
    lilac: "bg-[rgb(var(--c-lilac))]",
  };
  return (
    <div
      className={`h-[5px] w-full overflow-hidden rounded-full bg-[rgb(var(--c-border)/0.09)] ${className}`}
    >
      <div
        className={`h-full rounded-full ${colors[tone]} transition-all duration-500`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  emoji,
  icon,
  tone = "default",
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  emoji?: string;
  icon?: ReactNode;
  tone?: "default" | "mint" | "coral" | "sun" | "lilac";
  href?: string;
}) {
  const tones: Record<string, string> = {
    default: "text-[rgb(var(--c-ink))]",
    mint: "text-[rgb(var(--c-accent))]",
    coral: "text-[rgb(var(--c-coral))]",
    sun: "text-[rgb(var(--c-sun))]",
    lilac: "text-[rgb(var(--c-lilac))]",
  };
  const accentStrip: Record<string, string> = {
    default: "bg-[rgb(var(--c-border)/0.14)]",
    mint: "bg-[rgb(var(--c-accent)/0.7)]",
    coral: "bg-[rgb(var(--c-coral)/0.7)]",
    sun: "bg-[rgb(var(--c-sun)/0.7)]",
    lilac: "bg-[rgb(var(--c-lilac)/0.7)]",
  };
  const renderedIcon = icon ?? resolveSemanticIcon(emoji, 14);

  const content = (
    <div
      className={`panel panel-pad group relative h-full overflow-hidden ${
        href ? "panel-hover cursor-pointer" : ""
      }`}
    >
      <span className={`absolute inset-x-0 top-0 h-[1.5px] opacity-60 transition group-hover:opacity-100 ${accentStrip[tone]}`} />
      <div className="flex items-center justify-between gap-2">
        <span className="stat-label truncate">{label}</span>
        {renderedIcon && (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-border)/0.03)] text-[rgb(var(--c-ink-subtle))] transition group-hover:text-[rgb(var(--c-ink))]">
            {renderedIcon}
          </span>
        )}
      </div>
      <div className={`stat-value tnum font-mono text-[19px] font-semibold tracking-tight sm:text-[22px] ${tones[tone]}`}>
        {value}
      </div>
      {hint && (
        <div className="mt-2 flex items-center justify-between gap-1 text-[11px] leading-snug text-[rgb(var(--c-ink-subtle))]">
          <span className="truncate">{hint}</span>
          {href && (
            <IconArrowUpRight
              size={12}
              className="shrink-0 opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-80"
            />
          )}
        </div>
      )}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{content}</Link> : content;
}

export function SectionTitle({
  emoji,
  icon,
  title,
  subtitle,
  actionLabel,
  actionHref,
  children,
}: {
  emoji?: string;
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionHref?: string;
  children?: ReactNode;
}) {
  const renderedIcon = icon ?? resolveSemanticIcon(emoji, 15);
  return (
    <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="editorial-heading flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[rgb(var(--c-ink))] sm:text-[21px]">
          {renderedIcon && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[rgb(var(--c-border)/0.1)] bg-[rgb(var(--c-border)/0.04)] text-[rgb(var(--c-accent))]">
              {renderedIcon}
            </span>
          )}
          <span className="truncate">{title}</span>
        </h2>
        {subtitle && (
          <p className="mt-1 text-xs text-[rgb(var(--c-ink-muted))]">{subtitle}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {children}
        {actionLabel && actionHref && (
          <Link
            href={actionHref}
            className="group inline-flex items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[rgb(var(--c-accent))] transition hover:opacity-80"
          >
            <span>{actionLabel}</span>
            <IconArrowUpRight
              size={13}
              className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        )}
      </div>
    </div>
  );
}

export function Badge({
  children,
  tone = "default",
  className = "",
}: {
  children: ReactNode;
  tone?: "default" | "mint" | "coral" | "sun" | "lilac";
  className?: string;
}) {
  const tones: Record<string, string> = {
    default: "border-[rgb(var(--c-border)/0.12)] bg-[rgb(var(--c-border)/0.05)] text-[rgb(var(--c-ink-muted))]",
    mint: "border-[rgb(var(--c-accent)/0.28)] bg-[rgb(var(--c-accent)/0.12)] text-[rgb(var(--c-accent))]",
    coral: "border-[rgb(var(--c-coral)/0.28)] bg-[rgb(var(--c-coral)/0.11)] text-[rgb(var(--c-coral))]",
    sun: "border-[rgb(var(--c-sun)/0.28)] bg-[rgb(var(--c-sun)/0.11)] text-[rgb(var(--c-sun))]",
    lilac: "border-[rgb(var(--c-lilac)/0.28)] bg-[rgb(var(--c-lilac)/0.11)] text-[rgb(var(--c-lilac))]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.06em] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  emoji,
  icon,
  title,
  description,
  action,
}: {
  emoji?: string;
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const renderedIcon = icon ?? resolveSemanticIcon(emoji ?? "🎯", 20);
  return (
    <div className="panel flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[rgb(var(--c-border)/0.12)] bg-[rgb(var(--c-border)/0.04)] text-[rgb(var(--c-accent))]">
        {renderedIcon}
      </span>
      <p className="editorial-heading mt-4 text-base font-semibold text-[rgb(var(--c-ink))]">
        {title}
      </p>
      {description && (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[rgb(var(--c-ink-muted))]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Legend({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[rgb(var(--c-ink-muted))]">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {children}
    </span>
  );
}

export function MiniBarChart({
  data,
  height = 128,
}: {
  data: { label: string; value: number; secondary?: number; highlight?: boolean }[];
  height?: number;
}) {
  const max = Math.max(...data.map((item) => Math.max(item.value, item.secondary ?? 0)), 1);
  return (
    <div className="flex items-end gap-2.5 overflow-hidden" style={{ height }}>
      {data.map((item) => (
        <div key={item.label} className="group flex h-full flex-1 flex-col justify-end gap-2">
          <div className="relative flex flex-1 items-end justify-center gap-1">
            {typeof item.secondary === "number" && (
              <div
                className="w-full max-w-[14px] rounded-t-sm bg-[rgb(var(--c-border)/0.14)] transition-all duration-300 group-hover:bg-[rgb(var(--c-border)/0.24)]"
                style={{ height: `${Math.max(4, (item.secondary / max) * 100)}%` }}
                title={`Fatura total: ${item.secondary}`}
              />
            )}
            <div
              className={`w-full max-w-[14px] rounded-t-sm transition-all duration-300 ${
                item.highlight
                  ? "bg-[rgb(var(--c-accent))]"
                  : "bg-[rgb(var(--c-accent)/0.4)] group-hover:bg-[rgb(var(--c-accent)/0.75)]"
              }`}
              style={{ height: `${Math.max(4, (item.value / max) * 100)}%` }}
              title={`${item.label}: ${item.value}`}
            />
          </div>
          <span
            className={`truncate text-center font-mono text-[9px] uppercase tracking-[0.08em] ${
              item.highlight ? "font-semibold text-[rgb(var(--c-accent))]" : "text-[rgb(var(--c-ink-subtle))]"
            }`}
          >
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
