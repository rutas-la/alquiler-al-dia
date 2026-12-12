export type SqlParams = (string | number | null)[];

/** Raw async SQL connection: expo-sqlite (app) or better-sqlite3 (tests). */
export interface RawDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: SqlParams): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, params?: SqlParams): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: SqlParams): Promise<T | null>;
}

/**
 * Serialized database handle. Every statement and every transaction runs one at a time,
 * so a user write can never slip into (or be rolled back with) a transaction that is still running (e.g. a backup restore).
 * Inside a transaction, use the `tx` handle passed to the callback.
 */
export interface SqlDb extends RawDb {
  withTransactionAsync(fn: (tx: SqlDb) => Promise<void>): Promise<void>;
}

export function serialized(raw: RawDb): SqlDb {
  let tail: Promise<unknown> = Promise.resolve();
  const lock = <T>(job: () => Promise<T>): Promise<T> => {
    const run = tail.then(job, job);
    tail = run.catch(() => undefined);
    return run;
  };
  let sp = 0;
  const txHandle = (depth: number): SqlDb => ({
    execAsync: (sql) => raw.execAsync(sql),
    runAsync: (sql, p) => raw.runAsync(sql, p),
    getAllAsync: (sql, p) => raw.getAllAsync(sql, p),
    getFirstAsync: (sql, p) => raw.getFirstAsync(sql, p),
    withTransactionAsync: async (fn) => {
      const name = `sp_${depth}_${sp++}`;
      await raw.execAsync(`SAVEPOINT ${name}`);
      try {
        await fn(txHandle(depth + 1));
        await raw.execAsync(`RELEASE ${name}`);
      } catch (e) {
        await raw.execAsync(`ROLLBACK TO ${name}`);
        await raw.execAsync(`RELEASE ${name}`);
        throw e;
      }
    },
  });
  return {
    execAsync: (sql) => lock(() => raw.execAsync(sql)),
    runAsync: (sql, p) => lock(() => raw.runAsync(sql, p)),
    getAllAsync: (sql, p) => lock(() => raw.getAllAsync(sql, p)),
    getFirstAsync: (sql, p) => lock(() => raw.getFirstAsync(sql, p)),
    withTransactionAsync: (fn) =>
      lock(async () => {
        await raw.execAsync('BEGIN IMMEDIATE');
        try {
          await fn(txHandle(1));
          await raw.execAsync('COMMIT');
        } catch (e) {
          await raw.execAsync('ROLLBACK');
          throw e;
        }
      }),
  };
}

export const SCHEMA_VERSION = 1;

const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS properties (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    address TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS contracts (
    id TEXT PRIMARY KEY NOT NULL,
    property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    tenant_name TEXT NOT NULL,
    tenant_phone TEXT,
    tenant_doc TEXT,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL CHECK (end_date >= start_date),
    due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 28),
    currency TEXT NOT NULL,
    initial_rent INTEGER NOT NULL CHECK (initial_rent >= 0),
    adjust_method TEXT NOT NULL CHECK (adjust_method IN ('none','ratio','monthly','percent','manual')),
    index_code TEXT,
    adjust_every INTEGER NOT NULL CHECK (adjust_every BETWEEN 1 AND 24),
    fixed_pct REAL,
    index_lag INTEGER NOT NULL DEFAULT 2 CHECK (index_lag BETWEEN 1 AND 3),
    first_ym TEXT NOT NULL,
    deposit INTEGER NOT NULL DEFAULT 0 CHECK (deposit >= 0),
    late_daily_pct REAL CHECK (late_daily_pct IS NULL OR late_daily_pct >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
    ended_on TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_contracts_property ON contracts(property_id);
  CREATE TABLE IF NOT EXISTS rent_changes (
    id TEXT PRIMARY KEY NOT NULL,
    contract_id TEXT NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
    effective_ym TEXT NOT NULL,
    prev_rent INTEGER NOT NULL CHECK (prev_rent >= 0),
    rent INTEGER NOT NULL CHECK (rent >= 0),
    factor REAL,
    detail TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_changes_contract ON rent_changes(contract_id);
  CREATE TABLE IF NOT EXISTS periods (
    id TEXT PRIMARY KEY NOT NULL,
    contract_id TEXT NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
    ym TEXT NOT NULL,
    due_date TEXT NOT NULL,
    rent INTEGER NOT NULL CHECK (rent >= 0),
    rent_manual INTEGER NOT NULL DEFAULT 0 CHECK (rent_manual IN (0,1)),
    created_at TEXT NOT NULL,
    UNIQUE (contract_id, ym)
  );
  CREATE TABLE IF NOT EXISTS charges (
    id TEXT PRIMARY KEY NOT NULL,
    period_id TEXT NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_charges_period ON charges(period_id);
  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY NOT NULL,
    period_id TEXT NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
    paid_on TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    method TEXT NOT NULL CHECK (method IN ('cash','transfer','other')),
    receipt_no INTEGER NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_payments_period ON payments(period_id);
  CREATE TABLE IF NOT EXISTS index_values (
    code TEXT NOT NULL,
    key TEXT NOT NULL,
    value REAL NOT NULL,
    PRIMARY KEY (code, key)
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

export async function migrate(db: SqlDb): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async (tx) => {
      await tx.execAsync(MIGRATIONS[v]);
    });
    await db.execAsync(`PRAGMA user_version = ${v + 1}`);
  }
}
