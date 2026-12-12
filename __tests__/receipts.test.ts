import { annualReport, csvCell, paymentsCsv } from '../src/domain/exporters';
import { alerts, monthSummary, periodRows, propertyRows } from '../src/domain/overview';
import { receiptHtml, receiptNumber, receiptText } from '../src/domain/receipts';
import { periodTotals } from '../src/domain/rent';
import { Charge, Payment } from '../src/domain/types';
import { change, contract, period } from './helpers/fixtures';

const property = { id: 'p1', name: 'Depto <Palermo>', address: 'Gorriti 4520', notes: null, created_at: '', updated_at: '' };
const nb = (s: string) => s.replace(/ | /g, ' ');
const pay = (id: string, period_id: string, amount: number, paid_on: string, receipt_no: number, notes: string | null = null): Payment => ({ id, period_id, amount, paid_on, receipt_no, method: 'transfer', notes, created_at: '' });

describe('receipts', () => {
  const c = contract({ tenant_doc: 'DNI 38.123.456' });
  const p = period('2026-12', 50000000);
  const charges: Charge[] = [{ id: 'ch', period_id: p.id, description: 'Expensas', amount: 9000000, created_at: '' }];
  const payment = pay('pay1', p.id, 59000000, '2026-12-08', 41);
  const data = { owner: { name: 'Laura Fernández', doc: 'CUIT 27-1' }, contract: c, property, period: p, charges, payment, totals: periodTotals(p, charges, [payment]) };
  test('number format', () => expect(receiptNumber(41)).toBe('000041'));
  test('text receipt', () => {
    const t = nb(receiptText(data));
    expect(t).toContain('RECIBO N° 000041');
    expect(t).toContain('Fecha: 08/12/2026');
    expect(t).toContain('la suma de $ 590.000,00 (pesos quinientos noventa mil con 00/100)');
    expect(t).toContain('en concepto de alquiler y cargos (expensas) de diciembre 2026 de Depto <Palermo>, Gorriti 4520');
    expect(t).toContain('No válido como factura');
    expect(t).toContain('Forma de pago: Transferencia');
    expect(t).toContain('El mes queda totalmente pagado');
    expect(t).toContain('Laura Fernández · CUIT 27-1');
  });
  test('partial payment shows the balance', () => {
    const partial = pay('p2', p.id, 9000000, '2026-12-08', 42);
    expect(nb(receiptText({ ...data, payment: partial, totals: periodTotals(p, charges, [partial]) }))).toContain('Saldo pendiente del mes: $ 500.000,00');
  });
  test('html escapes user text and has original + copy', () => {
    const html = receiptHtml({ ...data, payment: { ...payment, notes: '<script>x</script>' } });
    expect(html).toContain('Depto &lt;Palermo&gt;');
    expect(html).not.toContain('<script>x');
    expect(html).toContain('Original para el inquilino');
    expect(html).toContain('Duplicado para el propietario');
    expect(html).toContain('DNI 38.123.456');
    expect(html.match(/N° 000041/g)).toHaveLength(2);
  });
  test('html without owner name still has a signature line', () => {
    expect(receiptHtml({ ...data, owner: { name: '', doc: '' } })).toContain('Firma');
  });
});

