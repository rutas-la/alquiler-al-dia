import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Chip, Empty, Field, s } from '../../../components/ui';
import { useOverview } from '../../../components/useOverview';
import { addMonthsYM, ymOf } from '../../../domain/dates';
import { formatMoney } from '../../../domain/money';
import { DEFAULT_TEMPLATES, MessageContext, renderMessage, TEMPLATE_LABELS, TemplateKey } from '../../../domain/messages';
import { normalizePhone, smsUrl, whatsappUrl } from '../../../domain/phone';
import { useApp } from '../../../state/AppContext';

export default function MessageScreen() {
  const params = useLocalSearchParams<{ id: string; period?: string; payment?: string; change?: string; tpl?: string }>();
  const { contracts, properties, changes, charges, payments, settings } = useApp();
  const { rows } = useOverview();
  const contract = contracts.find((c) => c.id === params.id);
  const property = contract && properties.find((p) => p.id === contract.property_id);
  const payment = payments.find((p) => p.id === params.payment);
  const { today } = useApp();
  // the adjustment notice: the one asked for, or a recent real change (not a "ya incluido" mark, not one from a year ago)
  const change =
    changes.find((c) => c.id === params.change) ??
    changes.find((c) => c.contract_id === params.id && c.rent !== c.prev_rent && c.effective_ym >= addMonthsYM(ymOf(today), -1));
  const mine = rows.filter((r) => r.contract.id === params.id);
  const row =
    mine.find((r) => r.period.id === (payment?.period_id ?? params.period)) ??
    mine.filter((r) => r.status !== 'paid').sort((a, b) => (a.period.ym < b.period.ym ? -1 : 1))[0] ??
    mine[0];

  const available: TemplateKey[] = [
    ...(row ? (['reminder', 'late'] as TemplateKey[]) : []),
    ...(row && row.totals.paid > 0 ? (['receipt'] as TemplateKey[]) : []),
    ...(change ? (['adjustment'] as TemplateKey[]) : []),
    'ending',
  ];
  const initial: TemplateKey =
    params.tpl && available.includes(params.tpl as TemplateKey)
      ? (params.tpl as TemplateKey)
      : params.change && change
        ? 'adjustment'
        : payment
          ? 'receipt'
          : row?.status === 'late'
            ? 'late'
            : row
              ? 'reminder'
              : 'ending';

  const render = (k: TemplateKey) => {
    if (!contract || !property) return '';
    const lastPay = payment ?? (row ? payments.filter((p) => p.period_id === row.period.id)[0] : undefined);
    const extras = row ? charges.filter((c) => c.period_id === row.period.id) : [];
    const ctx: MessageContext = {
      contract,
      property,
      period: row?.period,
      due: row?.totals.due,
      balance: row?.totals.balance,
      extrasDetail: extras.length
        ? `alquiler ${formatMoney(row!.period.rent, contract.currency)} + ${extras.map((x) => `${x.description.toLowerCase()} ${formatMoney(x.amount, contract.currency)}`).join(' + ')}`
        : undefined,
      payment: lastPay ? { amount: lastPay.amount, receipt_no: lastPay.receipt_no } : undefined,
      change,
    };
    return renderMessage(DEFAULT_TEMPLATES[k], ctx);
  };
  const [key, setKey] = useState<TemplateKey>(initial);
  const [text, setText] = useState(() => render(initial));
  if (!contract || !property) return <Empty title="Contrato no encontrado" text="" />;
  const phone = normalizePhone(contract.tenant_phone, settings.countryCode);

  const open = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No se pudo abrir', '¿Tienes WhatsApp instalado?');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Para {contract.tenant_name}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
          {available.map((k) => (
            <Chip
              key={k}
              testID={`tpl-${k}`}
              label={TEMPLATE_LABELS[k]}
              active={k === key}
              onPress={() => {
                setKey(k);
                setText(render(k));
              }}
            />
          ))}
        </View>
        <Field testID="message-text" label="Mensaje (puedes editarlo)" value={text} onChangeText={setText} multiline maxLength={2000} style={{ minHeight: 180 }} />
        {!phone ? (
          <Text style={[s.muted, { marginBottom: 12 }]}>
            {contract.tenant_phone ? 'El teléfono no parece válido; ' : 'El inquilino no tiene teléfono cargado; '}
            WhatsApp te pedirá elegir el contacto.
          </Text>
        ) : null}
        <Button testID="send-whatsapp" title="Abrir WhatsApp" kind="whatsapp" onPress={() => open(whatsappUrl(phone, text))} />
        <Button title="Enviar por SMS" kind="ghost" style={{ marginTop: 6 }} onPress={() => open(smsUrl(phone ? `+${phone}` : null, text))} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
