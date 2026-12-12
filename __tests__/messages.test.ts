import { DEFAULT_TEMPLATES, renderMessage } from '../src/domain/messages';
import { normalizePhone, whatsappUrl } from '../src/domain/phone';
import { change, contract, period } from './helpers/fixtures';

const property = { id: 'p1', name: 'Depto Palermo', address: 'Gorriti 4520', notes: null, created_at: '', updated_at: '' };
const nb = (s: string) => s.replace(/ | /g, ' ');

describe('messages', () => {
  test('due reminder with extras', () => {
    const msg = renderMessage(DEFAULT_TEMPLATES.reminder, { contract: contract(), property, period: period('2026-12', 50000000), due: 59000000, balance: 59000000, extrasDetail: 'alquiler $ 500.000 + expensas $ 90.000' });
    expect(nb(msg)).toContain('Hola Lucía');
    expect(msg).toContain('diciembre 2026');
    expect(msg).toContain('(Depto Palermo)');
    expect(nb(msg)).toContain('590.000');
    expect(msg).toContain('expensas');
    expect(msg).not.toMatch(/\{\w+\}/);
  });
  test('late notice shows the balance', () => {
    const msg = nb(renderMessage(DEFAULT_TEMPLATES.late, { contract: contract(), property, period: period('2026-11', 50000000), due: 50000000, balance: 20000000 }));
    expect(msg).toContain('saldo de $ 200.000');
  });
  test('receipt message: paid in full and partial', () => {
    const full = renderMessage(DEFAULT_TEMPLATES.receipt, { contract: contract(), property, period: period('2026-12', 1), balance: 0, payment: { amount: 50000000, receipt_no: 41 } });
    expect(full).toContain('Recibo N° 41');
    expect(full).toContain('El mes queda pagado');
    const part = nb(renderMessage(DEFAULT_TEMPLATES.receipt, { contract: contract(), property, period: period('2026-12', 1), balance: 100, payment: { amount: 5, receipt_no: 2 } }));
    expect(part).toContain('Queda un saldo de $ 1,00');
  });
  test('adjustment notice with index and percentage', () => {
    const msg = nb(renderMessage(DEFAULT_TEMPLATES.adjustment, { contract: contract(), property, change: change('2027-03', 52530000, { prev_rent: 50000000 }) }));
    expect(msg).toContain('desde marzo 2027');
    expect(msg).toContain('corresponde el ajuste del alquiler de Depto Palermo por IPC');
    expect(msg).toContain('$ 500.000,00 a $ 525.300,00 (+5,06 %)');
  });
  test('adjustment without index label and contract ending', () => {
    const msg = renderMessage(DEFAULT_TEMPLATES.adjustment, { contract: contract({ index_code: null }), property, change: change('2027-03', 2, { prev_rent: 1 }) });
    expect(msg).toContain('de Depto Palermo: pasa');
    expect(renderMessage(DEFAULT_TEMPLATES.ending, { contract: contract(), property })).toContain('29 feb 2028');
  });
  test('unknown placeholders stay, no double spaces', () => {
    const msg = renderMessage('Hola  {nombre} {xyz} .', { contract: contract({ tenant_name: '  Ana  María ' }), property });
    expect(msg).toBe('Hola Ana {xyz}.');
  });
  test('values are not re-expanded (a tenant called "{saldo}")', () => {
    expect(nb(renderMessage('{nombre_completo} debe {saldo}', { contract: contract({ tenant_name: '{saldo}' }), property, balance: 0 }))).toBe('{saldo} debe $ 0,00');
  });
});

describe('phones', () => {
  test.each([
    ['11 5555-1234', '54', '5491155551234'],
    ['011 15 5555-1234', '54', '5491155551234'],
    ['+54 9 11 5555-1234', '54', '5491155551234'],
    ['351 15 444-5566', '54', '5493514445566'],
    ['+34 612 345 678', '54', '34612345678'],
    ['55 1234 5678', '52', '525512345678'],
    ['0034612345678', '54', '34612345678'],
  ])('%s (%s) → %s', (raw, cc, out) => expect(normalizePhone(raw, cc)).toBe(out));
  test('invalid', () => {
    expect(normalizePhone('', '54')).toBeNull();
    expect(normalizePhone('abc', '54')).toBeNull();
    expect(normalizePhone('123', '')).toBeNull();
  });
  test('wa.me links', () => {
    expect(whatsappUrl('549115', 'hola & chau')).toBe('https://wa.me/549115?text=hola%20%26%20chau');
    expect(whatsappUrl(null, 'x')).toBe('https://wa.me/?text=x');
  });
});
