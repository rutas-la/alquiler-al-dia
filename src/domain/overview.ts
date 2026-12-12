import { daysBetween, ymOf } from './dates';
import { adjustState, AdjustState, daysLate, daysToEnd, periodStatus, PeriodStatus, periodTotals, PeriodTotals, sumByCurrency } from './rent';
import { Charge, Contract, Payment, Period, Property, RentChange } from './types';

export interface Data {
  properties: Property[];
  contracts: Contract[];
  changes: RentChange[];
  periods: Period[];
  charges: Charge[];
  payments: Payment[];
}

export interface PeriodRow {
  period: Period;
  contract: Contract;
  property: Property;
  totals: PeriodTotals;
  status: PeriodStatus;
  daysLate: number;
}

export interface PropertyRow {
  property: Property;
  contract: Contract | null;
  current: PeriodRow | null;
  /** Unpaid balance of every month of the active contract, in its currency. */
  debt: number;
  /** What former tenants of this property still owe, by currency. */
  pastDebt: Record<string, number>;
  lateMonths: number;
  adjust: AdjustState;
}

export type Alert =
  | { kind: 'late'; row: PeriodRow }
  | { kind: 'due_soon'; row: PeriodRow; inDays: number }
  | { kind: 'adjust'; contract: Contract; property: Property; state: Exclude<AdjustState, { kind: 'none' }> }
  | { kind: 'ending'; contract: Contract; property: Property; inDays: number };

export function periodRows(d: Data, today: string): PeriodRow[] {
  const contracts = new Map(d.contracts.map((c) => [c.id, c]));
  const props = new Map(d.properties.map((p) => [p.id, p]));
  const out: PeriodRow[] = [];
  for (const period of d.periods) {
    const contract = contracts.get(period.contract_id);
    const property = contract && props.get(contract.property_id);
    if (!contract || !property) continue;
    const totals = periodTotals(period, d.charges, d.payments);
    out.push({ period, contract, property, totals, status: periodStatus(period, totals, today), daysLate: totals.balance > 0 ? daysLate(period, today) : 0 });
  }
  return out.sort((a, b) => (a.period.ym === b.period.ym ? a.property.name.localeCompare(b.property.name, 'es') : a.period.ym < b.period.ym ? 1 : -1));
}

export function activeContract(d: Pick<Data, 'contracts'>, propertyId: string): Contract | null {
  return d.contracts.find((c) => c.property_id === propertyId && c.status === 'active') ?? null;
}

export function propertyRows(d: Data, rows: PeriodRow[], today: string): PropertyRow[] {
  const cur = ymOf(today);
  return d.properties.map((property) => {
    const contract = activeContract(d, property.id);
    const mine = contract ? rows.filter((r) => r.contract.id === contract.id) : [];
    const current = mine.find((r) => r.period.ym === cur) ?? mine[0] ?? null;
    return {
      property,
      contract,
      current,
      debt: mine.reduce((a, r) => a + Math.max(0, r.status === 'late' ? r.totals.balance : 0), 0),
      lateMonths: mine.filter((r) => r.status === 'late').length,
      pastDebt: sumByCurrency(
        rows.filter((r) => r.property.id === property.id && r.contract.status === 'ended' && r.totals.balance > 0).map((r) => ({ currency: r.contract.currency, amount: r.totals.balance })),
      ),
      adjust: contract ? adjustState(contract, d.changes, today) : { kind: 'none' },
    };
  });
}

/** Everything that needs the owner's attention, most urgent first. */
export function alerts(d: Data, rows: PeriodRow[], today: string): Alert[] {
  const props = new Map(d.properties.map((p) => [p.id, p]));
  const out: Alert[] = [];
  for (const r of rows) {
    if (r.contract.status !== 'active' && r.status !== 'late') continue;
    if (r.status === 'late') out.push({ kind: 'late', row: r });
    else if (r.status !== 'paid') {
      const inDays = daysBetween(today, r.period.due_date);
      if (inDays <= 7) out.push({ kind: 'due_soon', row: r, inDays });
    }
  }
  for (const c of d.contracts) {
    const property = props.get(c.property_id);
    if (!property || c.status !== 'active') continue;
    const st = adjustState(c, d.changes, today);
    if (st.kind !== 'none') out.push({ kind: 'adjust', contract: c, property, state: st });
    const end = daysToEnd(c, today);
    if (end <= 60) out.push({ kind: 'ending', contract: c, property, inDays: end });
  }
  const rank = (a: Alert) =>
    a.kind === 'late' ? 0 : a.kind === 'adjust' && a.state.kind === 'due' ? 1 : a.kind === 'ending' && a.inDays < 0 ? 2 : a.kind === 'due_soon' ? 3 : a.kind === 'ending' ? 4 : 5;
  return out.sort((a, b) => rank(a) - rank(b) || (a.kind === 'late' && b.kind === 'late' ? b.row.daysLate - a.row.daysLate : 0));
}

/** This month: what is billed and collected for the current month, and total debt, by currency. */
export function monthSummary(rows: PeriodRow[], today: string) {
  const cur = ymOf(today);
  const month = rows.filter((r) => r.period.ym === cur);
  return {
    billed: sumByCurrency(month.map((r) => ({ currency: r.contract.currency, amount: r.totals.due }))),
    collected: sumByCurrency(month.map((r) => ({ currency: r.contract.currency, amount: Math.min(r.totals.paid, r.totals.due) }))),
    pending: sumByCurrency(month.map((r) => ({ currency: r.contract.currency, amount: Math.max(0, r.totals.balance) }))),
    debt: sumByCurrency(rows.filter((r) => r.status === 'late').map((r) => ({ currency: r.contract.currency, amount: r.totals.balance }))),
  };
}
