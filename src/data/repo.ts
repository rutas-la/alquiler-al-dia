import { addMonthsYM, isValidISODate, isValidYM, ymOf } from '../domain/dates';
import { CURRENCIES } from '../domain/money';
import { applyFactor, dueDateFor, lastYM, monthsDue, rentAt } from '../domain/rent';
import { AdjustMethod, Cents, Charge, Contract, IndexValue, ISODate, Payment, PayMethod, Period, Property, RentChange, YM } from '../domain/types';
import { SqlDb } from './db';

export type IdFn = () => string;
export type ClockFn = () => string;

export interface Settings {
  /** Owner name, printed on receipts. */
  ownerName: string;
  /** Owner DNI / CUIT / NIF, optional, printed on receipts. */
  ownerDoc: string;
  /** Default currency for new contracts. */
  currency: string;
  countryCode: string; // phone prefix for WhatsApp, e.g. "54"
  /** Next receipt number. */
  nextReceipt: number;
  /** Day the last backup file was shared (YYYY-MM-DD), '' if never. */
  lastBackupAt: string;
  /** Last known Pro state, so a subscriber never sees the paywall while the store answers (or offline). */
  proCache: boolean;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  ownerName: '',
  ownerDoc: '',
  currency: 'ARS',
  countryCode: '',
  nextReceipt: 1,
  lastBackupAt: '',
  proCache: false,
  onboarded: false,
};

export const LIMITS = {
  name: 80,
  address: 140,
  phone: 30,
  doc: 30,
  notes: 500,
  index: 20,
  maxMoney: 1e13,
  maxPct: 1000,
  maxReceipt: 99999999,
};

export class ValidationError extends Error {}

function cleanText(s: string | null | undefined, max: number): string | null {
  const t = (s ?? '').trim();
  if (!t) return null;
  return t.slice(0, max);
}

function req(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new ValidationError(msg);
}

export const isMoney = (v: unknown, allowZero = true) =>
  typeof v === 'number' && Number.isSafeInteger(v) && (allowZero ? v >= 0 : v > 0) && v <= LIMITS.maxMoney;
const METHODS: AdjustMethod[] = ['none', 'ratio', 'monthly', 'percent', 'manual'];
const PAY_METHODS: PayMethod[] = ['cash', 'transfer', 'other'];

export interface PropertyInput {
  name: string;
  address?: string | null;
  notes?: string | null;
}

export interface ContractInput {
  property_id: string;
  tenant_name: string;
  tenant_phone?: string | null;
  tenant_doc?: string | null;
  start_date: ISODate;
  end_date: ISODate;
  due_day: number;
  currency: string;
  initial_rent: Cents;
  adjust_method: AdjustMethod;
  index_code?: string | null;
  adjust_every?: number;
  fixed_pct?: number | null;
  index_lag?: number;
  first_ym?: YM;
  deposit?: Cents;
  late_daily_pct?: number | null;
  notes?: string | null;
}

export interface PaymentInput {
  paid_on: ISODate;
  amount: Cents;
  method?: PayMethod;
  notes?: string | null;
}

const PROP_COLS = 'id,name,address,notes,created_at,updated_at';
const CON_COLS =
  'id,property_id,tenant_name,tenant_phone,tenant_doc,start_date,end_date,due_day,currency,initial_rent,adjust_method,index_code,adjust_every,fixed_pct,index_lag,first_ym,deposit,late_daily_pct,status,ended_on,notes,created_at,updated_at';
const CHG_COLS = 'id,contract_id,effective_ym,prev_rent,rent,factor,detail,created_at';
const PER_COLS = 'id,contract_id,ym,due_date,rent,rent_manual,created_at';
const CHA_COLS = 'id,period_id,description,amount,created_at';
const PAY_COLS = 'id,period_id,paid_on,amount,method,receipt_no,notes,created_at';

export class Repo {
  constructor(private db: SqlDb, private newId: IdFn, private now: ClockFn = () => new Date().toISOString()) {}

  // ---------- properties ----------
  listProperties(): Promise<Property[]> {
    return this.db.getAllAsync<Property>(`SELECT ${PROP_COLS} FROM properties ORDER BY name COLLATE NOCASE`);
  }

  async countProperties(): Promise<number> {
    const r = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM properties');
    return r?.n ?? 0;
  }

