import Link from "next/link";
import { addMonths, monthLabel } from "@/lib/months";
import { IconArrowLeft, IconArrowRight } from "@/components/Icons";

export function MonthNav({
  month,
  basePath = "/",
  activeMonth,
}: {
  month: string;
  basePath?: string;
  activeMonth?: string;
}) {
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const separator = basePath.includes("?") ? "&" : "?";

  return (
    <div
      className="inline-flex items-center gap-1 border border-[rgb(var(--c-border)/0.11)] p-1"
      style={{
        borderRadius: "var(--radius-sm)",
        backgroundColor: "rgb(var(--c-surface) / 0.72)",
      }}
    >
      <Link
        href={`${basePath}${separator}mes=${prev}`}
        prefetch={true}
        aria-label="Mês anterior"
        className="flex h-7 w-7 items-center justify-center text-[rgb(var(--c-ink-muted))] transition hover:bg-[rgb(var(--c-border)/0.07)] hover:text-[rgb(var(--c-ink))]"
        style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
      >
        <IconArrowLeft size={14} />
      </Link>
      <span className="min-w-[116px] px-1 text-center font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[rgb(var(--c-ink))]">
        {monthLabel(month)}
      </span>
      <Link
        href={`${basePath}${separator}mes=${next}`}
        prefetch={true}
        aria-label="Próximo mês"
        className="flex h-7 w-7 items-center justify-center text-[rgb(var(--c-ink-muted))] transition hover:bg-[rgb(var(--c-border)/0.07)] hover:text-[rgb(var(--c-ink))]"
        style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
      >
        <IconArrowRight size={14} />
      </Link>
      {activeMonth && month !== activeMonth && (
        <Link
          href={basePath}
          prefetch={true}
          className="ml-0.5 bg-[rgb(var(--c-accent)/0.15)] px-2 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[rgb(var(--c-accent))] transition hover:bg-[rgb(var(--c-accent)/0.25)]"
          style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
        >
          Atual
        </Link>
      )}
    </div>
  );
}
