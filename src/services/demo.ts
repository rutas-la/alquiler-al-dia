import { Platform } from 'react-native';
import { Repo } from '../data/repo';
import { addDays, addMonths, addMonthsYM, dateInMonth, todayISO, ymOf } from '../domain/dates';

/** Web-only demo data (the web build is a public demo for screenshots and previews). */
export async function maybeSeedDemo(repo: Repo): Promise<void> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  if ((await repo.countProperties()) > 0 || (await repo.getSettings()).onboarded) return;
  await seedDemo(repo, todayISO());
}

const $ = (pesos: number) => Math.round(pesos * 100);

export async function seedDemo(repo: Repo, t: string): Promise<void> {
  await repo.saveSettings({ ownerName: 'Laura Fernández', ownerDoc: 'CUIT 27-23456789-4', currency: 'ARS', countryCode: '54', nextReceipt: 41, lastBackupAt: t, onboarded: true });
  const cur = ymOf(t);
  const first = addMonthsYM(cur, -3);

  // 1) IPC quarterly, adjustment due this month
  const palermo = await repo.createProperty({ name: 'Depto Palermo 3B', address: 'Gorriti 4520, 3° B, CABA' });
  const c1 = await repo.createContract({
    property_id: palermo.id, tenant_name: 'Lucía Benítez', tenant_phone: '11 5555-1234', tenant_doc: 'DNI 38.123.456',
    start_date: dateInMonth(addMonthsYM(cur, -15), 1), end_date: addDays(addMonths(dateInMonth(addMonthsYM(cur, -15), 1), 36), -1),
    due_day: 10, currency: 'ARS', initial_rent: $(650000), adjust_method: 'monthly', index_code: 'IPC', adjust_every: 3, index_lag: 2,
    first_ym: first, deposit: $(600000), late_daily_pct: 0.5,
  });
  // 2) ICL every 6 months, adjustment next month, one month late
  const bernal = await repo.createProperty({ name: 'Casa Bernal', address: 'Zapiola 812, Bernal' });
  const c2 = await repo.createContract({
    property_id: bernal.id, tenant_name: 'Martín Ríos', tenant_phone: '11 4444-9876',
    start_date: dateInMonth(addMonthsYM(cur, -5), 5), end_date: addDays(addMonths(dateInMonth(addMonthsYM(cur, -5), 5), 24), -1),
    due_day: 5, currency: 'ARS', initial_rent: $(480000), adjust_method: 'ratio', index_code: 'ICL', adjust_every: 6, first_ym: first, late_daily_pct: 0.3,
  });
  // 3) Store in dollars, fixed yearly %, contract ending soon
  const local = await repo.createProperty({ name: 'Local Av. Mitre', address: 'Av. Mitre 1650, Avellaneda' });
  const c3 = await repo.createContract({
    property_id: local.id, tenant_name: 'Kiosco Sol (Carla Méndez)', tenant_phone: '11 3333-2222',
    start_date: addDays(addMonths(addDays(t, 45), -24), 1), end_date: addDays(t, 45),
    due_day: 1, currency: 'USD', initial_rent: $(630), adjust_method: 'percent', index_code: 'Fijo', fixed_pct: 5, adjust_every: 12, first_ym: first,
  });
  await repo.syncPeriods(t);
  const periods = await repo.listPeriods();
  const per = (cid: string, ym: string) => periods.find((p) => p.contract_id === cid && p.ym === ym)!;
  const pay = async (cid: string, back: number, amount: number, days: number, method: 'cash' | 'transfer' = 'transfer') => {
    const p = per(cid, addMonthsYM(cur, -back));
    if (p) await repo.addPayment(p.id, { paid_on: addDays(p.due_date, days), amount: $(amount), method });
  };
  for (const back of [3, 2, 1]) {
    const p = per(c1.id, addMonthsYM(cur, -back));
    if (p) await repo.addCharge(p.id, 'Expensas', $(95000));
  }
  await pay(c1.id, 3, 745000, -2);
  await pay(c1.id, 2, 745000, 0);
  await pay(c1.id, 1, 745000, 1);
  await pay(c2.id, 3, 480000, 0, 'cash');
  await pay(c2.id, 2, 480000, 3, 'cash');
  await pay(c2.id, 1, 200000, 6, 'cash');
  await pay(c3.id, 3, 630, 0);
  await pay(c3.id, 2, 630, 0);
  await pay(c3.id, 1, 630, 2);
  // the rent typed for Palermo already included the adjustment of three months ago
  await repo.applyAdjustment(c1.id, { effective_ym: first, rent: $(650000), factor: 1, detail: 'Sin cambio (ya incluido)' });

  // index values the owner already typed
  const months = [-6, -5, -4, -3, -2];
  const ipc = [2.4, 2.1, 1.9, 2.2, 2.0];
  for (let i = 0; i < months.length; i++) await repo.saveIndexValue('IPC', addMonthsYM(cur, months[i]), ipc[i]);
  await repo.saveIndexValue('ICL', dateInMonth(addMonthsYM(cur, -5), 5), 24.8731);
}
