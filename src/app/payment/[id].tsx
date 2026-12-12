import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, ScrollView, Text } from 'react-native';
import { Button, Card, colors, Empty, s } from '../../components/ui';
import { useOverview } from '../../components/useOverview';
import { hasFeature } from '../../domain/plan';
import { normalizePhone, whatsappUrl } from '../../domain/phone';
import { ReceiptData, receiptHtml, receiptNumber, receiptSnapshot, receiptText } from '../../domain/receipts';
import { periodTotals } from '../../domain/rent';
import { sharePdf } from '../../services/files';
import { useApp } from '../../state/AppContext';

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { payments, charges, settings, isPro, repo, reload } = useApp();
  const { rows } = useOverview();
  const [busy, setBusy] = useState(false);
  const payment = payments.find((p) => p.id === id);
  const r = payment && rows.find((x) => x.period.id === payment.period_id);
  if (!payment || !r) return <Empty title="Cobro no encontrado" text="" />;
  const snap = receiptSnapshot(payment, payments, charges);
  const data: ReceiptData = {
    owner: { name: settings.ownerName, doc: settings.ownerDoc },
    contract: r.contract,
    property: r.property,
    period: r.period,
    charges: snap.charges,
    payment,
    totals: periodTotals(r.period, snap.charges, snap.payments),
  };
  const text = receiptText(data);

  const pdf = async () => {
    if (!hasFeature('pdf_receipt', isPro)) return router.push({ pathname: '/paywall', params: { reason: 'pdf' } });
    setBusy(true);
    try {
      await sharePdf(receiptHtml(data), `Recibo ${receiptNumber(payment.receipt_no)}`);
    } catch (e) {
      Alert.alert('No se pudo crear el PDF', e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  const whatsapp = async () => {
    try {
      await Linking.openURL(whatsappUrl(normalizePhone(r.contract.tenant_phone, settings.countryCode), text));
    } catch {
      Alert.alert('No se pudo abrir', '¿Tienes WhatsApp instalado?');
    }
  };

  const remove = () =>
    Alert.alert('Borrar cobro', `Se borra el cobro y el recibo N° ${receiptNumber(payment.receipt_no)} queda anulado (el número no se vuelve a usar).`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await repo.deletePayment(payment.id);
          await reload();
          router.back();
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {!settings.ownerName ? (
        <Card style={{ marginBottom: 12, backgroundColor: colors.warnBg, borderColor: colors.warnBg }}>
          <Text style={{ color: colors.warn }} onPress={() => router.push('/settings')}>
            Agrega tu nombre en Ajustes para que salga como firmante del recibo. ›
          </Text>
        </Card>
      ) : null}
      <Card style={{ marginBottom: 14 }}>
        <Text testID="receipt-text" style={{ color: colors.ink, lineHeight: 21 }} selectable>{text}</Text>
      </Card>
      <Button testID="receipt-whatsapp" title="Enviar recibo por WhatsApp" kind="whatsapp" onPress={whatsapp} />
      <Button testID="receipt-pdf" title={`Recibo en PDF para imprimir o firmar${isPro ? '' : ' ⭐'}`} kind="secondary" style={{ marginTop: 8 }} loading={busy} onPress={pdf} />
      <Button title="Ver el mes" kind="ghost" style={{ marginTop: 8 }} onPress={() => router.push(`/period/${r.period.id}`)} />
      <Button testID="delete-payment" title="Borrar este cobro" kind="ghost" onPress={remove} />
      <Text style={[s.muted, { fontSize: 12, textAlign: 'center', marginTop: 6 }]}>Es un comprobante entre particulares; no reemplaza una factura si tu actividad la requiere.</Text>
    </ScrollView>
  );
}
