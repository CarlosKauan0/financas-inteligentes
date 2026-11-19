/** Utilidades de mês (chave YYYY-MM) — timezone-safe (America/Sao_Paulo), sem dependências. */

export const BR_TIMEZONE = "America/Sao_Paulo";

const MONTHS_LONG = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const MONTHS_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const pad2 = (n: number) => String(n).padStart(2, "0");

const brPartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BR_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Extrai ano, mês e dia no fuso America/Sao_Paulo (evita virada antecipada em UTC às 21h BRT). */
export function brazilDateParts(date: Date | string = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  // Se vier data pura YYYY-MM-DD (sem horário), respeita o calendário exato sem deslocar por fuso.
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    const [y, m, d] = date.trim().split("-").map(Number);
    return { year: y!, month: m!, day: d! };
  }
  const d = typeof date === "string" ? new Date(date) : date;
  const parts = brPartsFormatter.formatToParts(Number.isNaN(d.getTime()) ? new Date() : d);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? d.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === "month")?.value ?? d.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? d.getUTCDate());
  return { year, month, day };
}

export function toMonthKey(date: Date | string): string {
  const { year, month } = brazilDateParts(date);
  return `${year}-${pad2(month)}`;
}

export function currentMonthKey(): string {
  return toMonthKey(new Date());
}

/**
 * Calcula o mês de referência da fatura considerando o fuso de Brasília e o dia de fechamento.
 * Compras feitas no dia do fechamento ou depois entram na fatura do mês seguinte.
 */
export function billingMonthForDate(date: Date | string, closingDay?: number | null): string {
  const { year, month, day } = brazilDateParts(date);
  const base = `${year}-${pad2(month)}`;
  if (closingDay && closingDay >= 1 && closingDay <= 31 && day >= closingDay) {
    return addMonths(base, 1);
  }
  return base;
}

export function parseMonthKey(key: string): { year: number; month: number } {
  const [y, m] = key.split("-").map(Number);
  return { year: y, month: m };
}

export function isValidMonthKey(key: string | undefined | null): key is string {
  if (!key || !/^\d{4}-\d{2}$/.test(key)) return false;
  const { year, month } = parseMonthKey(key);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
}

export function addMonths(key: string, delta: number): string {
  const { year, month } = parseMonthKey(key);
  const idx = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(idx / 12);
  const newMonth = ((idx % 12) + 12) % 12 + 1;
  return `${newYear}-${pad2(newMonth)}`;
}

export function monthLabel(key: string): string {
  const { year, month } = parseMonthKey(key);
  return `${MONTHS_LONG[month - 1]} ${year}`;
}

export function monthLabelShort(key: string): string {
  const { year, month } = parseMonthKey(key);
  return `${MONTHS_SHORT[month - 1]}/${String(year).slice(2)}`;
}

export function diffMonths(from: string, to: string): number {
  const a = parseMonthKey(from);
  const b = parseMonthKey(to);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function monthsBetween(from: string, count: number): string[] {
  return Array.from({ length: Math.max(count, 0) }, (_, i) => addMonths(from, i));
}

export function daysInMonth(key: string): number {
  const { year, month } = parseMonthKey(key);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Data de uma parcela dentro do mês (evita problemas de fuso). */
export function dateInMonth(key: string, day = 1): Date {
  const { year, month } = parseMonthKey(key);
  const safeDay = Math.min(Math.max(day, 1), daysInMonth(key));
  return new Date(Date.UTC(year, month - 1, safeDay, 12, 0, 0));
}

export function formatDateBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: BR_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: BR_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
