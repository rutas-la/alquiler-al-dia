import { addMonths, addMonthsYM, dateInMonth, daysBetween, monthsBetweenYM, ymOf } from './dates';
import { Cents, Charge, Contract, ISODate, Payment, Period, RentChange, YM } from './types';

export const ADJUST_METHOD_LABELS: Record<Contract['adjust_method'], string> = {
  none: 'Sin ajuste (monto fijo)',
  ratio: 'Por índice (ICL, CER, CVS…)',
  monthly: 'Por inflación mensual (IPC)',
  percent: 'Por porcentaje',
  manual: 'Lo escribo yo en cada ajuste',
};

/** Index suggestions per method, shown as chips. The user can type any other label. */
export const INDEX_SUGGESTIONS: Record<Contract['adjust_method'], string[]> = {
  none: [],
  ratio: ['ICL', 'CER', 'CVS', 'Casa Propia'],
  monthly: ['IPC'],
  percent: ['IRAV', 'IPC anual', 'INPC', 'Fijo'],
  manual: [],
};

/** Rent that applies to a month: the latest change effective on or before it, else the initial rent. */
export function rentAt(contract: Pick<Contract, 'initial_rent'>, changes: RentChange[], ym: YM): Cents {
  let best: RentChange | null = null;
  for (const c of changes) if (c.effective_ym <= ym && (!best || c.effective_ym > best.effective_ym || (c.effective_ym === best.effective_ym && c.created_at > best.created_at))) best = c;
  return best ? best.rent : contract.initial_rent;
}

/** Last month that pays rent under the contract (inclusive). */
export function lastYM(contract: Pick<Contract, 'end_date' | 'status' | 'ended_on'>): YM {
  const end = ymOf(contract.end_date);
  if (contract.status === 'ended' && contract.ended_on) {
    const e = ymOf(contract.ended_on);
    return e < end ? e : end;
  }
  return end;
}

/** Due date of a month: the due day, but never before the contract starts (a contract from the 12th due on the 10th). */
export function dueDateFor(contract: Pick<Contract, 'start_date' | 'due_day'>, ym: YM): ISODate {
  const d = dateInMonth(ym, contract.due_day);
  return d < contract.start_date ? contract.start_date : d;
}

/** Months whose rent should exist by `today`: from first_ym to the current month, within the contract. */
export function monthsDue(contract: Contract, today: ISODate): YM[] {
  const from = contract.first_ym > ymOf(contract.start_date) ? contract.first_ym : ymOf(contract.start_date);
  const cur = ymOf(today);
  const last = lastYM(contract) < cur ? lastYM(contract) : cur;
  const out: YM[] = [];
  for (let ym = from; ym <= last && out.length < 600; ym = addMonthsYM(ym, 1)) out.push(ym);
  return out;
}

export interface AdjustmentSlot {
  /** 1 for the first adjustment, 2 for the second... */
  n: number;
  /** First month with the new rent. */
  ym: YM;
  /** Date the index is read at (start date + n × every months). */
  date: ISODate;
  /** Previous adjustment date (or the contract start), for index ratios. */
  baseDate: ISODate;
}

/** All adjustment dates of the contract, in order. */
export function adjustmentSlots(contract: Contract): AdjustmentSlot[] {
  if (contract.adjust_method === 'none' || contract.adjust_every < 1) return [];
  const out: AdjustmentSlot[] = [];
  const last = ymOf(contract.end_date);
  const day = Number(contract.start_date.slice(8, 10));
  for (let n = 1; n < 400; n++) {
    const date = addMonths(contract.start_date, n * contract.adjust_every, day);
    if (ymOf(date) > last || date > contract.end_date) break;
    out.push({ n, ym: ymOf(date), date, baseDate: addMonths(contract.start_date, (n - 1) * contract.adjust_every, day) });
  }
  return out;
}

/**
 * The next adjustment that has not been applied: the first slot after the latest recorded change.
 * For a contract entered mid-way, adjustments up to (and including) the first tracked month are already
 * in the rent the owner typed for that month.
 */
export function nextAdjustment(contract: Contract, changes: RentChange[]): AdjustmentSlot | null {
  const mine = changes.filter((c) => c.contract_id === contract.id);
  const lastApplied = mine.reduce<YM>((m, c) => (c.effective_ym > m ? c.effective_ym : m), '');
  // the rent typed for a contract entered mid-way already includes every adjustment up to its first tracked month
  const included = contract.first_ym > ymOf(contract.start_date) ? contract.first_ym : '';
  const after = lastApplied > included ? lastApplied : included;
  return adjustmentSlots(contract).find((s) => s.ym > after && s.ym <= lastYM(contract)) ?? null;
}

