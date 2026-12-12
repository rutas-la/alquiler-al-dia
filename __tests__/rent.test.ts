import {
  adjustmentSlots, adjustState, applyFactor, compoundFactor, daysLate, daysToEnd, lastYM, lateFee, monthlyWindow, monthsDue, nextAdjustment, pctLabel,
  periodStatus, periodTotals, ratioFactor, rentAt, sumByCurrency, suspiciousFactor,
} from '../src/domain/rent';
import { change, contract, period } from './helpers/fixtures';

describe('rentAt', () => {
  const c = contract();
  test('initial rent before any change', () => expect(rentAt(c, [], '2026-05')).toBe(50000000));
  test('latest change on or before the month wins', () => {
    const ch = [change('2026-06', 55000000), change('2026-09', 60000000)];
    expect(rentAt(c, ch, '2026-05')).toBe(50000000);
    expect(rentAt(c, ch, '2026-06')).toBe(55000000);
    expect(rentAt(c, ch, '2026-08')).toBe(55000000);
    expect(rentAt(c, ch, '2027-01')).toBe(60000000);
  });
  test('order of the list does not matter', () => {
    expect(rentAt(c, [change('2026-09', 3), change('2026-06', 2)], '2026-12')).toBe(3);
  });
});

describe('months due', () => {
  test('from the start month to the current month', () => {
    expect(monthsDue(contract(), '2026-06-15')).toEqual(['2026-03', '2026-04', '2026-05', '2026-06']);
  });
  test('first tracked month later than the start', () => {
    expect(monthsDue(contract({ start_date: '2025-01-15', first_ym: '2026-05' }), '2026-06-01')).toEqual(['2026-05', '2026-06']);
  });
  test('first_ym earlier than the start never creates months before the start', () => {
    expect(monthsDue(contract({ first_ym: '2025-12' }), '2026-03-05')).toEqual(['2026-03']);
  });
  test('nothing before the contract starts', () => expect(monthsDue(contract({ start_date: '2027-01-01', first_ym: '2027-01' }), '2026-12-12')).toEqual([]));
  test('stops at the end of the contract', () => {
    const m = monthsDue(contract({ end_date: '2026-05-31' }), '2027-06-01');
    expect(m[m.length - 1]).toBe('2026-05');
  });
  test('ended contracts stop at the end date month', () => {
    const c = contract({ status: 'ended', ended_on: '2026-04-20' });
    expect(lastYM(c)).toBe('2026-04');
    expect(monthsDue(c, '2026-12-01')).toEqual(['2026-03', '2026-04']);
  });
  test('ended after the contract end keeps the contract end', () => {
    expect(lastYM(contract({ status: 'ended', ended_on: '2029-01-01' }))).toBe('2028-02');
  });
});

describe('adjustment schedule', () => {
  test('quarterly from the start date', () => {
    const s = adjustmentSlots(contract());
    expect(s.slice(0, 3).map((x) => x.ym)).toEqual(['2026-06', '2026-09', '2026-12']);
    expect(s[0]).toEqual({ n: 1, ym: '2026-06', date: '2026-06-01', baseDate: '2026-03-01' });
    expect(s[1].baseDate).toBe('2026-06-01');
    expect(s[s.length - 1].ym).toBe('2027-12'); // 2028-03 is after the end
  });
  test('end-of-month start dates keep their day', () => {
    const s = adjustmentSlots(contract({ start_date: '2026-01-31', end_date: '2027-01-30', adjust_every: 1 }));
    expect(s[0].date).toBe('2026-02-28');
    expect(s[1].date).toBe('2026-03-31');
  });
  test('an adjustment dated after the contract end is not listed', () => {
    const s = adjustmentSlots(contract({ start_date: '2025-01-20', end_date: '2027-01-15', adjust_every: 12 }));
    expect(s.map((x) => x.date)).toEqual(['2026-01-20']);
  });
  test('no slots without adjustments', () => expect(adjustmentSlots(contract({ adjust_method: 'none' }))).toEqual([]));
  test('next adjustment skips the applied ones', () => {
    const c = contract();
    expect(nextAdjustment(c, [])!.ym).toBe('2026-06');
    expect(nextAdjustment(c, [change('2026-06', 1)])!.ym).toBe('2026-09');
    expect(nextAdjustment(c, [{ ...change('2026-06', 1), contract_id: 'other' }])!.ym).toBe('2026-06');
  });
  test('adjustments before the first tracked month are considered already included', () => {
    const c = contract({ start_date: '2025-03-01', first_ym: '2026-05' });
    expect(nextAdjustment(c, [])!.ym).toBe('2026-06');
    // the first tracked month is itself an adjustment month: the typed rent already includes it
    expect(nextAdjustment(contract({ start_date: '2025-03-01', first_ym: '2026-06' }), [])!.ym).toBe('2026-09');
    // a brand-new contract: first tracked month = start month, the first adjustment is still pending
    expect(nextAdjustment(contract({ first_ym: '2026-03' }), [])!.ym).toBe('2026-06');
  });
  test('state: due, soon or none', () => {
    const c = contract();
    expect(adjustState(c, [], '2026-04-20').kind).toBe('none');
    expect(adjustState(c, [], '2026-05-20')).toMatchObject({ kind: 'soon', inMonths: 1 });
    expect(adjustState(c, [], '2026-06-01')).toMatchObject({ kind: 'due', monthsLate: 0 });
    expect(adjustState(c, [], '2026-08-01')).toMatchObject({ kind: 'due', monthsLate: 2 });
    expect(adjustState({ ...c, status: 'ended' }, [], '2026-06-01').kind).toBe('none');
    const last = contract({ end_date: '2026-07-31' });
    expect(adjustState(last, [change('2026-06', 1)], '2026-07-10').kind).toBe('none');
  });
});

