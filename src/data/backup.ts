import { isValidISODate, isValidYM } from '../domain/dates';
import { CURRENCIES } from '../domain/money';
import { SqlDb } from './db';
import { DEFAULT_SETTINGS, LIMITS, Settings } from './repo';

export const BACKUP_APP = 'alquiler-al-dia';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 30 * 1024 * 1024;

const COLS = {
  properties: ['id', 'name', 'address', 'notes', 'created_at', 'updated_at'],
  contracts: [
    'id', 'property_id', 'tenant_name', 'tenant_phone', 'tenant_doc', 'start_date', 'end_date', 'due_day', 'currency', 'initial_rent', 'adjust_method',
    'index_code', 'adjust_every', 'fixed_pct', 'index_lag', 'first_ym', 'deposit', 'late_daily_pct', 'status', 'ended_on', 'notes', 'created_at', 'updated_at',
  ],
  rent_changes: ['id', 'contract_id', 'effective_ym', 'prev_rent', 'rent', 'factor', 'detail', 'created_at'],
  periods: ['id', 'contract_id', 'ym', 'due_date', 'rent', 'rent_manual', 'created_at'],
  charges: ['id', 'period_id', 'description', 'amount', 'created_at'],
  payments: ['id', 'period_id', 'paid_on', 'amount', 'method', 'receipt_no', 'notes', 'created_at'],
  index_values: ['code', 'key', 'value'],
} as const;
type Table = keyof typeof COLS;
const TABLES: Table[] = ['properties', 'contracts', 'rent_changes', 'periods', 'charges', 'payments', 'index_values'];
type Row = Record<string, string | number | null>;

type BackupSettings = Omit<Settings, 'onboarded' | 'lastBackupAt' | 'proCache'>;

export type Backup = { app: typeof BACKUP_APP; version: number; exported_at: string; settings: BackupSettings } & Record<Table, Row[]>;

export class BackupError extends Error {}

export async function exportBackup(db: SqlDb, settings: Settings, now = new Date()): Promise<Backup> {
  // one consistent snapshot: a payment saved meanwhile can never point to a month missing from the file
  const data: Row[][] = [];
  await db.withTransactionAsync(async (tx) => {
    for (const t of TABLES) data.push(await tx.getAllAsync<Row>(`SELECT ${COLS[t].join(',')} FROM ${t} ORDER BY rowid`));
  });
  const { onboarded: _o, lastBackupAt: _b, proCache: _p, ...rest } = settings;
  void _o;
  void _b;
  void _p;
  const out = { app: BACKUP_APP, version: BACKUP_VERSION, exported_at: now.toISOString(), settings: rest } as Backup;
  TABLES.forEach((t, i) => (out[t] = data[i]));
  return out;
}

// ---------- strict validation: a backup file is untrusted input ----------
const ID = /^[0-9A-Za-z-]{8,64}$/;
const isId = (v: unknown) => typeof v === 'string' && ID.test(v);
const TS = (v: unknown) => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
const str = (v: unknown, max: number, nullable = true) =>
  (nullable && (v === null || v === undefined)) || (typeof v === 'string' && v.length <= max && (nullable || v.trim().length > 0));
const int = (v: unknown, min = 0) => typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= LIMITS.maxMoney;
const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const date = (v: unknown) => typeof v === 'string' && isValidISODate(v);
const nul = (v: unknown) => v === null || v === undefined;

function check(cond: boolean, what: string): asserts cond {
  if (!cond) throw new BackupError(`El archivo no es un respaldo válido (${what}).`);
}