export type AdjustState = { kind: 'due'; slot: AdjustmentSlot; monthsLate: number } | { kind: 'soon'; slot: AdjustmentSlot; inMonths: number } | { kind: 'none' };

/** 'due' when the adjustment month has arrived (or passed), 'soon' when it is next month. */
export function adjustState(contract: Contract, changes: RentChange[], today: ISODate): AdjustState {
  if (contract.status !== 'active') return { kind: 'none' };
  const slot = nextAdjustment(contract, changes);
  if (!slot) return { kind: 'none' };
  const diff = monthsBetweenYM(ymOf(today), slot.ym);
  if (diff <= 0) return { kind: 'due', slot, monthsLate: Math.abs(diff) };
  if (diff <= 1) return { kind: 'soon', slot, inMonths: diff };
  return { kind: 'none' };
}

/** Months of monthly variations used for an adjustment: `every` months ending `lag` months before it. */
export function monthlyWindow(slotYm: YM, every: number, lag: number): YM[] {
  const end = addMonthsYM(slotYm, -Math.max(1, lag));
  return Array.from({ length: every }, (_, i) => addMonthsYM(end, i - every + 1));
}

/** Compound factor of monthly percentages: [2, 3] → 1.02 × 1.03. */
export function compoundFactor(pcts: number[]): number {
  return pcts.reduce((f, p) => f * (1 + p / 100), 1);
}

export function ratioFactor(base: number, current: number): number {
  if (!(base > 0) || !(current > 0)) throw new Error('Los valores del índice deben ser mayores que cero');
  return current / base;
}

/** Applies a factor and rounds: to the cent, or up/down to the nearest multiple of `step` (in minor units). */
export function applyFactor(rent: Cents, factor: number, step: Cents = 0): Cents {
  const raw = rent * factor;
  if (!Number.isFinite(raw) || raw < 0) throw new Error('Resultado no válido');
  if (step > 0) return Math.max(step, Math.round(raw / step) * step);
  return Math.round(raw);
}

/** "+12,35 %" */
export function pctLabel(factor: number): string {
  const p = (factor - 1) * 100;
  const s = p.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${p >= 0 ? '+' : ''}${s} %`;
}

/** A factor that is surely a typo (rent multiplied by 20 or cut by more than half). */
export function suspiciousFactor(f: number): boolean {
  return !(f > 0.5 && f < 20);
}

// ---------- balances ----------
export interface PeriodTotals {
  rent: Cents;
  extras: Cents;
  due: Cents;
  paid: Cents;
  balance: Cents;
}

export function periodTotals(period: Period, charges: Charge[], payments: Payment[]): PeriodTotals {
  const extras = charges.filter((c) => c.period_id === period.id).reduce((a, c) => a + c.amount, 0);
  const paid = payments.filter((p) => p.period_id === period.id).reduce((a, p) => a + p.amount, 0);
  const due = period.rent + extras;
  return { rent: period.rent, extras, due, paid, balance: due - paid };
}

export type PeriodStatus = 'paid' | 'partial' | 'pending' | 'late';

export function periodStatus(period: Period, t: PeriodTotals, today: ISODate): PeriodStatus {
  if (t.balance <= 0) return 'paid';
  if (today > period.due_date) return 'late';
  return t.paid > 0 ? 'partial' : 'pending';
}

export const PERIOD_STATUS_LABELS: Record<PeriodStatus, string> = {
  paid: 'Pagado',
  partial: 'Pago parcial',
  pending: 'Por cobrar',
  late: 'Atrasado',
};

export function daysLate(period: Period, today: ISODate): number {
  return Math.max(0, daysBetween(period.due_date, today));
}

/** Suggested late interest: daily % over the unpaid rent (extras excluded), for the days late. */
export function lateFee(period: Period, t: PeriodTotals, dailyPct: number | null, today: ISODate): Cents {
  if (!dailyPct || dailyPct <= 0 || t.balance <= 0) return 0;
  const days = daysLate(period, today);
  if (!days) return 0;
  const base = Math.min(t.balance, period.rent);
  return Math.round((base * dailyPct * days) / 100);
}

/** Days until the contract ends (negative when it already ended). */
export function daysToEnd(contract: Contract, today: ISODate): number {
  return daysBetween(today, contract.end_date);
}

/** Totals by currency, e.g. { ARS: 120000, USD: 500 }. */
export function sumByCurrency(rows: { currency: string; amount: Cents }[]): Record<string, Cents> {
  const out: Record<string, Cents> = {};
  for (const r of rows) out[r.currency] = (out[r.currency] ?? 0) + r.amount;
  return out;
}
