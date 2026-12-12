import { currencyDecimals } from './money';

const UNITS = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco',
  'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function under100(n: number): string {
  if (n < 30) return UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  return u ? `${TENS[t]} y ${UNITS[u]}` : TENS[t];
}

function under1000(n: number): string {
  if (n === 100) return 'cien';
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [HUNDREDS[h], under100(rest)].filter(Boolean).join(' ');
}

/** "uno" becomes "un" before a noun: "veintiún mil", "un millón", "treinta y un pesos". */
function apocope(s: string): string {
  return s.replace(/veintiuno$/, 'veintiún').replace(/(^| )uno$/, '$1un');
}

/** Whole number in Spanish words, e.g. 1250000 → "un millón doscientos cincuenta mil". */
export function numberToWords(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Número no válido');
  if (n === 0) return 'cero';
  const parts: string[] = [];
  const groups: [number, string, string][] = [
    [1e12, 'billón', 'billones'],
    [1e6, 'millón', 'millones'],
  ];
  let rest = n;
  for (const [size, one, many] of groups) {
    const q = Math.floor(rest / size);
    if (q) {
      parts.push(q === 1 ? `un ${one}` : `${apocope(numberToWords(q))} ${many}`);
      rest %= size;
    }
  }
  const thousands = Math.floor(rest / 1000);
  if (thousands) parts.push(thousands === 1 ? 'mil' : `${apocope(under1000(thousands))} mil`);
  const last = rest % 1000;
  if (last) parts.push(under1000(last));
  return parts.join(' ');
}

const CURRENCY_WORDS: Record<string, [string, string]> = {
  ARS: ['peso', 'pesos'], MXN: ['peso', 'pesos'], COP: ['peso', 'pesos'], CLP: ['peso', 'pesos'], UYU: ['peso', 'pesos'], DOP: ['peso', 'pesos'],
  USD: ['dólar estadounidense', 'dólares estadounidenses'], EUR: ['euro', 'euros'], PEN: ['sol', 'soles'], GTQ: ['quetzal', 'quetzales'],
  BOB: ['boliviano', 'bolivianos'], PYG: ['guaraní', 'guaraníes'], VES: ['bolívar', 'bolívares'], HNL: ['lempira', 'lempiras'],
  NIO: ['córdoba', 'córdobas'], CRC: ['colón', 'colones'],
};

/** "pesos ciento veinte mil con 50/100" (receipt style). */
export function amountInWords(cents: number, currency: string): string {
  const d = currencyDecimals(currency);
  const whole = Math.floor(cents / 10 ** d);
  const frac = cents - whole * 10 ** d;
  const [one, many] = CURRENCY_WORDS[currency] ?? [currency, currency];
  // the currency goes first ("pesos ciento veintiuno"), so the number keeps its full form; exactly 1 is "un peso"
  const head = whole === 1 ? `un ${one}` : `${many} ${numberToWords(whole)}`;
  return d > 0 ? `${head} con ${String(frac).padStart(d, '0')}/1${'0'.repeat(d)}` : head;
}