  private checkProperty(input: PropertyInput) {
    const name = cleanText(input.name, LIMITS.name);
    req(name, 'Escribe un nombre para el inmueble (ej.: Depto Palermo)');
    return { name, address: cleanText(input.address, LIMITS.address), notes: cleanText(input.notes, LIMITS.notes) };
  }

  async createProperty(input: PropertyInput): Promise<Property> {
    const v = this.checkProperty(input);
    const ts = this.now();
    const p: Property = { id: this.newId(), ...v, created_at: ts, updated_at: ts };
    await this.db.runAsync(`INSERT INTO properties (${PROP_COLS}) VALUES (?,?,?,?,?,?)`, [p.id, p.name, p.address, p.notes, ts, ts]);
    return p;
  }

  async updateProperty(id: string, input: PropertyInput): Promise<void> {
    const v = this.checkProperty(input);
    const r = await this.db.runAsync('UPDATE properties SET name=?,address=?,notes=?,updated_at=? WHERE id=?', [v.name, v.address, v.notes, this.now(), id]);
    req(r.changes === 1, 'El inmueble ya no existe');
  }

  /** Deletes the property with its contracts, months, charges and payments. */
  async deleteProperty(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM properties WHERE id=?', [id]);
  }

  // ---------- contracts ----------
  listContracts(): Promise<Contract[]> {
    return this.db.getAllAsync<Contract>(`SELECT ${CON_COLS} FROM contracts ORDER BY start_date DESC, created_at DESC`);
  }

  getContract(id: string): Promise<Contract | null> {
    return this.db.getFirstAsync<Contract>(`SELECT ${CON_COLS} FROM contracts WHERE id=?`, [id]);
  }

  private checkContract(input: ContractInput) {
    const tenant = cleanText(input.tenant_name, LIMITS.name);
    req(tenant, 'Escribe el nombre del inquilino');
    req(isValidISODate(input.start_date), 'La fecha de inicio no es válida');
    req(isValidISODate(input.end_date), 'La fecha de fin no es válida');
    req(input.end_date >= input.start_date, 'El contrato no puede terminar antes de empezar');
    req(Number.isInteger(input.due_day) && input.due_day >= 1 && input.due_day <= 28, 'El día de vencimiento debe ser entre 1 y 28');
    req(CURRENCIES.some((c) => c.code === input.currency), 'Moneda no válida');
    req(isMoney(input.initial_rent, false), 'Escribe el monto del alquiler');
    req(METHODS.includes(input.adjust_method), 'Elige cómo se ajusta el alquiler');
    const every = input.adjust_method === 'none' ? 12 : input.adjust_every ?? 12;
    req(Number.isInteger(every) && every >= 1 && every <= 24, 'Cada cuántos meses se ajusta: entre 1 y 24');
    const fixed = input.adjust_method === 'percent' ? input.fixed_pct ?? null : null;
    req(fixed === null || (typeof fixed === 'number' && Number.isFinite(fixed) && fixed > -100 && fixed <= LIMITS.maxPct), 'El porcentaje no es válido');
    const lag = input.index_lag ?? 2;
    req(Number.isInteger(lag) && lag >= 1 && lag <= 3, 'Desfase de meses no válido');
    const startYm = ymOf(input.start_date);
    const first = input.first_ym ?? startYm;
    req(isValidYM(first), 'El mes desde el que llevas los cobros no es válido');
    req(first <= ymOf(input.end_date), 'El mes desde el que llevas los cobros es posterior al fin del contrato');
    const deposit = input.deposit ?? 0;
    req(isMoney(deposit), 'El depósito no es válido');
    const late = input.late_daily_pct ?? null;
    req(late === null || (typeof late === 'number' && Number.isFinite(late) && late >= 0 && late <= 10), 'El interés por atraso debe ser entre 0 y 10 % por día');
    return {
      property_id: input.property_id,
      tenant_name: tenant,
      tenant_phone: cleanText(input.tenant_phone, LIMITS.phone),
      tenant_doc: cleanText(input.tenant_doc, LIMITS.doc),
      start_date: input.start_date,
      end_date: input.end_date,
      due_day: input.due_day,
      currency: input.currency,
      initial_rent: input.initial_rent,
      adjust_method: input.adjust_method,
      index_code: input.adjust_method === 'none' ? null : cleanText(input.index_code, LIMITS.index),
      adjust_every: every,
      fixed_pct: fixed,
      index_lag: lag,
      first_ym: first < startYm ? startYm : first,
      deposit,
      late_daily_pct: late || null,
      notes: cleanText(input.notes, LIMITS.notes),
    };
  }

