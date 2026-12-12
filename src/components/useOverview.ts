import { useMemo } from 'react';
import { alerts, monthSummary, periodRows, propertyRows } from '../domain/overview';
import { useApp } from '../state/AppContext';

/** Derived views shared by the tabs and screens, recomputed only when data or the date change. */
export function useOverview() {
  const app = useApp();
  const { properties, contracts, changes, periods, charges, payments, today } = app;
  return useMemo(() => {
    const d = { properties, contracts, changes, periods, charges, payments };
    const rows = periodRows(d, today);
    return { rows, props: propertyRows(d, rows, today), alerts: alerts(d, rows, today), month: monthSummary(rows, today) };
  }, [properties, contracts, changes, periods, charges, payments, today]);
}
