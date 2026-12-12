import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { Button, Card, colors, s } from '../components/ui';
import { FREE_PROPERTY_LIMIT, PRICING, PRO_FEATURES } from '../domain/plan';
import { billingEnabled, buy, loadOffers, Offer, restore } from '../services/billing';
import { useApp } from '../state/AppContext';

const MANAGE_URL = `https://play.google.com/store/account/subscriptions?package=${Constants.expoConfig?.android?.package ?? 'com.rutasla.alquileraldia'}`;

/** "(ahorra 37%)" computed from the real local prices, or nothing if they are not comparable. */
function savings(offers: Offer[]): string {
  const m = offers.find((o) => o.period === 'monthly')?.amount;
  const y = offers.find((o) => o.period === 'yearly')?.amount;
  if (!m || !y) return '';
  const pct = Math.round((1 - y / (m * 12)) * 100);
  return pct >= 5 ? ` (ahorra ${pct}%)` : '';
}

const REASONS: Record<string, string> = {
  properties: `El plan gratis incluye ${FREE_PROPERTY_LIMIT} inmueble. Para cargar más, pasa a Pro.`,
  pdf: 'El recibo en PDF es parte de Pro. El recibo por WhatsApp es gratis.',
  report: 'El resumen anual es parte de Pro.',
  csv: 'Exportar a Excel es parte de Pro.',
};

export default function Paywall() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { setPro } = useApp();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(billingEnabled);
  const [buying, setBuying] = useState<string | null>(null);

  const [failed, setFailed] = useState(false);
  const load = () => {
    if (!billingEnabled) return;
    setLoading(true);
    setFailed(false);
    loadOffers()
      .then(setOffers)
      .catch(() => {
        setOffers([]);
        setFailed(true);
      })
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const purchase = async (o: Offer) => {
    setBuying(o.id);
    try {
      if (await buy(o)) {
        setPro(true);
        router.back();
      }
    } catch (e) {
      const err = e as { userCancelled?: boolean; code?: string | number };
      if (err?.userCancelled) return;
      // RevenueCat PAYMENT_PENDING_ERROR: the store is still processing (e.g. cash payment)
      if (String(err?.code) === '20' || String(err?.code) === 'PAYMENT_PENDING_ERROR')
        Alert.alert('Pago pendiente', 'Google Play está procesando tu pago. Pro se activará solo cuando se confirme.');
      else Alert.alert('No se completó la compra', 'Inténtalo de nuevo en unos minutos. No se te cobró nada si la compra no terminó.');
    } finally {
      setBuying(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      {reason && REASONS[reason] ? <Text style={{ color: colors.warn, fontWeight: '600', marginBottom: 10 }}>{REASONS[reason]}</Text> : null}
      <Text style={s.h1}>Todos tus alquileres en orden ⭐</Text>
      <Text style={[s.muted, { marginTop: 6, marginBottom: 16 }]}>Un solo ajuste aplicado a tiempo paga el año entero.</Text>
      <Card style={{ marginBottom: 16 }}>
        {Object.values(PRO_FEATURES).map((f) => (
          <View key={f} style={[s.row, { marginVertical: 5 }]}>
            <Text style={{ color: colors.ok, fontWeight: '800', marginRight: 8 }}>✓</Text>
            <Text style={{ color: colors.ink, fontSize: 15 }}>{f}</Text>
          </View>
        ))}
      </Card>
      {loading ? (
        <Text style={s.muted}>Cargando precios…</Text>
      ) : offers.length ? (
        offers.map((o) => (
          <Button
            key={o.id}
            testID={`buy-${o.period}`}
            title={o.period === 'yearly' ? `Anual · ${o.price}${savings(offers)}` : o.period === 'monthly' ? `Mensual · ${o.price}` : `${o.title} · ${o.price}`}
            kind={o.period === 'yearly' ? 'primary' : 'secondary'}
            loading={buying === o.id}
            style={{ marginBottom: 10 }}
            onPress={() => purchase(o)}
          />
        ))
      ) : (
        billingEnabled ? (
          <View>
            <Text testID="no-offers" style={s.muted}>
              {failed ? 'No pudimos cargar los precios. Revisa tu conexión a internet e inténtalo de nuevo.' : 'Los planes no están disponibles en este momento.'}
            </Text>
            <Button testID="retry-offers" title="Reintentar" kind="secondary" style={{ marginTop: 10 }} onPress={load} />
          </View>
        ) : (
          <Text testID="no-offers" style={s.muted}>
            Pro estará disponible pronto. Precio previsto: {PRICING.monthlyUSD} USD/mes o {PRICING.yearlyUSD} USD/año.
          </Text>
        )
      )}
      <Text style={[s.muted, { fontSize: 12, marginTop: 10 }]}>
        {offers.some((o) => o.trialDays)
          ? `Prueba gratis de ${Math.max(...offers.map((o) => o.trialDays ?? 0))} días: no se cobra nada si cancelas antes de que termine; después se cobra el plan elegido. `
          : ''}
        La suscripción se renueva automáticamente cada mes o cada año hasta que la canceles desde Google Play. Los precios se muestran en tu moneda local.
      </Text>
      <Button
        title="Restaurar compras"
        kind="ghost"
        onPress={async () => {
          try {
            const ok = await restore();
            setPro(ok);
            Alert.alert(ok ? '¡Listo!' : 'Sin compras', ok ? 'Tu suscripción Pro está activa.' : 'No encontramos una suscripción activa en esta cuenta de Google.');
          } catch (e) {
            Alert.alert('No se pudo restaurar', e instanceof Error ? e.message : '');
          }
        }}
      />
      <Button title="Gestionar suscripción" kind="ghost" onPress={() => Linking.openURL(MANAGE_URL)} />
    </ScrollView>
  );
}
