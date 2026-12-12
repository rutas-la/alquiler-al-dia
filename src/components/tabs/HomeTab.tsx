import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { daysBetween, formatDateHuman, isValidISODate, ymLabel } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import { Alert as RentAlert } from '../../domain/overview';
import { useApp } from '../../state/AppContext';
import { moneyByCurrency } from '../format';
import { Button, Card, colors, Empty, s } from '../ui';
import { useOverview } from '../useOverview';

export function HomeTab() {
  const { settings, today, properties, periods } = useApp();
  const { alerts, month } = useOverview();
  const cur = settings.currency;
  const needsBackup = periods.length > 0 && (!isValidISODate(settings.lastBackupAt) || daysBetween(settings.lastBackupAt, today) >= 14);

  if (!properties.length) {
    return (
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Empty
          icon="🏠"
          title="Empieza por tu primer inmueble"
          text="Carga el departamento, casa o local que alquilas y su contrato. La app te avisa cuándo cobrar, cuándo ajustar y te arma el recibo."
        />
        <Button testID="first-property" title="＋ Agregar inmueble" onPress={() => router.push('/property/new')} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {needsBackup ? (
        <Pressable testID="backup-reminder" accessibilityRole="button" onPress={() => router.push('/settings')}>
          <Card style={{ marginBottom: 12, backgroundColor: colors.warnBg, borderColor: colors.warnBg }}>
            <Text style={{ color: colors.warn, fontWeight: '700' }}>
              💾 {settings.lastBackupAt ? `Hace ${daysBetween(settings.lastBackupAt, today)} días que no guardas un respaldo.` : 'Todavía no guardaste un respaldo.'} Tus datos están solo en este teléfono: guárdalo en Drive o mándatelo por WhatsApp. ›
            </Text>
          </Card>
        </Pressable>
      ) : null}
      <Text style={[s.muted, { marginBottom: 6 }]}>{ymLabel(today.slice(0, 7)).replace(/^./, (c) => c.toUpperCase())}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1 }}>
          <Text style={s.muted}>Cobrado</Text>
          <Text testID="month-collected" numberOfLines={2} adjustsFontSizeToFit style={{ fontSize: 20, fontWeight: '800', color: colors.ok, marginTop: 4 }}>
            {moneyByCurrency(month.collected, cur)}
          </Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={s.muted}>Falta cobrar</Text>
          <Text testID="month-pending" numberOfLines={2} adjustsFontSizeToFit style={{ fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 4 }}>
            {moneyByCurrency(month.pending, cur)}
          </Text>
        </Card>
      </View>
      {Object.values(month.debt).some((v) => v > 0) ? (
        <Card style={{ marginTop: 10, backgroundColor: colors.dangerBg, borderColor: colors.dangerBg }}>
          <Text style={{ color: colors.danger, fontWeight: '700' }} testID="total-debt">Deuda atrasada: {moneyByCurrency(month.debt, cur)}</Text>
        </Card>
      ) : null}

      <Text style={[s.h2, { marginTop: 20, marginBottom: 8 }]}>Para atender</Text>
      {alerts.length ? (
        alerts.map((a, i) => <AlertRow key={i} a={a} today={today} />)
      ) : (
        <Card>
          <Text testID="all-good" style={{ color: colors.ok, fontWeight: '700' }}>✓ Todo al día</Text>
          <Text style={[s.muted, { marginTop: 4 }]}>No hay atrasos, vencimientos cercanos ni ajustes pendientes.</Text>
        </Card>
      )}
    </ScrollView>
  );
}

function AlertRow({ a, today }: { a: RentAlert; today: string }) {
  let icon = '';
  let title = '';
  let text = '';
  let tone: string = colors.ink;
  let go = () => {};
  let testID = '';
  if (a.kind === 'late' || a.kind === 'due_soon') {
    const r = a.row;
    const m = formatMoney(r.totals.balance, r.contract.currency);
    icon = a.kind === 'late' ? '⚠️' : '📅';
    tone = a.kind === 'late' ? colors.danger : colors.ink;
    title = `${r.property.name} · ${ymLabel(r.period.ym)}`;
    text =
      a.kind === 'late'
        ? `${r.contract.tenant_name} debe ${m} · ${r.daysLate} ${r.daysLate === 1 ? 'día' : 'días'} de atraso`
        : `${r.contract.tenant_name} · ${m} · ${a.inDays === 0 ? 'vence hoy' : a.inDays === 1 ? 'vence mañana' : `vence el ${formatDateHuman(r.period.due_date)}`}`;
    go = () => router.push(`/period/${r.period.id}`);
    testID = `alert-${a.kind}-${r.period.id}`;
  } else if (a.kind === 'adjust') {
    icon = '📈';
    tone = a.state.kind === 'due' ? colors.warn : colors.ink;
    title = `${a.property.name} · ajuste ${a.contract.index_code ?? ''}`.trim();
    text = a.state.kind === 'due' ? `Toca ajustar desde ${ymLabel(a.state.slot.ym)}. Calcúlalo en un toque.` : `Próximo ajuste en ${ymLabel(a.state.slot.ym)}.`;
    go = () => router.push(`/contract/${a.contract.id}/adjust`);
    testID = `alert-adjust-${a.contract.id}`;
  } else {
    icon = '📄';
    tone = a.inDays < 0 ? colors.danger : colors.warn;
    title = `${a.property.name} · fin de contrato`;
    text = a.inDays < 0 ? `El contrato venció el ${formatDateHuman(a.contract.end_date)}. Renuévalo o termínalo.` : `Vence en ${a.inDays} días (${formatDateHuman(a.contract.end_date)}).`;
    go = () => router.push(`/property/${a.property.id}`);
    testID = `alert-ending-${a.contract.id}`;
  }
  void today;
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={go}>
      <Card style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text style={{ fontSize: 22 }}>{icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.h2, { fontSize: 15, color: tone }]} numberOfLines={1}>{title}</Text>
          <Text style={[s.muted, { marginTop: 2 }]}>{text}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>
      </Card>
    </Pressable>
  );
}