  async createContract(input: ContractInput): Promise<Contract> {
    const v = this.checkContract(input);
    const ts = this.now();
    const c: Contract = { id: this.newId(), ...v, status: 'active', ended_on: null, created_at: ts, updated_at: ts };
    await this.db.withTransactionAsync(async (tx) => {
      const prop = await tx.getFirstAsync<{ id: string }>('SELECT id FROM properties WHERE id=?', [v.property_id]);
      req(prop, 'El inmueble ya no existe');
      const active = await tx.getFirstAsync<{ id: string }>("SELECT id FROM contracts WHERE property_id=? AND status='active'", [v.property_id]);
      req(!active, 'Este inmueble ya tiene un contrato activo. Termínalo antes de cargar uno nuevo.');
      await tx.runAsync(`INSERT INTO contracts (${CON_COLS}) VALUES (${CON_COLS.split(',').map(() => '?').join(',')})`, CON_COLS.split(',').map((k) => (c as unknown as Record<string, string | number | null>)[k]));
    });
    return c;
  }

  /**
   * Updates the contract. Months already created follow the new due day; months without payments
   * follow the new rent and dates. Months with payments are never deleted.
   */
  async updateContract(id: string, input: Omit<ContractInput, 'property_id'>): Promise<void> {
    const cur = await this.getContract(id);
    req(cur, 'El contrato ya no existe');
    const v = this.checkContract({ ...input, property_id: cur.property_id });
    if (v.currency !== cur.currency) {
      const used = await this.db.getFirstAsync<{ n: number }>(
        'SELECT (SELECT COUNT(*) FROM periods p WHERE p.contract_id=? AND (EXISTS (SELECT 1 FROM payments x WHERE x.period_id=p.id) OR EXISTS (SELECT 1 FROM charges x WHERE x.period_id=p.id))) + (SELECT COUNT(*) FROM rent_changes WHERE contract_id=?) AS n',
        [id, id],
      );
      req(!used?.n, 'No puedes cambiar la moneda de un contrato que ya tiene cobros, cargos o ajustes anotados.');
    }
    await this.db.withTransactionAsync(async (tx) => {
      const sets = Object.keys(v).filter((k) => k !== 'property_id');
      await tx.runAsync(`UPDATE contracts SET ${sets.map((k) => `${k}=?`).join(',')},updated_at=? WHERE id=?`, [
        ...sets.map((k) => (v as unknown as Record<string, string | number | null>)[k]),
        this.now(),
        id,
      ]);
      const next = (await tx.getFirstAsync<Contract>(`SELECT ${CON_COLS} FROM contracts WHERE id=?`, [id]))!;
      // a corrected initial rent flows through the adjustments already applied (each keeps its percentage)
      if (cur.initial_rent !== next.initial_rent) await this.rechain(tx, next);
      const changes = await tx.getAllAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes WHERE contract_id=?`, [id]);
      const periods = await tx.getAllAsync<Period & { used: number }>(
        `SELECT ${PER_COLS.split(',').map((c) => `p.${c}`).join(',')}, (SELECT COUNT(*) FROM payments x WHERE x.period_id=p.id) + (SELECT COUNT(*) FROM charges x WHERE x.period_id=p.id) AS used FROM periods p WHERE p.contract_id=?`,
        [id],
      );
      const from = next.first_ym;
      const to = lastYM(next);
      for (const p of periods) {
        // months outside the new range go away only if nothing was written in them (no payment, no charge)
        if (p.used === 0 && (p.ym < from || p.ym > to)) {
          await tx.runAsync('DELETE FROM periods WHERE id=?', [p.id]);
          continue;
        }
        const rent = !p.rent_manual && (cur.initial_rent !== next.initial_rent || cur.currency !== next.currency) ? rentAt(next, changes, p.ym) : p.rent;
        await tx.runAsync('UPDATE periods SET due_date=?, rent=? WHERE id=?', [dueDateFor(next, p.ym), rent, p.id]);
      }
    });
  }

  /** Ends the contract on a date: no more months after it (unpaid future months are removed). */
  async endContract(id: string, on: ISODate): Promise<void> {
    req(isValidISODate(on), 'La fecha no es válida');
    const cur = await this.getContract(id);
    req(cur, 'El contrato ya no existe');
    req(on >= cur.start_date, 'La fecha de fin no puede ser anterior al inicio del contrato');
    await this.db.withTransactionAsync(async (tx) => {
      await tx.runAsync("UPDATE contracts SET status='ended', ended_on=?, updated_at=? WHERE id=?", [on, this.now(), id]);
      await tx.runAsync(
        'DELETE FROM periods WHERE contract_id=? AND ym>? AND NOT EXISTS (SELECT 1 FROM payments x WHERE x.period_id=periods.id) AND NOT EXISTS (SELECT 1 FROM charges x WHERE x.period_id=periods.id)',
        [id, ymOf(on)],
      );
    });
  }

  async reopenContract(id: string): Promise<void> {
    const cur = await this.getContract(id);
    req(cur, 'El contrato ya no existe');
    const other = await this.db.getFirstAsync<{ id: string }>("SELECT id FROM contracts WHERE property_id=? AND status='active' AND id<>?", [cur.property_id, id]);
    req(!other, 'El inmueble ya tiene otro contrato activo');
    await this.db.runAsync("UPDATE contracts SET status='active', ended_on=NULL, updated_at=? WHERE id=?", [this.now(), id]);
  }

  async deleteContract(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM contracts WHERE id=?', [id]);
  }

  // ---------- months ----------
  listPeriods(): Promise<Period[]> {
    return this.db.getAllAsync<Period>(`SELECT ${PER_COLS} FROM periods ORDER BY ym DESC, due_date`);
  }

  /** Creates the months that should exist by today for every contract. Idempotent. Returns how many were created. */
  async syncPeriods(today: ISODate): Promise<number> {
    let created = 0;
    await this.db.withTransactionAsync(async (tx) => {
      const contracts = await tx.getAllAsync<Contract>(`SELECT ${CON_COLS} FROM contracts`);
      const changes = await tx.getAllAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes`);
      const existing = await tx.getAllAsync<{ contract_id: string; ym: string }>('SELECT contract_id, ym FROM periods');
      const have = new Set(existing.map((e) => `${e.contract_id}|${e.ym}`));
      for (const c of contracts) {
        const mine = changes.filter((x) => x.contract_id === c.id);
        for (const ym of monthsDue(c, today)) {
          if (have.has(`${c.id}|${ym}`)) continue;
          await tx.runAsync(`INSERT OR IGNORE INTO periods (${PER_COLS}) VALUES (?,?,?,?,?,0,?)`, [this.newId(), c.id, ym, dueDateFor(c, ym), rentAt(c, mine, ym), this.now()]);
          created++;
        }
      }
    });
    return created;
  }

  async setPeriodRent(id: string, rent: Cents): Promise<void> {
    req(isMoney(rent), 'Monto no válido');
    const r = await this.db.runAsync('UPDATE periods SET rent=?, rent_manual=1 WHERE id=?', [rent, id]);
    req(r.changes === 1, 'El mes ya no existe');
  }

  // ---------- rent changes ----------
  listChanges(): Promise<RentChange[]> {
    return this.db.getAllAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes ORDER BY effective_ym DESC, created_at DESC`);
  }

  /** Records an adjustment and updates the rent of that month and the following ones already created. */
  async applyAdjustment(contractId: string, a: { effective_ym: YM; rent: Cents; factor?: number | null; detail?: string | null }): Promise<RentChange> {
    const c = await this.getContract(contractId);
    req(c, 'El contrato ya no existe');
    req(isValidYM(a.effective_ym), 'El mes no es válido');
    req(a.effective_ym > ymOf(c.start_date) && a.effective_ym <= ymOf(c.end_date), 'El ajuste tiene que caer dentro del contrato');
    req(isMoney(a.rent, false), 'El nuevo monto no es válido');
    const factor = a.factor ?? null;
    req(factor === null || (Number.isFinite(factor) && factor > 0), 'El factor no es válido');
    const changes = await this.db.getAllAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes WHERE contract_id=?`, [contractId]);
    req(!changes.some((x) => x.effective_ym === a.effective_ym), 'Ya hay un ajuste para ese mes. Bórralo antes de cargar otro.');
    const ch: RentChange = {
      id: this.newId(),
      contract_id: contractId,
      effective_ym: a.effective_ym,
      prev_rent: rentAt(c, changes, addMonthsYM(a.effective_ym, -1)),
      rent: a.rent,
      factor,
      detail: cleanText(a.detail, 200),
      created_at: this.now(),
    };
    await this.db.withTransactionAsync(async (tx) => {
      await tx.runAsync(`INSERT INTO rent_changes (${CHG_COLS}) VALUES (?,?,?,?,?,?,?,?)`, [ch.id, ch.contract_id, ch.effective_ym, ch.prev_rent, ch.rent, ch.factor, ch.detail, ch.created_at]);
      await this.recomputeRents(tx, c, a.effective_ym);
    });
    return ch;
  }

  /** Removes the latest adjustment of a contract; months from it on go back to the previous rent. */
  async deleteChange(id: string): Promise<void> {
    const ch = await this.db.getFirstAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes WHERE id=?`, [id]);
    if (!ch) return;
    const later = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM rent_changes WHERE contract_id=? AND effective_ym>?', [ch.contract_id, ch.effective_ym]);
    req(!later?.n, 'Solo puedes borrar el último ajuste. Borra primero los posteriores.');
    const c = await this.getContract(ch.contract_id);
    await this.db.withTransactionAsync(async (tx) => {
      await tx.runAsync('DELETE FROM rent_changes WHERE id=?', [id]);
      if (c) await this.recomputeRents(tx, c, ch.effective_ym);
    });
  }

  private async recomputeRents(tx: SqlDb, c: Contract, fromYm: YM) {
    const changes = await tx.getAllAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes WHERE contract_id=?`, [c.id]);
    const periods = await tx.getAllAsync<Period>(`SELECT ${PER_COLS} FROM periods WHERE contract_id=? AND ym>=? AND rent_manual=0`, [c.id, fromYm]);
    for (const p of periods) await tx.runAsync('UPDATE periods SET rent=? WHERE id=?', [rentAt(c, changes, p.ym), p.id]);
  }

  /** Recomputes every adjustment from the initial rent, keeping each one's factor (manual amounts stay as typed). */
  private async rechain(tx: SqlDb, c: Contract) {
    const changes = await tx.getAllAsync<RentChange>(`SELECT ${CHG_COLS} FROM rent_changes WHERE contract_id=? ORDER BY effective_ym, created_at`, [c.id]);
    let prev = c.initial_rent;
    for (const ch of changes) {
      const rent = ch.factor !== null && ch.factor > 0 ? applyFactor(prev, ch.factor) : ch.rent;
      await tx.runAsync('UPDATE rent_changes SET prev_rent=?, rent=? WHERE id=?', [prev, rent, ch.id]);
      prev = rent;
    }
  }

  // ---------- extra charges (expensas, servicios, punitorios) ----------
  listCharges(): Promise<Charge[]> {
    return this.db.getAllAsync<Charge>(`SELECT ${CHA_COLS} FROM charges ORDER BY created_at`);
  }

  async addCharge(periodId: string, description: string, amount: Cents): Promise<Charge> {
    const d = cleanText(description, LIMITS.name);
    req(d, 'Escribe el concepto (ej.: Expensas)');
    req(isMoney(amount, false), 'Escribe un monto válido');
    const p = await this.db.getFirstAsync<{ id: string }>('SELECT id FROM periods WHERE id=?', [periodId]);
    req(p, 'El mes ya no existe');
    const c: Charge = { id: this.newId(), period_id: periodId, description: d, amount, created_at: this.now() };
    await this.db.runAsync(`INSERT INTO charges (${CHA_COLS}) VALUES (?,?,?,?,?)`, [c.id, c.period_id, c.description, c.amount, c.created_at]);
    return c;
  }

  async deleteCharge(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM charges WHERE id=?', [id]);
  }

  // ---------- payments ----------
  listPayments(): Promise<Payment[]> {
    return this.db.getAllAsync<Payment>(`SELECT ${PAY_COLS} FROM payments ORDER BY paid_on DESC, receipt_no DESC`);
  }

  /** Records a payment with the next receipt number (atomic: two quick taps never share a number). */
  async addPayment(periodId: string, input: PaymentInput): Promise<Payment> {
    req(isValidISODate(input.paid_on), 'La fecha del pago no es válida');
    req(isMoney(input.amount, false), 'Escribe un monto válido');
    const method = input.method ?? 'cash';
    req(PAY_METHODS.includes(method), 'Forma de pago no válida');
    let pay: Payment | null = null;
    await this.db.withTransactionAsync(async (tx) => {
      const p = await tx.getFirstAsync<{ id: string }>('SELECT id FROM periods WHERE id=?', [periodId]);
      req(p, 'El mes ya no existe');
      const row = await tx.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key='nextReceipt'");
      let n = 1;
      try {
        n = row ? Number(JSON.parse(row.value)) : 1;
      } catch {
        n = 1; // corrupt setting: the MAX() below keeps numbers unique
      }
      const max = await tx.getFirstAsync<{ m: number | null }>('SELECT MAX(receipt_no) AS m FROM payments');
      if (!Number.isSafeInteger(n) || n < 1) n = 1;
      if (max?.m && n <= max.m) n = max.m + 1; // never reuse a number, even after a restore
      pay = { id: this.newId(), period_id: periodId, paid_on: input.paid_on, amount: input.amount, method, receipt_no: n, notes: cleanText(input.notes, LIMITS.notes), created_at: this.now() };
      await tx.runAsync(`INSERT INTO payments (${PAY_COLS}) VALUES (?,?,?,?,?,?,?,?)`, [pay.id, pay.period_id, pay.paid_on, pay.amount, pay.method, pay.receipt_no, pay.notes, pay.created_at]);
      await tx.runAsync("INSERT INTO settings (key,value) VALUES ('nextReceipt',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [JSON.stringify(n + 1)]);
    });
    return pay!;
  }

  /** Deletes a payment. Its receipt number is not reused. */
  async deletePayment(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM payments WHERE id=?', [id]);
  }

  // ---------- index values ----------
  listIndexValues(): Promise<IndexValue[]> {
    return this.db.getAllAsync<IndexValue>('SELECT code,key,value FROM index_values ORDER BY code, key DESC');
  }

  async saveIndexValue(code: string, key: string, value: number): Promise<void> {
    const c = cleanText(code, LIMITS.index);
    req(c, 'Falta el índice');
    req(isValidISODate(key) || isValidYM(key), 'La fecha no es válida');
    req(Number.isFinite(value) && Math.abs(value) < 1e9, 'El valor no es válido');
    await this.db.runAsync('INSERT INTO index_values (code,key,value) VALUES (?,?,?) ON CONFLICT(code,key) DO UPDATE SET value=excluded.value', [c, key, value]);
  }

  async deleteIndexValue(code: string, key: string): Promise<void> {
    await this.db.runAsync('DELETE FROM index_values WHERE code=? AND key=?', [code, key]);
  }

  // ---------- settings ----------
  async getSettings(): Promise<Settings> {
    const rows = await this.db.getAllAsync<{ key: string; value: string }>('SELECT key,value FROM settings');
    const out: Settings = { ...DEFAULT_SETTINGS };
    for (const r of rows) {
      if (!(r.key in out)) continue;
      try {
        const v = JSON.parse(r.value);
        if (typeof v === typeof (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[r.key]) (out as unknown as Record<string, unknown>)[r.key] = v;
      } catch {
        /* ignore corrupt value */
      }
    }
    return out;
  }

  async saveSettings(patch: Partial<Settings>): Promise<Settings> {
    const p = { ...patch };
    if (p.ownerName !== undefined) p.ownerName = p.ownerName.trim().slice(0, LIMITS.name);
    if (p.ownerDoc !== undefined) p.ownerDoc = p.ownerDoc.trim().slice(0, LIMITS.doc);
    if (p.countryCode !== undefined) p.countryCode = p.countryCode.replace(/\D/g, '').slice(0, 4);
    if (p.currency !== undefined) req(CURRENCIES.some((c) => c.code === p.currency), 'Moneda no válida');
    if (p.nextReceipt !== undefined) req(Number.isSafeInteger(p.nextReceipt) && p.nextReceipt >= 1 && p.nextReceipt <= LIMITS.maxReceipt, 'Número de recibo no válido');
    if (p.lastBackupAt !== undefined) req(p.lastBackupAt === '' || isValidISODate(p.lastBackupAt), 'Fecha no válida');
    await this.db.withTransactionAsync(async (tx) => {
      for (const [k, v] of Object.entries(p)) {
        if (v === undefined || !(k in DEFAULT_SETTINGS)) continue;
        await tx.runAsync('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [k, JSON.stringify(v)]);
      }
    });
    return this.getSettings();
  }
}
