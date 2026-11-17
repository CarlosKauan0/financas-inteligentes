import Link from "next/link";
import { addMonths, monthLabel } from "@/lib/months";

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
    <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1">
      <Link
        href={`${basePath}${separator}mes=${prev}`}
        prefetch={true}
        aria-label="Mês anterior"
        className="rounded-lg px-2.5 py-1.5 text-sm text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
      >
        ←
      </Link>
      <span className="min-w-[120px] text-center text-xs font-semibold text-slate-200">
        {monthLabel(month)}
      </span>
      <Link
        href={`${basePath}${separator}mes=${next}`}
        prefetch={true}
        aria-label="Próximo mês"
        className="rounded-lg px-2.5 py-1.5 text-sm text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
      >
        →
      </Link>
      {activeMonth && month !== activeMonth && (
        <Link
          href={basePath}
          prefetch={true}
          className="ml-0.5 rounded-lg bg-mint/10 px-2 py-1.5 text-[10px] font-bold text-mint"
        >
          Mês ativo
        </Link>
      )}
    </div>
  );
}
