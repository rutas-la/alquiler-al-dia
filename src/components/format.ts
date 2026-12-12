import { formatMoney } from '../domain/money';

/** "$ 120.000 · US$ 500" — totals that may mix currencies (a rent in pesos and another in dollars). */
export function moneyByCurrency(totals: Record<string, number>, fallbackCurrency: string, sep = ' · '): string {
  const entries = Object.entries(totals).filter(([, v]) => v !== 0);
  if (!entries.length) return formatMoney(0, fallbackCurrency);
  return entries
    .sort(([a], [b]) => (a === fallbackCurrency ? -1 : b === fallbackCurrency ? 1 : a.localeCompare(b)))
    .map(([c, v]) => formatMoney(v, c))
    .join(sep);
}