function validRow(t: Table, r: unknown, i: number): Row {
  check(!!r && typeof r === 'object' && !Array.isArray(r), `${t} ${i + 1}`);
  const o = r as Record<string, unknown>;
  const where = `${t} ${i + 1}`;
  if (t !== 'index_values') check(isId(o.id), `${where}: id`);
  switch (t) {
    case 'properties':
      check(str(o.name, LIMITS.name, false), `${where}: nombre`);
      check(str(o.address, LIMITS.address) && str(o.notes, LIMITS.notes), `${where}: dirección o notas`);
      check(TS(o.updated_at), `${where}: fechas internas`);
      break;
    case 'contracts':
      check(isId(o.property_id), `${where}: inmueble`);
      check(str(o.tenant_name, LIMITS.name, false), `${where}: inquilino`);
      check(str(o.tenant_phone, LIMITS.phone) && str(o.tenant_doc, LIMITS.doc) && str(o.notes, LIMITS.notes), `${where}: datos del inquilino`);
      check(date(o.start_date) && date(o.end_date) && (o.end_date as string) >= (o.start_date as string), `${where}: fechas`);
      check(Number.isInteger(o.due_day) && num(o.due_day, 1, 28), `${where}: día de vencimiento`);
      check(CURRENCIES.some((c) => c.code === o.currency), `${where}: moneda`);
      check(int(o.initial_rent, 1) && int(o.deposit), `${where}: montos`);
      check(['none', 'ratio', 'monthly', 'percent', 'manual'].includes(o.adjust_method as string), `${where}: tipo de ajuste`);
      check(str(o.index_code, LIMITS.index), `${where}: índice`);
      check(Number.isInteger(o.adjust_every) && num(o.adjust_every, 1, 24), `${where}: frecuencia`);
      check(nul(o.fixed_pct) || num(o.fixed_pct, -99.99, LIMITS.maxPct), `${where}: porcentaje`);
      check(Number.isInteger(o.index_lag) && num(o.index_lag, 1, 3), `${where}: desfase`);
      check(isValidYM(o.first_ym) && (o.first_ym as string) <= (o.end_date as string).slice(0, 7), `${where}: primer mes`);
      check(nul(o.late_daily_pct) || num(o.late_daily_pct, 0, 10), `${where}: interés`);
      check(o.status === 'active' || o.status === 'ended', `${where}: estado`);
      check(o.status === 'active' ? true : date(o.ended_on), `${where}: fecha de fin`);
      check(TS(o.updated_at), `${where}: fechas internas`);
      break;
    case 'rent_changes':
      check(isId(o.contract_id) && isValidYM(o.effective_ym), `${where}: contrato o mes`);
      check(int(o.prev_rent) && int(o.rent), `${where}: montos`);
      check(nul(o.factor) || num(o.factor, 0.000001, 1e6), `${where}: factor`);
      check(str(o.detail, 200), `${where}: detalle`);
      break;
    case 'periods':
      check(isId(o.contract_id) && isValidYM(o.ym) && date(o.due_date), `${where}: contrato o mes`);
      check(int(o.rent), `${where}: monto`);
      check(nul(o.rent_manual) || o.rent_manual === 0 || o.rent_manual === 1, `${where}: monto manual`);
      break;
    case 'charges':
      check(isId(o.period_id) && str(o.description, LIMITS.name, false) && int(o.amount, 1), `${where}: cargo`);
      break;
    case 'payments':
      check(isId(o.period_id) && date(o.paid_on) && int(o.amount, 1), `${where}: pago`);
      check(['cash', 'transfer', 'other'].includes(o.method as string), `${where}: forma de pago`);
      check(Number.isSafeInteger(o.receipt_no) && num(o.receipt_no, 1, LIMITS.maxReceipt), `${where}: recibo`);
      check(str(o.notes, LIMITS.notes), `${where}: nota`);
      break;
    case 'index_values':
      check(str(o.code, LIMITS.index, false) && (date(o.key) || isValidYM(o.key)) && num(o.value, -1e9, 1e9), `${where}: valor`);
      break;
  }
  if (t !== 'index_values') check(TS(o.created_at), `${where}: fechas internas`);
  const row: Row = {};
  for (const c of COLS[t]) row[c] = (o[c] as string | number | null | undefined) ?? null;
  if (t === 'properties' || t === 'contracts') row.updated_at = row.updated_at ?? row.created_at;
  if (t === 'contracts' && row.status === 'active') row.ended_on = null;
  if (t === 'periods') row.rent_manual = row.rent_manual === 1 ? 1 : 0;
  return row;
}

function settingsFrom(raw: unknown): BackupSettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const pick = <T,>(v: unknown, ok: (v: unknown) => boolean, def: T): T => (ok(v) ? (v as T) : def);
  return {
    ownerName: typeof s.ownerName === 'string' ? s.ownerName.slice(0, LIMITS.name) : d.ownerName,
    ownerDoc: typeof s.ownerDoc === 'string' ? s.ownerDoc.slice(0, LIMITS.doc) : d.ownerDoc,
    currency: pick(s.currency, (v) => CURRENCIES.some((c) => c.code === v), d.currency),
    countryCode: pick(s.countryCode, (v) => typeof v === 'string' && /^\d{0,4}$/.test(v), ''),
    nextReceipt: pick(s.nextReceipt, (v) => Number.isSafeInteger(v) && num(v, 1, LIMITS.maxReceipt), d.nextReceipt),
  };
}

