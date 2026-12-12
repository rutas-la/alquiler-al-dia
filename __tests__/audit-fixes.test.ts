// Regression tests for the independent audit findings (see AUDITORIA.md).
import { exportBackup, parseBackup, restoreBackup } from '../src/data/backup';
import { migrate } from '../src/data/db';
import { ContractInput, Repo } from '../src/data/repo';
import { normalizePhone } from '../src/domain/phone';
import { receiptSnapshot } from '../src/domain/receipts';
import { dueDateFor, monthsDue } from '../src/domain/rent';
import { contract } from './helpers/fixtures';
import { fixedClock, memoryDb, seqIds } from './helpers/sqlite';

let db: ReturnType<typeof memoryDb>;
let repo: Repo;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  repo = new Repo(db, seqIds(), fixedClock());
});
const base = (property_id: string, over: Partial<ContractInput> = {}): ContractInput => ({
  property_id, tenant_name: 'Ana', start_date: '2026-01-01', end_date: '2027-12-31', due_day: 10, currency: 'ARS', initial_rent: 10000000,
  adjust_method: 'percent', index_code: 'Fijo', adjust_every: 3, ...over,
});
async function setup(over: Partial<ContractInput> = {}) {
  const p = await repo.createProperty({ name: 'Depto' });
  return repo.createContract(base(p.id, over));
}
const rents = async () => Object.fromEntries((await repo.listPeriods()).map((p) => [p.ym, p.rent]));

test('#3 the first month is never due before the contract starts', async () => {
  expect(dueDateFor(contract({ start_date: '2026-12-12', due_day: 10 }), '2026-12')).toBe('2026-12-12');
  expect(dueDateFor(contract({ start_date: '2026-12-12', due_day: 10 }), '2027-01')).toBe('2027-01-10');
  await setup({ start_date: '2026-12-12' });
  await repo.syncPeriods('2026-12-12');
  expect((await repo.listPeriods())[0].due_date).toBe('2026-12-12');
});

test('#2 contract entered mid-way: months start at the chosen month only', () => {
  expect(monthsDue(contract({ start_date: '2025-03-01', first_ym: '2026-12' }), '2026-12-20')).toEqual(['2026-12']);
});

test('#4 correcting the initial rent re-chains the applied adjustments by their percentage', async () => {
  const c = await setup();
  await repo.syncPeriods('2026-05-15');
  await repo.applyAdjustment(c.id, { effective_ym: '2026-04', rent: 11000000, factor: 1.1 });
  await repo.updateContract(c.id, { ...base(c.property_id), initial_rent: 20000000 });
  expect(await rents()).toMatchObject({ '2026-01': 20000000, '2026-03': 20000000, '2026-04': 22000000, '2026-05': 22000000 });
  expect((await repo.listChanges())[0]).toMatchObject({ prev_rent: 20000000, rent: 22000000 });
});

test('#5 only the latest adjustment can be deleted', async () => {
  const c = await setup();
  await repo.syncPeriods('2026-08-15');
  const apr = await repo.applyAdjustment(c.id, { effective_ym: '2026-04', rent: 11000000, factor: 1.1 });
  const jul = await repo.applyAdjustment(c.id, { effective_ym: '2026-07', rent: 12100000, factor: 1.1 });
  await expect(repo.deleteChange(apr.id)).rejects.toThrow('último ajuste');
  await repo.deleteChange(jul.id);
  await repo.deleteChange(apr.id);
  expect(Object.values(await rents()).every((r) => r === 10000000)).toBe(true);
});

test('#6 editing dates or ending never deletes months that have charges', async () => {
  const c = await setup();
  await repo.syncPeriods('2026-12-15');
  const dec = (await repo.listPeriods()).find((p) => p.ym === '2026-12')!;
  await repo.addCharge(dec.id, 'Expensas', 500);
  await repo.updateContract(c.id, { ...base(c.property_id), end_date: '2026-11-30' });
  expect(await repo.listCharges()).toHaveLength(1);
  await repo.endContract(c.id, '2026-10-31');
  expect(await repo.listCharges()).toHaveLength(1);
  expect((await repo.listPeriods()).map((p) => p.ym)).toContain('2026-12');
});

test('#7 a month typed by hand keeps its amount through adjustments and contract edits', async () => {
  const c = await setup();
  await repo.syncPeriods('2026-05-15');
  const may = (await repo.listPeriods()).find((p) => p.ym === '2026-05')!;
  await repo.setPeriodRent(may.id, 12300);
  await repo.applyAdjustment(c.id, { effective_ym: '2026-04', rent: 11000000, factor: 1.1 });
  await repo.updateContract(c.id, { ...base(c.property_id), initial_rent: 20000000 });
  expect((await rents())['2026-05']).toBe(12300);
  expect((await rents())['2026-04']).toBe(22000000);
});

test('#8 a receipt shows the balance as it was when it was issued', () => {
  const pay = (receipt_no: number, created_at: string) => ({ id: `p${receipt_no}`, period_id: 'm', receipt_no, created_at, amount: 1 });
  const all = [pay(7, '2026-12-05'), pay(9, '2026-12-20'), { ...pay(3, '2026-11-01'), period_id: 'other' }];
  const charges = [{ period_id: 'm', created_at: '2026-12-01' }, { period_id: 'm', created_at: '2026-12-25' }];
  const snap = receiptSnapshot(all[0], all, charges);
  expect(snap.payments.map((p) => p.receipt_no)).toEqual([7]);
  expect(snap.charges).toHaveLength(1);
});

test('#14 without a country code, a local number is not guessed', () => {
  expect(normalizePhone('11 5555-1234', '')).toBeNull();
  expect(normalizePhone('+54 11 5555-1234', '')).toBe('5491155551234');
});

test('#17 currency cannot change once there are adjustments', async () => {
  const c = await setup();
  await repo.applyAdjustment(c.id, { effective_ym: '2026-04', rent: 11000000 });
  await expect(repo.updateContract(c.id, { ...base(c.property_id), currency: 'USD' })).rejects.toThrow('moneda');
});

test('#18 restoring an older backup never lowers the receipt counter; duplicate adjustments are refused', async () => {
  const c = await setup();
  await repo.syncPeriods('2026-01-15');
  const backup = parseBackup(JSON.stringify(await exportBackup(db, await repo.getSettings())));
  const [m] = await repo.listPeriods();
  for (let i = 0; i < 5; i++) await repo.addPayment(m.id, { paid_on: '2026-01-10', amount: 1 });
  await restoreBackup(db, backup);
  expect((await repo.getSettings()).nextReceipt).toBe(6);
  await repo.applyAdjustment(c.id, { effective_ym: '2026-04', rent: 2 });
  const o = JSON.parse(JSON.stringify(await exportBackup(db, await repo.getSettings())));
  o.rent_changes.push({ ...o.rent_changes[0], id: 'zzzzzzzz-1' });
  expect(() => parseBackup(JSON.stringify(o))).toThrow('mismo mes');
  const o2 = JSON.parse(JSON.stringify(await exportBackup(db, await repo.getSettings())));
  o2.contracts[0].initial_rent = 0;
  expect(() => parseBackup(JSON.stringify(o2))).toThrow('montos');
  const o3 = JSON.parse(JSON.stringify(await exportBackup(db, await repo.getSettings())));
  o3.contracts[0].status = 'ended';
  o3.contracts[0].ended_on = null;
  expect(() => parseBackup(JSON.stringify(o3))).toThrow('fecha de fin');
});
