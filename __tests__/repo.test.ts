import { migrate } from '../src/data/db';
import { ContractInput, Repo, ValidationError } from '../src/data/repo';
import { fixedClock, memoryDb, seqIds } from './helpers/sqlite';

let db: ReturnType<typeof memoryDb>;
let repo: Repo;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  repo = new Repo(db, seqIds(), fixedClock());
});

const base = (property_id: string, over: Partial<ContractInput> = {}): ContractInput => ({
  property_id, tenant_name: 'Lucía Benítez', tenant_phone: '11 5555-1234', start_date: '2026-03-01', end_date: '2028-02-29', due_day: 10,
  currency: 'ARS', initial_rent: 50000000, adjust_method: 'monthly', index_code: 'IPC', adjust_every: 3, ...over,
});

async function setup(over: Partial<ContractInput> = {}) {
  const p = await repo.createProperty({ name: 'Depto Palermo', address: 'Gorriti 4520' });
  const c = await repo.createContract(base(p.id, over));
  return { p, c };
}

describe('schema', () => {
  test('migrate is idempotent and sets the version', async () => {
    await migrate(db);
    expect((await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!.user_version).toBe(1);
  });
  test('database CHECKs reject bad rows even if code fails', async () => {
    await expect(db.runAsync("INSERT INTO payments (id,period_id,paid_on,amount,method,receipt_no,created_at) VALUES ('x','nope','2026-01-01',-1,'cash',1,'t')")).rejects.toThrow();
  });
});

describe('properties', () => {
  test('create, trim, update, list sorted', async () => {
    await repo.createProperty({ name: '  zeta ' });
    const a = await repo.createProperty({ name: 'Alfa', address: '  ' });
    expect(a.address).toBeNull();
    expect((await repo.listProperties()).map((p) => p.name)).toEqual(['Alfa', 'zeta']);
    await repo.updateProperty(a.id, { name: 'Beta', address: 'Calle 1' });
    expect((await repo.listProperties())[0]).toMatchObject({ name: 'Beta', address: 'Calle 1' });
    await expect(repo.updateProperty('nope-0000', { name: 'x' })).rejects.toThrow(ValidationError);
    await expect(repo.createProperty({ name: '   ' })).rejects.toThrow('nombre');
    expect(await repo.countProperties()).toBe(2);
  });
  test('deleting a property removes everything under it', async () => {
    const { p, c } = await setup();
    await repo.syncPeriods('2026-05-15');
    const per = (await repo.listPeriods())[0];
    await repo.addCharge(per.id, 'Expensas', 100);
    await repo.addPayment(per.id, { paid_on: '2026-05-10', amount: 100 });
    await repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 2 });
    await repo.deleteProperty(p.id);
    for (const t of ['contracts', 'periods', 'charges', 'payments', 'rent_changes']) expect((await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) n FROM ${t}`))!.n).toBe(0);
  });
});

describe('contracts', () => {
  test('validation messages', async () => {
    const p = await repo.createProperty({ name: 'X' });
    await expect(repo.createContract(base(p.id, { tenant_name: ' ' }))).rejects.toThrow('inquilino');
    await expect(repo.createContract(base(p.id, { end_date: '2026-02-01' }))).rejects.toThrow('antes de empezar');
    await expect(repo.createContract(base(p.id, { due_day: 31 }))).rejects.toThrow('1 y 28');
    await expect(repo.createContract(base(p.id, { initial_rent: 0 }))).rejects.toThrow('monto');
    await expect(repo.createContract(base(p.id, { currency: 'XYZ' }))).rejects.toThrow('Moneda');
    await expect(repo.createContract(base(p.id, { adjust_every: 0 }))).rejects.toThrow('24');
    await expect(repo.createContract(base(p.id, { start_date: '2026-02-30' }))).rejects.toThrow('inicio');
    await expect(repo.createContract(base(p.id, { late_daily_pct: 50 }))).rejects.toThrow('interés');
    await expect(repo.createContract(base(p.id, { first_ym: '2029-01' }))).rejects.toThrow('posterior');
    await expect(repo.createContract(base('missing-id-1'))).rejects.toThrow('ya no existe');
  });
  test('normalizes fields per method', async () => {
    const { c } = await setup({ adjust_method: 'none', index_code: 'IPC', adjust_every: 3, fixed_pct: 5, first_ym: '2025-01' });
    expect(c).toMatchObject({ index_code: null, adjust_every: 12, fixed_pct: null, first_ym: '2026-03', status: 'active', late_daily_pct: null });
  });
  test('only one active contract per property', async () => {
    const { p, c } = await setup();
    await expect(repo.createContract(base(p.id))).rejects.toThrow('ya tiene un contrato activo');
    await repo.endContract(c.id, '2026-06-30');
    const c2 = await repo.createContract(base(p.id, { start_date: '2026-07-01' }));
    await expect(repo.reopenContract(c.id)).rejects.toThrow('otro contrato activo');
    await repo.endContract(c2.id, '2026-08-01');
    await repo.reopenContract(c.id);
    expect((await repo.getContract(c.id))!).toMatchObject({ status: 'active', ended_on: null });
  });
  test('ending removes unpaid future months but keeps paid ones and debts', async () => {
    const { c } = await setup();
    await repo.syncPeriods('2026-08-15');
    const per = await repo.listPeriods();
    const aug = per.find((x) => x.ym === '2026-08')!;
    await repo.addPayment(aug.id, { paid_on: '2026-08-01', amount: 1 });
    await repo.endContract(c.id, '2026-06-15');
    expect((await repo.listPeriods()).map((x) => x.ym).sort()).toEqual(['2026-03', '2026-04', '2026-05', '2026-06', '2026-08']);
    await repo.syncPeriods('2026-12-01');
    expect((await repo.listPeriods()).length).toBe(5);
    await expect(repo.endContract(c.id, '2025-01-01')).rejects.toThrow('anterior al inicio');
  });
  test('update: due day moves all months; corrected rent flows; range trims only empty months', async () => {
    const { c } = await setup();
    await repo.syncPeriods('2026-06-15');
    const per = await repo.listPeriods();
    const mar = per.find((x) => x.ym === '2026-03')!;
    await repo.addPayment(mar.id, { paid_on: '2026-03-10', amount: 50000000 });
    await repo.updateContract(c.id, { ...base(c.property_id), due_day: 5, initial_rent: 60000000, first_ym: '2026-03' });
    let after = await repo.listPeriods();
    expect(after.find((x) => x.ym === '2026-03')).toMatchObject({ due_date: '2026-03-05', rent: 60000000 }); // a corrected rent applies to paid months too (the difference shows as balance)
    expect(after.find((x) => x.ym === '2026-04')).toMatchObject({ due_date: '2026-04-05', rent: 60000000 });
    await repo.updateContract(c.id, { ...base(c.property_id), initial_rent: 60000000, first_ym: '2026-05' });
    after = await repo.listPeriods();
    expect(after.map((x) => x.ym).sort()).toEqual(['2026-03', '2026-05', '2026-06']); // March kept: it has a payment
    await expect(repo.updateContract('nope-0001', base(c.property_id))).rejects.toThrow('ya no existe');
  });
  test('currency cannot change once there are payments or charges', async () => {
    const { c } = await setup();
    await repo.syncPeriods('2026-03-15');
    await repo.updateContract(c.id, { ...base(c.property_id), currency: 'USD', initial_rent: 60000 });
    expect((await repo.listPeriods())[0].rent).toBe(60000);
    await repo.addCharge((await repo.listPeriods())[0].id, 'Luz', 5);
    await expect(repo.updateContract(c.id, { ...base(c.property_id), currency: 'ARS' })).rejects.toThrow('moneda');
  });
});

describe('months', () => {
  test('sync is idempotent and uses the rent in force', async () => {
    const { c } = await setup();
    expect(await repo.syncPeriods('2026-05-01')).toBe(3);
    expect(await repo.syncPeriods('2026-05-20')).toBe(0);
    await repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 55000000, factor: 1.1 });
    expect(await repo.syncPeriods('2026-07-01')).toBe(2);
    const per = await repo.listPeriods();
    expect(per.map((x) => [x.ym, x.rent, x.due_date])).toEqual([
      ['2026-07', 55000000, '2026-07-10'], ['2026-06', 55000000, '2026-06-10'], ['2026-05', 50000000, '2026-05-10'], ['2026-04', 50000000, '2026-04-10'], ['2026-03', 50000000, '2026-03-10'],
    ]);
  });
  test('concurrent syncs never duplicate months', async () => {
    await setup();
    await Promise.all([repo.syncPeriods('2026-12-01'), repo.syncPeriods('2026-12-01'), repo.syncPeriods('2026-12-01')]);
    expect((await repo.listPeriods()).length).toBe(10);
  });
  test('editing one month rent', async () => {
    await setup();
    await repo.syncPeriods('2026-03-02');
    const [m] = await repo.listPeriods();
    await repo.setPeriodRent(m.id, 1234);
    expect((await repo.listPeriods())[0].rent).toBe(1234);
    await expect(repo.setPeriodRent(m.id, -1)).rejects.toThrow();
    await expect(repo.setPeriodRent('nope-0002', 1)).rejects.toThrow('ya no existe');
  });
});

describe('adjustments', () => {
  test('apply updates that month and later ones, including paid months', async () => {
    const { c } = await setup();
    await repo.syncPeriods('2026-07-15');
    const jun = (await repo.listPeriods()).find((x) => x.ym === '2026-06')!;
    await repo.addPayment(jun.id, { paid_on: '2026-06-10', amount: 50000000 });
    const ch = await repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 52530000, factor: 1.0506, detail: 'IPC' });
    expect(ch).toMatchObject({ prev_rent: 50000000, rent: 52530000 });
    const per = await repo.listPeriods();
    expect(per.find((x) => x.ym === '2026-05')!.rent).toBe(50000000);
    expect(per.find((x) => x.ym === '2026-06')!.rent).toBe(52530000);
    expect(per.find((x) => x.ym === '2026-07')!.rent).toBe(52530000);
    await expect(repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 1 })).rejects.toThrow('Ya hay un ajuste');
    const ch2 = await repo.applyAdjustment(c.id, { effective_ym: '2026-09', rent: 55000000 });
    expect(ch2.prev_rent).toBe(52530000);
  });
  test('delete reverts the months to the previous rent', async () => {
    const { c } = await setup();
    await repo.syncPeriods('2026-07-15');
    const ch = await repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 60000000 });
    await repo.deleteChange(ch.id);
    expect((await repo.listPeriods()).every((x) => x.rent === 50000000)).toBe(true);
    await repo.deleteChange('nope-0003');
  });
  test('validation', async () => {
    const { c } = await setup();
    await expect(repo.applyAdjustment(c.id, { effective_ym: '2026-03', rent: 1 })).rejects.toThrow('dentro del contrato');
    await expect(repo.applyAdjustment(c.id, { effective_ym: '2028-03', rent: 1 })).rejects.toThrow('dentro del contrato');
    await expect(repo.applyAdjustment(c.id, { effective_ym: '2026-13', rent: 1 })).rejects.toThrow('mes');
    await expect(repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 0 })).rejects.toThrow('monto');
    await expect(repo.applyAdjustment(c.id, { effective_ym: '2026-06', rent: 1, factor: -2 })).rejects.toThrow('factor');
    await expect(repo.applyAdjustment('nope-0004', { effective_ym: '2026-06', rent: 1 })).rejects.toThrow('ya no existe');
  });
});

describe('charges and payments', () => {
  test('charges validate and delete', async () => {
    await setup();
    await repo.syncPeriods('2026-03-02');
    const [m] = await repo.listPeriods();
    await expect(repo.addCharge(m.id, ' ', 1)).rejects.toThrow('concepto');
    await expect(repo.addCharge(m.id, 'Luz', 0)).rejects.toThrow('monto');
    await expect(repo.addCharge('nope-0005', 'Luz', 1)).rejects.toThrow('ya no existe');
    const ch = await repo.addCharge(m.id, ' Expensas ', 9000000);
    expect(ch.description).toBe('Expensas');
    await repo.deleteCharge(ch.id);
    expect(await repo.listCharges()).toEqual([]);
  });
  test('receipt numbers are consecutive, unique under parallel taps, and never reused', async () => {
    await setup();
    await repo.saveSettings({ nextReceipt: 41 });
    await repo.syncPeriods('2026-03-02');
    const [m] = await repo.listPeriods();
    const made = await Promise.all([1, 2, 3, 4].map((n) => repo.addPayment(m.id, { paid_on: '2026-03-02', amount: n })));
    expect(made.map((p) => p.receipt_no).sort()).toEqual([41, 42, 43, 44]);
    await repo.deletePayment(made.find((p) => p.receipt_no === 44)!.id);
    expect((await repo.addPayment(m.id, { paid_on: '2026-03-02', amount: 9 })).receipt_no).toBe(45);
    // user sets an old number by mistake: it jumps over the ones already used
    await repo.saveSettings({ nextReceipt: 2 });
    expect((await repo.addPayment(m.id, { paid_on: '2026-03-02', amount: 9 })).receipt_no).toBe(46);
    expect((await repo.getSettings()).nextReceipt).toBe(47);
  });
  test('payment validation', async () => {
    await setup();
    await repo.syncPeriods('2026-03-02');
    const [m] = await repo.listPeriods();
    await expect(repo.addPayment(m.id, { paid_on: '2026-02-30', amount: 1 })).rejects.toThrow('fecha');
    await expect(repo.addPayment(m.id, { paid_on: '2026-03-01', amount: 0 })).rejects.toThrow('monto');
    await expect(repo.addPayment(m.id, { paid_on: '2026-03-01', amount: 1, method: 'crypto' as never })).rejects.toThrow('Forma');
    await expect(repo.addPayment('nope-0006', { paid_on: '2026-03-01', amount: 1 })).rejects.toThrow('ya no existe');
    expect((await repo.getSettings()).nextReceipt).toBe(1); // failed payments do not consume numbers
  });
});

describe('index values and settings', () => {
  test('upsert, list and delete index values', async () => {
    await repo.saveIndexValue('IPC', '2026-05', 2.1);
    await repo.saveIndexValue('IPC', '2026-05', 2.3);
    await repo.saveIndexValue('ICL', '2026-03-01', 24.87);
    expect(await repo.listIndexValues()).toEqual([{ code: 'ICL', key: '2026-03-01', value: 24.87 }, { code: 'IPC', key: '2026-05', value: 2.3 }]);
    await expect(repo.saveIndexValue('IPC', '2026-5', 1)).rejects.toThrow('fecha');
    await expect(repo.saveIndexValue(' ', '2026-05', 1)).rejects.toThrow('índice');
    await expect(repo.saveIndexValue('IPC', '2026-05', NaN)).rejects.toThrow('valor');
    await repo.deleteIndexValue('IPC', '2026-05');
    expect(await repo.listIndexValues()).toHaveLength(1);
  });
  test('settings defaults, validation and corrupt values', async () => {
    expect(await repo.getSettings()).toMatchObject({ currency: 'ARS', nextReceipt: 1, onboarded: false });
    const s = await repo.saveSettings({ ownerName: '  Laura ', countryCode: '+54', ownerDoc: ' 27-1 ' });
    expect(s).toMatchObject({ ownerName: 'Laura', countryCode: '54', ownerDoc: '27-1' });
    await expect(repo.saveSettings({ currency: 'XXX' })).rejects.toThrow();
    await expect(repo.saveSettings({ nextReceipt: 0 })).rejects.toThrow();
    await expect(repo.saveSettings({ lastBackupAt: 'ayer' })).rejects.toThrow();
    await db.runAsync("INSERT INTO settings (key,value) VALUES ('nextReceipt','{bad') ON CONFLICT(key) DO UPDATE SET value=excluded.value");
    await db.runAsync("INSERT INTO settings (key,value) VALUES ('onboarded','\"yes\"')");
    expect(await repo.getSettings()).toMatchObject({ nextReceipt: 1, onboarded: false });
    await setup();
    await repo.syncPeriods('2026-03-02');
    const [m] = await repo.listPeriods();
    expect((await repo.addPayment(m.id, { paid_on: '2026-03-02', amount: 1 })).receipt_no).toBe(1);
  });
});
