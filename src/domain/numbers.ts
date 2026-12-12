/**
 * Reads a decimal number the way people type it: "2,5", "2.5", "1.234,56", "1,234.56", "-0,3", "3 %".
 * A lone dot or comma is the decimal separator (index values like "27.4512" or "27,4512").
 */
export function parseDecimal(input: string): number | null {
  let s = (input ?? '').trim().replace(/\s|%/g, '');
  if (!s) return null;
  let sign = 1;
  if (s.startsWith('-') || s.startsWith('−')) {
    sign = -1;
    s = s.slice(1);
  } else if (s.startsWith('+')) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ',';
    const thou = dec === '.' ? ',' : '.';
    const [int, frac, ...rest] = s.split(dec);
    if (rest.length || frac === undefined) return null;
    if (!/^\d{1,3}(\d{3})*$/.test(int.split(thou).join('')) || int.split(thou).slice(1).some((g) => g.length !== 3)) return null;
    s = `${int.split(thou).join('')}.${frac}`;
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.';
    const parts = s.split(sep);
    if (parts.length !== 2) return null;
    s = `${parts[0] || '0'}.${parts[1]}`;
  }
  if (!/^\d+(\.\d+)?$/.test(s) && !/^\d+\.$/.test(s)) return null;
  const v = sign * Number(s);
  return Number.isFinite(v) ? v : null;
}

/** Number for an input box with a decimal comma: 2.5 → "2,5". */
export function decimalInput(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '';
  return String(v).replace('.', ',');
}
