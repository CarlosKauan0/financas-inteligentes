/** Utilidades de mês (chave YYYY-MM) — timezone-safe, sem dependências. */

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

export function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function currentMonthKey(): string {
  return toMonthKey(new Date());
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
  const newMonth = (idx % 12) + 1;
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
  return new Date(year, month, 0).getDate();
}

/** Data de uma parcela dentro do mês (evita problemas de fuso). */
export function dateInMonth(key: string, day = 1): Date {
  const { year, month } = parseMonthKey(key);
  const safeDay = Math.min(Math.max(day, 1), daysInMonth(key));
  return new Date(Date.UTC(year, month - 1, safeDay, 12, 0, 0));
}

export function formatDateBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}