export function parseBackup(text: string): Backup {
  check(text.length <= MAX_BACKUP_BYTES, 'demasiado grande');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('El archivo no es un respaldo válido (no se puede leer).');
  }
  check(!!data && typeof data === 'object' && !Array.isArray(data), 'formato');
  const d = data as Record<string, unknown>;
  check(d.app === BACKUP_APP, 'no es de Alquiler al Día');
  check(typeof d.version === 'number' && d.version >= 1, 'versión');
  if ((d.version as number) > BACKUP_VERSION) throw new BackupError('Este respaldo es de una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
  for (const t of TABLES) check(t === 'index_values' ? d[t] === undefined || Array.isArray(d[t]) : Array.isArray(d[t]), t);
  const out = {} as Record<Table, Row[]>;
  for (const t of TABLES) out[t] = ((d[t] as unknown[] | undefined) ?? []).map((r, i) => validRow(t, r, i));
  // unique ids and referential integrity
  const ids = (t: Table) => new Set(out[t].map((r) => r.id as string));
  for (const t of TABLES) if (t !== 'index_values') check(ids(t).size === out[t].length, `${t}: ids repetidos`);
  check(new Set(out.index_values.map((r) => `${r.code}|${r.key}`)).size === out.index_values.length, 'índices repetidos');
  const propIds = ids('properties');
  const conIds = ids('contracts');
  const perIds = ids('periods');
  out.contracts.forEach((c, i) => check(propIds.has(c.property_id as string), `contracts ${i + 1}: inmueble inexistente`));
  const activeByProp = new Set<string>();
  out.contracts.forEach((c, i) => {
    if (c.status !== 'active') return;
    check(!activeByProp.has(c.property_id as string), `contracts ${i + 1}: dos contratos activos en el mismo inmueble`);
    activeByProp.add(c.property_id as string);
  });
  out.rent_changes.forEach((c, i) => check(conIds.has(c.contract_id as string), `rent_changes ${i + 1}: contrato inexistente`));
  check(new Set(out.rent_changes.map((c) => `${c.contract_id}|${c.effective_ym}`)).size === out.rent_changes.length, 'rent_changes: dos ajustes en el mismo mes');
  out.periods.forEach((p, i) => check(conIds.has(p.contract_id as string), `periods ${i + 1}: contrato inexistente`));
  check(new Set(out.periods.map((p) => `${p.contract_id}|${p.ym}`)).size === out.periods.length, 'periods: meses repetidos');
  out.charges.forEach((c, i) => check(perIds.has(c.period_id as string), `charges ${i + 1}: mes inexistente`));
  out.payments.forEach((p, i) => check(perIds.has(p.period_id as string), `payments ${i + 1}: mes inexistente`));
  const settings = settingsFrom(d.settings);
  const maxReceipt = out.payments.reduce((m, p) => Math.max(m, p.receipt_no as number), 0);
  if (settings.nextReceipt <= maxReceipt) settings.nextReceipt = maxReceipt + 1;
  return {
    app: BACKUP_APP,
    version: d.version as number,
    exported_at: typeof d.exported_at === 'string' ? d.exported_at.slice(0, 40) : '',
    settings,
    ...out,
  };
}

/** Replaces everything on this phone with the backup, atomically (all or nothing). */
export async function restoreBackup(db: SqlDb, backup: Backup): Promise<{ properties: number; payments: number }> {
  await db.withTransactionAsync(async (tx) => {
    // receipts already handed out on this phone keep their numbers: never go back to an older counter
    const cur = await tx.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key='nextReceipt'");
    let here = 1;
    try {
      here = cur ? Number(JSON.parse(cur.value)) || 1 : 1;
    } catch {
      here = 1;
    }
    const settings = { ...backup.settings, nextReceipt: Math.max(backup.settings.nextReceipt, here) };
    for (const t of [...TABLES].reverse()) await tx.runAsync(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      const cols = COLS[t];
      for (const r of backup[t]) {
        await tx.runAsync(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map((c) => r[c] ?? null));
      }
    }
    for (const [k, v] of Object.entries(settings)) {
      await tx.runAsync('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [k, JSON.stringify(v)]);
    }
    await tx.runAsync('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', ['onboarded', 'true']);
  });
  return { properties: backup.properties.length, payments: backup.payments.length };
}
