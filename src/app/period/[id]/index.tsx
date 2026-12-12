import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { statusBadge } from '../../../components/PeriodCard';
import { Button, Card, colors, Empty, Field, s } from '../../../components/ui';
import { useOverview } from '../../../components/useOverview';
import { useSubmit } from '../../../components/useSubmit';
import { formatDateHuman, ymLabel } from '../../../domain/dates';
import { formatMoney, moneyInput, parseAmountOrZero } from '../../../domain/money';
import { lateFee } from '../../../domain/rent';
import { PAY_METHOD_LABELS, receiptNumber } from '../../../domain/receipts';
import { useApp } from '../../../state/AppContext';

export default function PeriodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { charges, payments, repo, reload, today } = useApp();
  const { rows } = useOverview();
  const r = rows.find((x) => x.period.id === id);
  const [editing, setEditing] = useState(false);
  const [rentText, setRentText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();
  if (!r) return <Empty title="Mes no encontrado" text="" />;
  const { period, contract, property, totals } = r;
  const m = (v: number) => formatMoney(v, contract.currency);
  const mineCharges = charges.filter((c) => c.period_id === period.id);
  const minePays = payments.filter((p) => p.period_id === period.id);
  const fee = lateFee(period, totals, contract.late_daily_pct, today);
  const hasFee = mineCharges.some((c) => /^punitorio/i.test(c.description));

  const saveRent = () =>
    run(async () => {
      const v = parseAmountOrZero(rentText, contract.currency);
      if (v === null) return setError('Monto no válido');
      await repo.setPeriodRent(period.id, v);
      await reload();
      setEditing(false);
    });

  const addFee = () =>
    run(async () => {
      await repo.addCharge(period.id, `Punitorio ${r.daysLate} días`, fee);
      await reload();
    });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: ymLabel(period.ym).replace(/^./, (c) => c.toUpperCase()) }} />
      <Card style={{ marginBottom: 12 }}>
        <Pressable onPress={() => router.push(`/property/${property.id}`)}>
          <Text style={s.h2}>{property.name}</Text>
        </Pressable>
        <Text style={[s.muted, { marginTop: 2 }]}>👤 {contract.tenant_name} · vence {formatDateHuman(period.due_date)}</Text>
        <View style={{ marginTop: 8 }}>{statusBadge(r)}</View>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <Row label="Alquiler" value={m(period.rent)} onPress={() => { setRentText(moneyInput(period.rent, contract.currency)); setEditing((e) => !e); }} testID="edit-rent" />
        {editing ? (
          <View style={{ marginTop: 8 }}>
            <Field testID="period-rent" label="Alquiler de este mes" value={rentText} onChangeText={(t) => { console.log("CHANGE", t); setRentText(t); }} keyboardType="decimal-pad" error={error} hint="Solo cambia este mes (por ejemplo, un mes proporcional)." />
            <Button testID="save-rent" title="Guardar monto" compact onPress={saveRent} loading={busy} />
          </View>
        ) : null}
        {mineCharges.map((c) => (
          <Row
            key={c.id}
            label={c.description}
            value={m(c.amount)}
            testID={`charge-${c.id}`}
            onPress={() =>
              Alert.alert('Quitar cargo', `¿Quitar "${c.description}"?`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Quitar', style: 'destructive', onPress: async () => { await repo.deleteCharge(c.id); await reload(); } },
              ])
            }
          />
        ))}
        <Row label="Total del mes" value={m(totals.due)} bold />
        <Row label="Cobrado" value={m(totals.paid)} />
        <Row label={totals.balance >= 0 ? 'Saldo' : 'Pagó de más'} value={m(Math.abs(totals.balance))} bold tone={totals.balance > 0 ? colors.danger : colors.ok} testID="period-balance" />
      </Card>

      {fee > 0 && !hasFee ? (
        <Card style={{ marginBottom: 12, backgroundColor: colors.warnBg, borderColor: colors.warnBg }}>
          <Text style={{ color: colors.warn, fontWeight: '700' }}>
            Punitorio sugerido: {m(fee)} ({r.daysLate} días × {String(contract.late_daily_pct).replace('.', ',')} % diario)
          </Text>
          <Button testID="add-fee" title="Agregar punitorio al mes" kind="secondary" compact style={{ marginTop: 8 }} onPress={addFee} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button testID="add-payment" title="Registrar cobro" style={{ flex: 1 }} onPress={() => router.push(`/period/${period.id}/payment`)} />
        <Button testID="period-whatsapp" title="WhatsApp" kind="whatsapp" style={{ flex: 1 }} onPress={() => router.push({ pathname: `/contract/${contract.id}/message`, params: { period: period.id } })} />
      </View>
      <Button testID="add-charge" title="＋ Agregar cargo (expensas, servicios…)" kind="secondary" style={{ marginTop: 8 }} onPress={() => router.push(`/period/${period.id}/charge`)} />

      <Text style={[s.h2, { marginTop: 20, marginBottom: 8 }]}>Cobros y recibos</Text>
      {minePays.length ? (
        minePays.map((p) => (
          <Pressable key={p.id} testID={`payment-${p.id}`} onPress={() => router.push(`/payment/${p.id}`)}>
            <Card style={{ marginBottom: 8 }}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={{ fontWeight: '700', color: colors.ink }}>{m(p.amount)}</Text>
                <Text style={s.muted}>Recibo N° {receiptNumber(p.receipt_no)} ›</Text>
              </View>
              <Text style={s.muted}>{formatDateHuman(p.paid_on)} · {PAY_METHOD_LABELS[p.method]}{p.notes ? ` · ${p.notes}` : ''}</Text>
            </Card>
          </Pressable>
        ))
      ) : (
        <Text style={s.muted}>Todavía no hay cobros en este mes.</Text>
      )}
    </ScrollView>
  );
}

function Row({ label, value, bold, tone, onPress, testID }: { label: string; value: string; bold?: boolean; tone?: string; onPress?: () => void; testID?: string }) {
  const body = (
    <View style={[s.row, { justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: colors.line }]}>
      <Text style={{ color: colors.ink, fontWeight: bold ? '800' : '500', flex: 1 }}>{label}{onPress ? ' ✎' : ''}</Text>
      <Text style={{ color: tone ?? colors.ink, fontWeight: bold ? '800' : '600' }}>{value}</Text>
    </View>
  );
  return onPress ? <Pressable testID={testID} onPress={onPress}>{body}</Pressable> : <View testID={testID}>{body}</View>;
}
