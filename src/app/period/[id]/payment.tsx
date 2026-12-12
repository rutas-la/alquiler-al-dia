import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { DateField } from '../../../components/DateField';
import { Button, Chip, colors, Empty, Field, s } from '../../../components/ui';
import { useOverview } from '../../../components/useOverview';
import { useSubmit } from '../../../components/useSubmit';
import { isValidISODate, ymLabel } from '../../../domain/dates';
import { centsToInput, formatMoney, parseAmount } from '../../../domain/money';
import { PAY_METHOD_LABELS } from '../../../domain/receipts';
import { PayMethod } from '../../../domain/types';
import { useApp } from '../../../state/AppContext';

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, reload, today } = useApp();
  const { rows } = useOverview();
  const r = rows.find((x) => x.period.id === id);
  const [amount, setAmount] = useState(r && r.totals.balance > 0 ? centsToInput(r.totals.balance, r.contract.currency) : '');
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PayMethod>('transfer');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();
  if (!r) return <Empty title="Mes no encontrado" text="" />;
  const m = (v: number) => formatMoney(v, r.contract.currency);

  const save = () =>
    run(async () => {
      const v = parseAmount(amount, r.contract.currency);
      if (v === null) return setError('Escribe un monto válido');
      if (!isValidISODate(date)) return setError('Revisa la fecha del pago');
      try {
        const p = await repo.addPayment(r.period.id, { amount: v, paid_on: date, method, notes });
        await reload();
        router.replace(`/payment/${p.id}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo guardar');
      }
    });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Text style={[s.muted, { marginBottom: 12 }]}>
          {r.property.name} · {ymLabel(r.period.ym)} · total {m(r.totals.due)} · saldo {m(Math.max(0, r.totals.balance))}
        </Text>
        <Field testID="payment-amount" label="Monto que te pagaron" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={error} />
        {r.totals.balance > 0 ? (
          <View style={{ flexDirection: 'row', marginTop: -6, marginBottom: 8 }}>
            <Chip testID="quick-balance" label={`Todo el saldo ${m(r.totals.balance)}`} onPress={() => setAmount(centsToInput(r.totals.balance, r.contract.currency))} />
          </View>
        ) : null}
        <DateField testID="payment-date" label="Fecha del pago" value={date} onChange={setDate} base={today} past quick={[0, 1, 2, 3]} />
        <Text style={s.label}>Forma de pago</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
          {(Object.keys(PAY_METHOD_LABELS) as PayMethod[]).map((k) => (
            <Chip key={k} testID={`method-${k}`} label={PAY_METHOD_LABELS[k]} active={method === k} onPress={() => setMethod(k)} />
          ))}
        </View>
        <Field label="Nota (opcional)" value={notes} onChangeText={setNotes} maxLength={200} placeholder="Ej.: transferencia desde cuenta de la hija" />
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 10 }}>La app no cobra ni mueve dinero: anota el pago y arma el recibo.</Text>
        <Button testID="save-payment" title="Guardar y ver recibo" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
