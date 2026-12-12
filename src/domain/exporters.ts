import { ymLabel } from './dates';
import { centsToInput } from './money';
import { periodTotals } from './rent';
import { PAY_METHOD_LABELS } from './receipts';
import { Charge, Contract, Payment, Period, Property } from './types';

export interface Dataset {
  properties: Property[];
  contracts: Contract[];
  periods: Period[];
  charges: Charge[];
  payments: Payment[];
}

/** CSV cell: quoted, and a leading = + - @ neutralized so Excel never runs it as a formula. */
export function csvCell(v: string | number | null | undefined): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function index(d: Dataset) {
  const contracts = new Map(d.contracts.map((c) => [c.id, c]));
  const props = new Map(d.properties.map((p) => [p.id, p]));
  const periods = new Map(d.periods.map((p) => [p.id, p]));
  return { contracts, props, periods };
}

/** One row per payment: date, property, tenant, month, amount, method, receipt. Separator ';' (Excel in Spanish). */
export function paymentsCsv(d: Dataset): string {
  const { contracts, props, periods } = index(d);
  const head = ['Fecha', 'Inmueble', 'Inquilino', 'Mes', 'Moneda', 'Monto', 'Forma de pago', 'Recibo', 'Nota'];
  const rows = [...d.payments]
    .sort((a, b) => (a.paid_on === b.paid_on ? a.receipt_no - b.receipt_no : a.paid_on < b.paid_on ? -1 : 1))
    .map((p) => {
      const per = periods.get(p.period_id);
      const c = per ? contracts.get(per.contract_id) : undefined;
      const prop = c ? props.get(c.property_id) : undefined;
      return [p.paid_on, prop?.name ?? '', c?.tenant_name ?? '', per ? ymLabel(per.ym) : '', c?.currency ?? '', c ? centsToInput(p.amount, c.currency) : p.amount,
        PAY_METHOD_LABELS[p.method], p.receipt_no, p.notes ?? ''];
    });
  return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}

export interface AnnualRow {
  property: Property;
  currency: string;
  /** Rent + extras owed for months of the year. */
  billed: number;
  /** Payments received during the year (by payment date). */
  collected: number;
  /** Unpaid balance of the year's months. */
  pending: number;
  /** Collected by month 1..12 (payment date). */
  byMonth: number[];
}

/** Yearly summary per property and currency: what was billed, collected (cash basis) and is still owed. */
export function annualReport(d: Dataset, year: number): AnnualRow[] {
  const { contracts, props, periods } = index(d);
  const rows = new Map<string, AnnualRow>();
  const row = (c: Contract): AnnualRow | null => {
    const property = props.get(c.property_id);
    if (!property) return null;
    const key = `${property.id}|${c.currency}`;
    if (!rows.has(key)) rows.set(key, { property, currency: c.currency, billed: 0, collected: 0, pending: 0, byMonth: Array(12).fill(0) });
    return rows.get(key)!;
  };
  const y = String(year);
  for (const per of d.periods) {
    if (!per.ym.startsWith(y)) continue;
    const c = contracts.get(per.contract_id);
    const r = c && row(c);
    if (!r) continue;
    const t = periodTotals(per, d.charges, d.payments);
    r.billed += t.due;
    r.pending += Math.max(0, t.balance);
  }
  for (const p of d.payments) {
    if (!p.paid_on.startsWith(y)) continue;
    const per = periods.get(p.period_id);
    const c = per && contracts.get(per.contract_id);
    const r = c && row(c);
    if (!r) continue;
    r.collected += p.amount;
    r.byMonth[Number(p.paid_on.slice(5, 7)) - 1] += p.amount;
  }
  return [...rows.values()].sort((a, b) => a.property.name.localeCompare(b.property.name, 'es') || a.currency.localeCompare(b.currency));
}
