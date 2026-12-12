import { BackupError, exportBackup, parseBackup, restoreBackup } from '../src/data/backup';
import { migrate } from '../src/data/db';
import { Repo } from '../src/data/repo';
import { seedDemo } from '../src/services/demo';
import { fixedClock, memoryDb, seqIds } from './helpers/sqlite';

async function fresh() {
  const db = memoryDb();
  await migrate(db);
  return { db, repo: new Repo(db, seqIds(), fixedClock()) };
}

const TODAY = '2026-12-12';

describe('backup', () => {
  test('round trip keeps every table and settings', async () => {
    const a = await fresh();
    await seedDemo(a.repo, TODAY);
    const json = JSON.stringify(await exportBackup(a.db, await a.repo.getSettings(), new Date('2026-12-12T10:00:00Z')));
    const parsed = parseBackup(json);
    expect(parsed.properties).toHaveLength(3);
    const b = await fresh();
    const r = await restoreBackup(b.db, parsed);
    expect(r).toEqual({ properties: 3, payments: 9 });
    for (const list of ['listProperties', 'listContracts', 'listChanges', 'listPeriods', 'listCharges', 'listPayments', 'listIndexValues'] as const)
      expect(await b.repo[list]()).toEqual(await a.repo[list]());
    const s = await b.repo.getSettings();
    expect(s).toMatchObject({ ownerName: 'Laura Fernández', nextReceipt: 50, onboarded: true, lastBackupAt: '' });
  });
  test('restore replaces what was there, atomically', async () => {
    const a = await fresh();
    await seedDemo(a.repo, TODAY);
    const backup = parseBackup(JSON.stringify(await exportBackup(a.db, await a.repo.getSettings())));
    const b = await fresh();
    await b.repo.createProperty({ name: 'Viejo' });
    await restoreBackup(b.db, backup);
    expect((await b.repo.listProperties()).map((p) => p.name)).not.toContain('Viejo');
    // a broken backup (FK to a missing period) rolls back and leaves the data as it was
    const bad = { ...backup, payments: [...backup.payments, { ...backup.payments[0], id: 'zzzzzzzz-1', period_id: 'missing-period' }] };
    await expect(restoreBackup(b.db, bad as never)).rejects.toThrow();
    expect(await b.repo.listProperties()).toHaveLength(3);
  });
  test('rejects invalid files with a clear message', async () => {
    const a = await fresh();
    await seedDemo(a.repo, TODAY);
    const good = await exportBackup(a.db, await a.repo.getSettings());
    const bad = (mut: (o: Record<string, unknown>) => void) => {
      const o = JSON.parse(JSON.stringify(good));
      mut(o);
      return () => parseBackup(JSON.stringify(o));
    };
    expect(() => parseBackup('no')).toThrow(BackupError);
    expect(() => parseBackup('[]')).toThrow('formato');
    expect(bad((o) => (o.app = 'dulce-cuenta'))).toThrow('no es de Alquiler al Día');
    expect(bad((o) => (o.version = 99))).toThrow('versión más nueva');
    expect(bad((o) => delete o.payments)).toThrow('payments');
    expect(bad((o) => ((o.contracts as Record<string, unknown>[])[0].due_day = 31))).toThrow('día de vencimiento');
    expect(bad((o) => ((o.contracts as Record<string, unknown>[])[0].property_id = 'zzzzzzzz-9'))).toThrow('inmueble inexistente');
    expect(bad((o) => ((o.payments as Record<string, unknown>[])[0].amount = -5))).toThrow('pago');
    expect(bad((o) => ((o.payments as Record<string, unknown>[])[0].period_id = 'zzzzzzzz-9'))).toThrow('mes inexistente');
    expect(bad((o) => ((o.periods as Record<string, unknown>[])[1].ym = (o.periods as Record<string, unknown>[])[0].ym))).toThrow();
    expect(bad((o) => ((o.properties as Record<string, unknown>[])[1].id = (o.properties as Record<string, unknown>[])[0].id))).toThrow('ids repetidos');
    expect(bad((o) => ((o.properties as Record<string, unknown>[])[0].name = 'x'.repeat(500)))).toThrow('nombre');
    expect(bad((o) => ((o.contracts as Record<string, unknown>[])[0].adjust_method = 'magic'))).toThrow('tipo de ajuste');
    expect(bad((o) => ((o.contracts as Record<string, unknown>[])[1].property_id = (o.contracts as Record<string, unknown>[])[0].property_id))).toThrow('dos contratos activos');
    expect(bad((o) => ((o.index_values as Record<string, unknown>[])[0].key = 'ayer'))).toThrow('valor');
    expect(() => parseBackup('x'.repeat(31 * 1024 * 1024))).toThrow('demasiado grande');
  });
  test('tolerates missing optional parts and repairs the receipt counter', async () => {
    const a = await fresh();
    await seedDemo(a.repo, TODAY);
    const o = JSON.parse(JSON.stringify(await exportBackup(a.db, await a.repo.getSettings())));
    delete o.index_values;
    o.settings = { nextReceipt: 3, currency: 'NOPE', ownerName: 42 };
    const p = parseBackup(JSON.stringify(o));
    expect(p.index_values).toEqual([]);
    expect(p.settings).toMatchObject({ nextReceipt: 50, currency: 'ARS', ownerName: '' });
  });
});
