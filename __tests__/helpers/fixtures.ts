import { Contract, Period, RentChange } from '../../src/domain/types';

export function contract(over: Partial<Contract> = {}): Contract {
  return {
    id: 'c1', property_id: 'p1', tenant_name: 'Lucía Benítez', tenant_phone: '11 5555-1234', tenant_doc: null,
    start_date: '2026-03-01', end_date: '2028-02-29', due_day: 10, currency: 'ARS', initial_rent: 50000000,
    adjust_method: 'monthly', index_code: 'IPC', adjust_every: 3, fixed_pct: null, index_lag: 2, first_ym: '2026-03', deposit: 0,
    late_daily_pct: null, status: 'active', ended_on: null, notes: null, created_at: '2026-03-01T00:00:00Z', updated_at: '2026-03-01T00:00:00Z',
    ...over,
  };
}

export function change(effective_ym: string, rent: number, over: Partial<RentChange> = {}): RentChange {
  return { id: `ch-${effective_ym}`, contract_id: 'c1', effective_ym, prev_rent: 0, rent, factor: null, detail: null, created_at: `${effective_ym}-01T00:00:00Z`, ...over };
}

export function period(ym: string, rent: number, over: Partial<Period> = {}): Period {
  return { id: `per-${ym}`, contract_id: 'c1', ym, due_date: `${ym}-10`, rent, rent_manual: 0, created_at: '2026-01-01T00:00:00Z', ...over };
}
