import { ISODate } from './types';

const RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidISODate(s: string): boolean {
  const m = RE.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function parse(s: ISODate): Date {
  if (!isValidISODate(s)) throw new Error(`Fecha inválida: ${s}`);
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function todayISO(now: Date = new Date()): ISODate {
  // Local calendar date of the device
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(s: ISODate, days: number): ISODate {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + days);
  return fmt(d);
}

/** Adds months clamping to the last day of the month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(s: ISODate, months: number, anchorDay?: number): ISODate {
  const d = parse(s);
  const day = anchorDay ?? d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return fmt(target);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
}

export function formatDateHuman(s: ISODate, locale = 'es'): string {
  return parse(s).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Reads a date the way people type it: "23/12", "23/12/2026", "23-12-26", "2026-12-23".
 * Day first (Latin America and Spain). Without a year, the next such date from `today` (never in the past),
 * or with `past` the last one (never in the future).
 */
export function parseDateInput(input: string, today: ISODate, past = false): ISODate | null {
  const s = (input ?? '').trim();
  if (isValidISODate(s)) return s;
  const m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(s);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (m[3]) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const iso = `${y}-${pad(mo)}-${pad(d)}`;
    return isValidISODate(iso) ? iso : null;
  }
  const y = Number(today.slice(0, 4));
  for (const year of past ? [y, y - 1] : [y, y + 1]) {
    const iso = `${year}-${pad(mo)}-${pad(d)}`;
    if (isValidISODate(iso) && (past ? iso <= today : iso >= today)) return iso;
  }
  return null;
}

/** "23/12/2026" */
export function formatDateShort(s: ISODate): string {
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}

// ---------- months (YYYY-MM) ----------
const YM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isValidYM(s: unknown): s is string {
  return typeof s === 'string' && YM_RE.test(s);
}

export function ymOf(date: ISODate): string {
  return date.slice(0, 7);
}

export function addMonthsYM(ym: string, n: number): string {
  if (!isValidYM(ym)) throw new Error(`Mes inválido: ${ym}`);
  const [y, m] = ym.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Months from a to b (b - a). */
export function monthsBetweenYM(a: string, b: string): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "diciembre 2026" */
export function ymLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** "dic 2026" */
export function ymShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${y}`;
}

/** Day `day` of the month, clamped to the last day (31 in February → 28/29). */
export function dateInMonth(ym: string, day: number): ISODate {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${String(Math.min(Math.max(1, day), last)).padStart(2, '0')}`;
}

/** Reads "12/2026", "12/26", "2026-12", "dic 2026" style months. */
export function parseYMInput(input: string): string | null {
  const s = (input ?? '').trim().toLowerCase();
  if (isValidYM(s)) return s;
  let m = /^(\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s);
  if (m) {
    const y = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    const ym = `${y}-${String(Number(m[1])).padStart(2, '0')}`;
    return isValidYM(ym) ? ym : null;
  }
  m = /^([a-záéíóú]+)\.?\s+(\d{4})$/.exec(s);
  if (m) {
    const idx = MONTH_NAMES.findIndex((n) => n.startsWith(m![1].slice(0, 3)) && m![1].length >= 3 && n.startsWith(m![1]));
    if (idx >= 0) return `${m[2]}-${String(idx + 1).padStart(2, '0')}`;
  }
  return null;
}