describe('factors', () => {
  test('monthly window with lag', () => {
    expect(monthlyWindow('2026-06', 3, 2)).toEqual(['2026-02', '2026-03', '2026-04']);
    expect(monthlyWindow('2026-06', 3, 1)).toEqual(['2026-03', '2026-04', '2026-05']);
    expect(monthlyWindow('2026-01', 2, 1)).toEqual(['2025-11', '2025-12']);
    expect(monthlyWindow('2026-06', 1, 0)).toEqual(['2026-05']);
  });
  test('compound monthly variations', () => {
    expect(compoundFactor([2, 3])).toBeCloseTo(1.0506, 10);
    expect(compoundFactor([])).toBe(1);
    expect(compoundFactor([-1, 1])).toBeCloseTo(0.9999, 10);
  });
  test('index ratio', () => {
    expect(ratioFactor(20, 25)).toBe(1.25);
    expect(() => ratioFactor(0, 25)).toThrow();
    expect(() => ratioFactor(20, -1)).toThrow();
  });
  test('apply factor with rounding', () => {
    expect(applyFactor(50000000, 1.0506)).toBe(52530000);
    expect(applyFactor(65000000, 1.06263, 100000)).toBe(69100000);
    expect(applyFactor(12345, 1, 0)).toBe(12345);
    expect(applyFactor(10, 0.0001, 100)).toBe(100);
    expect(() => applyFactor(100, NaN)).toThrow();
    expect(() => applyFactor(100, -1)).toThrow();
  });
  test('labels and sanity', () => {
    expect(pctLabel(1.0506)).toBe('+5,06 %');
    expect(pctLabel(0.98)).toBe('-2,00 %');
    expect(suspiciousFactor(1.3)).toBe(false);
    expect(suspiciousFactor(25)).toBe(true);
    expect(suspiciousFactor(0.4)).toBe(true);
  });
});

describe('balances', () => {
  const p = period('2026-06', 50000000);
  const charges = [{ id: 'x', period_id: p.id, description: 'Expensas', amount: 9000000, created_at: '' }, { id: 'y', period_id: 'other', description: 'Luz', amount: 1, created_at: '' }];
  const pays = (amounts: number[]) => amounts.map((a, i) => ({ id: `pay${i}`, period_id: p.id, paid_on: '2026-06-05', amount: a, method: 'cash' as const, receipt_no: i + 1, notes: null, created_at: '' }));
  test('totals include only this month', () => {
    expect(periodTotals(p, charges, pays([20000000]))).toEqual({ rent: 50000000, extras: 9000000, due: 59000000, paid: 20000000, balance: 39000000 });
  });
  test('status by date and payments', () => {
    const t0 = periodTotals(p, [], []);
    expect(periodStatus(p, t0, '2026-06-10')).toBe('pending');
    expect(periodStatus(p, t0, '2026-06-11')).toBe('late');
    expect(periodStatus(p, periodTotals(p, [], pays([1])), '2026-06-01')).toBe('partial');
    expect(periodStatus(p, periodTotals(p, [], pays([50000000])), '2026-08-01')).toBe('paid');
    expect(periodStatus(p, periodTotals(p, [], pays([60000000])), '2026-08-01')).toBe('paid');
    expect(periodStatus(period('2026-06', 0), periodTotals(period('2026-06', 0), [], []), '2026-08-01')).toBe('paid');
  });
  test('late fee: daily % over unpaid rent only', () => {
    const t = periodTotals(p, charges, []);
    expect(daysLate(p, '2026-06-20')).toBe(10);
    expect(lateFee(p, t, 0.5, '2026-06-20')).toBe(2500000); // 500.000 × 0,5 % × 10
    expect(lateFee(p, t, null, '2026-06-20')).toBe(0);
    expect(lateFee(p, t, 0.5, '2026-06-10')).toBe(0);
    const partial = periodTotals(p, [], pays([40000000]));
    expect(lateFee(p, partial, 1, '2026-06-12')).toBe(200000); // 100.000 × 1 % × 2
  });
  test('days to end and sums by currency', () => {
    expect(daysToEnd(contract({ end_date: '2026-07-01' }), '2026-06-01')).toBe(30);
    expect(sumByCurrency([{ currency: 'ARS', amount: 5 }, { currency: 'USD', amount: 2 }, { currency: 'ARS', amount: 1 }])).toEqual({ ARS: 6, USD: 2 });
  });
});
