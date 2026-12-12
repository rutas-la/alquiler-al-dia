import { addDays, addMonths, addMonthsYM, dateInMonth, daysBetween, formatDateShort, isValidISODate, isValidYM, monthsBetweenYM, parseDateInput, parseYMInput, ymLabel, ymOf, ymShort } from '../src/domain/dates';

describe('dates', () => {
  test('valid ISO dates', () => {
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-13-01')).toBe(false);
  });
  test('addMonths clamps to month end and keeps the anchor day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-02-28', 1, 31)).toBe('2026-03-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-01', '2027-01-01')).toBe(31);
  });
  test('parseDateInput future and past modes', () => {
    expect(parseDateInput('5/1', '2026-12-12')).toBe('2027-01-05');
    expect(parseDateInput('5/1', '2026-12-12', true)).toBe('2026-01-05');
    expect(parseDateInput('20/12', '2026-12-12', true)).toBe('2025-12-20');
    expect(parseDateInput('12/12', '2026-12-12', true)).toBe('2026-12-12');
    expect(parseDateInput('1/3/25', '2026-12-12', true)).toBe('2025-03-01');
    expect(parseDateInput('31/2/2026', '2026-12-12')).toBeNull();
    expect(formatDateShort('2026-03-01')).toBe('01/03/2026');
  });
});

describe('months', () => {
  test('ym helpers', () => {
    expect(isValidYM('2026-12')).toBe(true);
    expect(isValidYM('2026-13')).toBe(false);
    expect(isValidYM('2026-1')).toBe(false);
    expect(ymOf('2026-12-31')).toBe('2026-12');
    expect(addMonthsYM('2026-12', 1)).toBe('2027-01');
    expect(addMonthsYM('2026-01', -1)).toBe('2025-12');
    expect(addMonthsYM('2026-03', -27)).toBe('2023-12');
    expect(monthsBetweenYM('2025-11', '2026-02')).toBe(3);
    expect(monthsBetweenYM('2026-02', '2025-11')).toBe(-3);
    expect(() => addMonthsYM('x', 1)).toThrow();
  });
  test('labels', () => {
    expect(ymLabel('2026-12')).toBe('diciembre 2026');
    expect(ymShort('2026-09')).toBe('sep 2026');
  });
  test('dateInMonth clamps', () => {
    expect(dateInMonth('2026-02', 31)).toBe('2026-02-28');
    expect(dateInMonth('2028-02', 29)).toBe('2028-02-29');
    expect(dateInMonth('2026-12', 10)).toBe('2026-12-10');
    expect(dateInMonth('2026-12', 0)).toBe('2026-12-01');
  });
  test('parseYMInput', () => {
    expect(parseYMInput('03/2026')).toBe('2026-03');
    expect(parseYMInput('3/26')).toBe('2026-03');
    expect(parseYMInput('2026-03')).toBe('2026-03');
    expect(parseYMInput('marzo 2026')).toBe('2026-03');
    expect(parseYMInput('mar 2026')).toBe('2026-03');
    expect(parseYMInput('13/2026')).toBeNull();
    expect(parseYMInput('ma 2026')).toBeNull();
    expect(parseYMInput('')).toBeNull();
  });
});
