import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { moneyByCurrency } from '../components/format';
import { Button, Card, Chip, colors, Empty, s } from '../components/ui';
import { MONTH_NAMES } from '../domain/dates';
import { annualReport } from '../domain/exporters';
import { formatMoney } from '../domain/money';
import { hasFeature } from '../domain/plan';
import { sumByCurrency } from '../domain/rent';
import { useApp } from '../state/AppContext';

export default function ReportScreen() {
  const { properties, contracts, periods, charges, payments, today, isPro, settings } = useApp();
  const thisYear = Number(today.slice(0, 4));
  const years = useMemo(() => {
    const set = new Set<number>([thisYear]);
    for (const p of payments) set.add(Number(p.paid_on.slice(0, 4)));
    for (const p of periods) set.add(Number(p.ym.slice(0, 4)));
    return [...set].sort((a, b) => b - a).slice(0, 6);
  }, [payments, periods, thisYear]);
  const [year, setYear] = useState(thisYear);
  const rows = useMemo(() => annualReport({ properties, contracts, periods, charges, payments }, year), [properties, contracts, periods, charges, payments, year]);

  if (!hasFeature('annual_report', isPro)) {
    return (
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <Empty icon="📊" title="Resumen anual" text="Cuánto cobraste en el año por cada inmueble, mes a mes, y cuánto quedó pendiente. Ideal para tu declaración de impuestos o para tu contador." />
        <Button testID="report-pro" title="Ver Pro ⭐" onPress={() => router.push({ pathname: '/paywall', params: { reason: 'report' } })} />
      </ScrollView>
    );
  }

  const total = (k: 'collected' | 'billed' | 'pending') => moneyByCurrency(sumByCurrency(rows.map((r) => ({ currency: r.currency, amount: r[k] }))), settings.currency);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {years.map((y) => (
          <Chip key={y} testID={`year-${y}`} label={String(y)} active={year === y} onPress={() => setYear(y)} />
        ))}
      </View>
      <Card style={{ marginVertical: 8 }}>
        <Text style={s.muted}>Cobrado en {year}</Text>
        <Text testID="report-collected" style={{ fontSize: 22, fontWeight: '800', color: colors.ok, marginTop: 4 }}>{total('collected')}</Text>
        <Text style={[s.muted, { marginTop: 6 }]}>Facturado (meses de {year}): {total('billed')}</Text>
        <Text style={[s.muted, { marginTop: 2 }]}>Pendiente de esos meses: {total('pending')}</Text>
      </Card>
      {rows.length ? (
        rows.map((r) => (
          <Card key={`${r.property.id}-${r.currency}`} style={{ marginBottom: 10 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={[s.h2, { flex: 1 }]} numberOfLines={1}>{r.property.name}</Text>
              <Text style={{ fontWeight: '800', color: colors.ink }}>{formatMoney(r.collected, r.currency)}</Text>
            </View>
            {r.pending > 0 ? <Text style={{ color: colors.danger, marginTop: 2 }}>Pendiente: {formatMoney(r.pending, r.currency)}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
              {r.byMonth.map((v, i) => (
                <Text key={i} style={{ width: '33%', color: v ? colors.ink : colors.muted, fontSize: 12, paddingVertical: 2 }}>
                  {MONTH_NAMES[i].slice(0, 3)}: {v ? formatMoney(v, r.currency) : '—'}
                </Text>
              ))}
            </View>
          </Card>
        ))
      ) : (
        <Text style={s.muted}>No hay cobros en {year}.</Text>
      )}
      <Text style={[s.muted, { fontSize: 12, marginTop: 8 }]}>"Cobrado" cuenta los pagos por su fecha. Consulta con tu contador cómo declararlos.</Text>
    </ScrollView>
  );
}
