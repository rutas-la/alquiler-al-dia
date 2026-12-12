import { Cents } from './types';

export interface CurrencyInfo {
  code: string;
  label: string;
  decimals: number;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', label: 'Dólar (USD)', decimals: 2 },
  { code: 'EUR', label: 'Euro (EUR)', decimals: 2 },
  { code: 'MXN', label: 'Peso mexicano (MXN)', decimals: 2 },
  { code: 'COP', label: 'Peso colombiano (COP)', decimals: 0 },
  { code: 'ARS', label: 'Peso argentino (ARS)', decimals: 2 },
  { code: 'CLP', label: 'Peso chileno (CLP)', decimals: 0 },
  { code: 'PEN', label: 'Sol peruano (PEN)', decimals: 2 },
  { code: 'GTQ', label: 'Quetzal (GTQ)', decimals: 2 },
  { code: 'DOP', label: 'Peso dominicano (DOP)', decimals: 2 },
  { code: 'BOB', label: 'Boliviano (BOB)', decimals: 2 },
  { code: 'PYG', label: 'Guaraní (PYG)', decimals: 0 },
  { code: 'UYU', label: 'Peso uruguayo (UYU)', decimals: 2 },
  { code: 'VES', label: 'Bolívar (VES)', decimals: 2 },
  { code: 'HNL', label: 'Lempira (HNL)', decimals: 2 },
  { code: 'NIO', label: 'Córdoba (NIO)', decimals: 2 },
  { code: 'CRC', label: 'Colón (CRC)', decimals: 2 },
];

export function currencyDecimals(code: string): number {
  return CURRENCIES.find((c) => c.code === code)?.decimals ?? 2;
}

/**
 * Parses user input like "1.234,56", "1,234.56", "1500", "12,5" into minor units.
 * Returns null when the text is not a positive amount.
 */
export function parseAmount(input: string, currency = 'USD'): Cents | null {
  const decimals = currencyDecimals(currency);
  const s = (input ?? '').trim().replace(/[\s$€]/g, '');
  if (!s || /[^0-9.,]/.test(s)) return null;
  let intPart = s;
  let fracPart = '';
  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    const decSep = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const idx = s.lastIndexOf(decSep);
    intPart = s.slice(0, idx);
    fracPart = s.slice(idx + 1);
    if (intPart.includes(decSep)) return null;
  } else if (hasDot || hasComma) {
    const sep = hasDot ? '.' : ',';
    const pieces = s.split(sep);
    // "1.500" is fifteen hundred, but "0.500" is half: a leading 0 group is never a thousands group
    const leadsWithZero = /^0/.test(pieces[0]);
    const isThousands =
      pieces.length > 2 || (pieces[1].length === 3 && pieces[0].length > 0 && !leadsWithZero) || (decimals === 0 && !leadsWithZero);
    if (isThousands) {
      if (pieces.slice(1).some((p) => p.length !== 3)) {
        if (decimals === 0) return null;
        return null;
      }
      intPart = pieces.join('');
    } else {
      intPart = pieces[0];
      fracPart = pieces[1];
    }
  }
  if (pieces2invalid(intPart, fracPart)) return null;
  intPart = intPart.replace(/[.,]/g, '');
  if (fracPart.length > decimals) return null;
  const value = Number(intPart || '0') * 10 ** decimals + Number(fracPart.padEnd(decimals, '0') || '0');
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

function pieces2invalid(intPart: string, fracPart: string): boolean {
  if (!intPart && !fracPart) return true;
  if (!/^[\d.,]*$/.test(intPart) || !/^\d*$/.test(fracPart)) return true;
  // thousands groups inside the integer part must be 3 digits
  const groups = intPart.split(/[.,]/);
  if (groups.length > 1 && groups.slice(1).some((g) => g.length !== 3)) return true;
  return false;
}

const LOCALE_BY_CURRENCY: Record<string, string> = {
  USD: 'es-AR', EUR: 'es-ES', MXN: 'es-MX', COP: 'es-CO', ARS: 'es-AR', CLP: 'es-CL', PEN: 'es-PE', GTQ: 'es-GT',
  DOP: 'es-DO', BOB: 'es-BO', PYG: 'es-PY', UYU: 'es-UY', VES: 'es-VE', HNL: 'es-HN', NIO: 'es-NI', CRC: 'es-CR',
};

export function localeFor(currency: string): string {
  return LOCALE_BY_CURRENCY[currency] ?? 'es';
}

export function formatMoney(cents: Cents, currency = 'USD', locale?: string): string {
  const decimals = currencyDecimals(currency);
  const value = cents / 10 ** decimals;
  try {
    return new Intl.NumberFormat(locale ?? localeFor(currency), {
      style: 'currency',
      currency,
      // a rent in dollars must never look like one in pesos: USD always shows "US$"
      currencyDisplay: currency === 'USD' ? 'symbol' : 'narrowSymbol',
      // whole amounts read better without ",00" ($ 650.000); cents show when there are any ($ 1.234,50)
      minimumFractionDigits: cents % 10 ** decimals === 0 ? 0 : decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(decimals)}`;
  }
}

/** Splits total into n parts that add up exactly; the remainder goes to the first parts. */
export function splitEvenly(total: Cents, n: number): Cents[] {
  if (!Number.isInteger(n) || n < 1) throw new Error('El número de cuotas debe ser al menos 1');
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error('El total debe ser positivo');
  const base = Math.floor(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

/** Plain number for an input box, e.g. 125050 -> "1250.50" (USD) or 15000 -> "15000" (COP). */
export function centsToInput(cents: Cents, currency = 'USD'): string {
  const d = currencyDecimals(currency);
  return (cents / 10 ** d).toFixed(d);
}

/** Like parseAmount, but an empty box or "0" means zero. Returns null only for invalid text. */
export function parseAmountOrZero(input: string, currency = 'USD'): Cents | null {
  const s = (input ?? '').trim().replace(/[\s$€]/g, '');
  if (!s || /^0+([.,]0*)?$/.test(s)) return 0;
  return parseAmount(s, currency);
}

/** Like centsToInput, but zero shows as an empty box. */
export function moneyInput(cents: Cents | null | undefined, currency = 'USD'): string {
  return cents ? centsToInput(cents, currency) : '';
}