describe('exporters', () => {
  test('csvCell neutralizes formulas but keeps negative numbers', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+54 11')).toBe('"\'+54 11"');
    expect(csvCell('-12,5')).toBe('"-12,5"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(5)).toBe('"5"');
  });
  const c1 = contract();
  const c2 = contract({ id: 'c2', currency: 'USD', property_id: 'p2' });
  const p2 = { ...property, id: 'p2', name: 'Local' };
  const per = [period('2026-11', 50000000), period('2026-12', 50000000), period('2027-01', 50000000), { ...period('2026-12', 60000, { contract_id: 'c2' }), id: 'usd-12' }];
  const pays = [pay('a', 'per-2026-11', 50000000, '2026-11-09', 1), pay('b', 'per-2026-12', 20000000, '2027-01-03', 2, '=cmd'), pay('c', 'usd-12', 60000, '2026-12-01', 3)];
  const d = { properties: [property, p2], contracts: [c1, c2], periods: per, charges: [], payments: pays };
  test('payments CSV', () => {
    const csv = paymentsCsv(d);
    const lines = csv.split('\r\n');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('"2026-11-09";"Depto <Palermo>";"Lucía Benítez";"noviembre 2026";"ARS";"500000.00";"Transferencia";"1";""');
    expect(lines[2]).toContain('"Local"');
    expect(lines[3]).toContain('"\'=cmd"');
  });
  test('annual report: cash basis by payment date, billed by month', () => {
    const r2026 = annualReport(d, 2026);
    const ars = r2026.find((r) => r.currency === 'ARS')!;
    expect(ars.collected).toBe(50000000);
    expect(ars.billed).toBe(100000000);
    expect(ars.pending).toBe(30000000);
    expect(ars.byMonth[10]).toBe(50000000);
    const usd = r2026.find((r) => r.currency === 'USD')!;
    expect(usd.collected).toBe(60000);
    const r2027 = annualReport(d, 2027).find((r) => r.currency === 'ARS')!;
    expect(r2027.collected).toBe(20000000);
    expect(r2027.billed).toBe(50000000);
    expect(r2027.byMonth[0]).toBe(20000000);
    expect(annualReport(d, 2020)).toEqual([]);
  });
});

describe('overview', () => {
  const c1 = contract({ late_daily_pct: 0.5 });
  const props = [property, { ...property, id: 'p2', name: 'Vacío' }];
  const per = [period('2026-11', 50000000), period('2026-12', 50000000)];
  const d = { properties: props, contracts: [c1], changes: [], periods: per, charges: [], payments: [pay('a', 'per-2026-11', 10000000, '2026-11-09', 1)] };
  test('rows, status and alerts', () => {
    const rows = periodRows(d, '2026-12-08');
    expect(rows.map((r) => r.period.ym)).toEqual(['2026-12', '2026-11']);
    expect(rows[1]).toMatchObject({ status: 'late', daysLate: 28 });
    const a = alerts(d, rows, '2026-12-08');
    expect(a[0].kind).toBe('late');
    expect(a.some((x) => x.kind === 'due_soon')).toBe(true);
    expect(a.some((x) => x.kind === 'adjust')).toBe(true); // 2026-12 is an adjustment month
  });
  test('property rows: debt and vacancy', () => {
    const rows = periodRows(d, '2026-12-08');
    const pr = propertyRows(d, rows, '2026-12-08');
    expect(pr[0]).toMatchObject({ debt: 40000000, lateMonths: 1 });
    expect(pr[0].current!.period.ym).toBe('2026-12');
    expect(pr[1]).toMatchObject({ contract: null, current: null, debt: 0 });
  });
  test('month summary', () => {
    const rows = periodRows(d, '2026-12-08');
    expect(monthSummary(rows, '2026-12-08')).toEqual({ billed: { ARS: 50000000 }, collected: { ARS: 0 }, pending: { ARS: 50000000 }, debt: { ARS: 40000000 } });
  });
  test('ending and ended contracts', () => {
    const ending = { ...d, contracts: [contract({ end_date: '2027-01-20', adjust_method: 'none' })] };
    const a = alerts(ending, periodRows(ending, '2026-12-01'), '2026-12-01');
    expect(a.find((x) => x.kind === 'ending')).toMatchObject({ inDays: 50 });
    const ended = { ...d, contracts: [contract({ status: 'ended', ended_on: '2026-11-30' })] };
    const a2 = alerts(ended, periodRows(ended, '2026-12-20'), '2026-12-20');
    expect(a2.map((x) => x.kind)).toEqual(['late', 'late']); // debts of an ended contract still show; no adjust/ending alerts
  });
  test('an applied adjustment clears the alert', () => {
    const d2 = { ...d, changes: [change('2026-12', 55000000)] };
    expect(alerts(d2, periodRows(d2, '2026-12-08'), '2026-12-08').some((x) => x.kind === 'adjust')).toBe(false);
  });
});
