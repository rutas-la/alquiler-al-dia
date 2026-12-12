export type ISODate = string; // YYYY-MM-DD
export type YM = string; // YYYY-MM
export type Cents = number; // integer amount in minor units of the contract currency

export interface Property {
  id: string;
  name: string;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * How the rent is updated:
 * - none: fixed rent for the whole contract
 * - ratio: index level at the adjustment date / level at the previous one (ICL, CER, CVS, Casa Propia...)
 * - monthly: compound of the monthly variations (IPC de INDEC, for example)
 * - percent: a percentage typed at each adjustment or agreed in the contract (IRAV, INPC, fixed 10%...)
 * - manual: the owner types the new amount
 */
export type AdjustMethod = 'none' | 'ratio' | 'monthly' | 'percent' | 'manual';

export type ContractStatus = 'active' | 'ended';

export interface Contract {
  id: string;
  property_id: string;
  tenant_name: string;
  tenant_phone: string | null;
  tenant_doc: string | null;
  start_date: ISODate;
  end_date: ISODate;
  /** Day of the month the rent is due (1-28). */
  due_day: number;
  currency: string;
  /** Rent at the start (or the rent in force when the contract was entered in the app). */
  initial_rent: Cents;
  adjust_method: AdjustMethod;
  /** Label of the index: ICL, IPC, CVS, CER, IRAV, INPC... */
  index_code: string | null;
  /** Months between adjustments (1-24). */
  adjust_every: number;
  /** Agreed percentage for the 'percent' method, if fixed. */
  fixed_pct: number | null;
  /** For 'monthly': how many months before the adjustment the last variation used is (1 or 2). */
  index_lag: number;
  /** First month whose rent is tracked in the app. */
  first_ym: YM;
  deposit: Cents;
  /** Daily late interest in percent (0.1 = 0,1 % per day), if agreed. */
  late_daily_pct: number | null;
  status: ContractStatus;
  ended_on: ISODate | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface RentChange {
  id: string;
  contract_id: string;
  /** First month that pays the new rent. */
  effective_ym: YM;
  prev_rent: Cents;
  rent: Cents;
  factor: number | null;
  detail: string | null;
  created_at: string;
}

export interface Period {
  id: string;
  contract_id: string;
  ym: YM;
  due_date: ISODate;
  rent: Cents;
  /** 1 when the owner typed this month's rent by hand: adjustments and contract edits leave it alone. */
  rent_manual: number;
  created_at: string;
}

export interface Charge {
  id: string;
  period_id: string;
  description: string;
  amount: Cents;
  created_at: string;
}

export type PayMethod = 'cash' | 'transfer' | 'other';

export interface Payment {
  id: string;
  period_id: string;
  paid_on: ISODate;
  amount: Cents;
  method: PayMethod;
  receipt_no: number;
  notes: string | null;
  created_at: string;
}

export interface IndexValue {
  code: string;
  /** YYYY-MM-DD for index levels, YYYY-MM for monthly variations. */
  key: string;
  value: number;
}
