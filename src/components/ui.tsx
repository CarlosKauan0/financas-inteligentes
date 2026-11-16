import Link from "next/link";
import type { ReactNode } from "react";
import { pct } from "@/lib/finance";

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
    mint: "from-mint to-emerald-500",
    coral: "from-coral to-rose-500",
    sun: "from-sun to-amber-500",
    lilac: "from-lilac to-violet-500",
  };
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06] ${className}`}>
      <div
        className={`h-full rounded-full bg-gradient-to-r ${colors[tone]} transition-all`}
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
  tone = "default",
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  emoji?: string;
  tone?: "default" | "mint" | "coral" | "sun" | "lilac";
  href?: string;
}) {
  const tones: Record<string, string> = {
    default: "text-slate-50",
    mint: "text-mint",
    coral: "text-coral",
    sun: "text-sun",
    lilac: "text-lilac",
  };
  const content = (
    <div className="panel panel-pad h-full transition hover:border-white/15">
      <div className="flex items-start justify-between gap-2">
        <span className="stat-label">{label}</span>
        {emoji && <span className="text-base opacity-80">{emoji}</span>}
      </div>
      <div className={`stat-value tnum ${tones[tone]}`}>{value}</div>
      {hint && <div className="mt-1.5 text-[11px] leading-snug text-slate-500">{hint}</div>}
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

export function SectionTitle({
  emoji,
  title,
  subtitle,
  actionLabel,
  actionHref,
  children,
}: {
  emoji: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionHref?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-100 sm:text-base">
          <span>{emoji}</span>
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">
        {children}
        {actionLabel && actionHref && (
          <Link href={actionHref} className="text-[12px] font-semibold text-mint hover:underline">
            {actionLabel} →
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
    default: "border-white/10 bg-white/5 text-slate-400",
    mint: "border-mint/20 bg-mint/10 text-mint",
    coral: "border-coral/20 bg-coral/10 text-coral",
    sun: "border-sun/20 bg-sun/10 text-sun",
    lilac: "border-lilac/20 bg-lilac/10 text-lilac",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function EmptyState({
  emoji = "🌱",
  title,
  description,
  action,
}: {
  emoji?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center justify-center px-6 py-10 text-center">
      <span className="text-3xl">{emoji}</span>
      <p className="mt-3 text-sm font-semibold text-slate-200">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Legend({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {children}
    </span>
  );
}

export function MiniBarChart({
  data,
  height = 120,
}: {
  data: { label: string; value: number; secondary?: number; highlight?: boolean }[];
  height?: number;
}) {
  const max = Math.max(...data.map((item) => Math.max(item.value, item.secondary ?? 0)), 1);
  return (
    <div className="flex items-end gap-1.5 overflow-hidden" style={{ height }}>
      {data.map((item) => (
        <div key={item.label} className="group flex h-full flex-1 flex-col justify-end gap-1">
          <div className="relative flex flex-1 items-end justify-center gap-[2px]">
            {typeof item.secondary === "number" && (
              <div
                className="w-full max-w-[10px] rounded-t bg-white/15"
                style={{ height: `${Math.max(2, (item.secondary / max) * 100)}%` }}
                title={`Fatura total: ${item.secondary}`}
              />
            )}
            <div
              className={`w-full max-w-[10px] rounded-t transition ${
                item.highlight ? "bg-mint" : "bg-mint/45 group-hover:bg-mint/70"
              }`}
              style={{ height: `${Math.max(2, (item.value / max) * 100)}%` }}
              title={`${item.label}: ${item.value}`}
            />
          </div>
          <span className={`truncate text-center text-[8px] ${item.highlight ? "text-mint" : "text-slate-600"}`}>
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
