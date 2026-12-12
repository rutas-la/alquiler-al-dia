import { decimalInput, parseDecimal } from '../src/domain/numbers';
import { amountInWords, numberToWords } from '../src/domain/words';

describe('parseDecimal', () => {
  test.each([
    ['2,5', 2.5], ['2.5', 2.5], ['27,4512', 27.4512], ['27.4512', 27.4512], ['1.234,56', 1234.56], ['1,234.56', 1234.56],
    ['-0,3', -0.3], ['+3', 3], ['3 %', 3], ['0', 0], [',5', 0.5], ['12.345.678,9', 12345678.9],
  ])('%s → %s', (input, out) => expect(parseDecimal(input)).toBeCloseTo(out as number, 8));
  test.each(['', 'abc', '1,2,3', '1.2.3', '2,5x', '1.23,4,5', '--2', '12,34.5,6'])('rejects %s', (input) => expect(parseDecimal(input)).toBeNull());
  test('decimalInput', () => {
    expect(decimalInput(2.5)).toBe('2,5');
    expect(decimalInput(null)).toBe('');
    expect(decimalInput(NaN)).toBe('');
  });
});

describe('numberToWords', () => {
  test.each([
    [0, 'cero'], [1, 'uno'], [15, 'quince'], [21, 'veintiuno'], [30, 'treinta'], [31, 'treinta y uno'], [100, 'cien'], [101, 'ciento uno'],
    [500, 'quinientos'], [999, 'novecientos noventa y nueve'], [1000, 'mil'], [1001, 'mil uno'], [2000, 'dos mil'], [21000, 'veintiún mil'],
    [31000, 'treinta y un mil'], [100000, 'cien mil'], [101000, 'ciento un mil'], [650000, 'seiscientos cincuenta mil'],
    [1000000, 'un millón'], [1250000, 'un millón doscientos cincuenta mil'], [2000000, 'dos millones'], [21000000, 'veintiún millones'],
    [1000000000, 'mil millones'], [1000000000000, 'un billón'],
  ])('%i', (n, w) => expect(numberToWords(n)).toBe(w));
  test('rejects invalid numbers', () => {
    expect(() => numberToWords(-1)).toThrow();
    expect(() => numberToWords(1.5)).toThrow();
  });
  test('amountInWords', () => {
    expect(amountInWords(65000000, 'ARS')).toBe('pesos seiscientos cincuenta mil con 00/100');
    expect(amountInWords(100, 'ARS')).toBe('un peso con 00/100');
    expect(amountInWords(100, 'USD')).toBe('un dólar estadounidense con 00/100');
    expect(amountInWords(12100, 'ARS')).toBe('pesos ciento veintiuno con 00/100');
    expect(amountInWords(63050, 'USD')).toBe('dólares estadounidenses seiscientos treinta con 50/100');
    expect(amountInWords(2100000, 'ARS')).toBe('pesos veintiún mil con 00/100');
    expect(amountInWords(450000, 'CLP')).toBe('pesos cuatrocientos cincuenta mil');
    expect(amountInWords(5, 'XXX')).toContain('XXX');
  });
});
