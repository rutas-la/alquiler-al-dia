import { getLocales } from 'expo-localization';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Chip, Field, s } from '../components/ui';
import { CURRENCIES } from '../domain/money';
import { useApp } from '../state/AppContext';

/** Calling code by country (ISO region), so an owner in Ecuador (USD) gets 593 and not 1. */
export const CALLING_CODE: Record<string, string> = {
  AR: '54', BO: '591', CL: '56', CO: '57', CR: '506', CU: '53', DO: '1', EC: '593', ES: '34', GT: '502', HN: '504', MX: '52', NI: '505',
  PA: '507', PE: '51', PR: '1', PY: '595', SV: '503', US: '1', UY: '598', VE: '58',
};

/** Only currencies used by a single country imply its calling code. USD and EUR do not. */
const COUNTRY_BY_CURRENCY: Record<string, string> = {
  COP: '57', MXN: '52', ARS: '54', CLP: '56', PEN: '51', GTQ: '502', DOP: '1', BOB: '591', PYG: '595', UYU: '598', VES: '58', HNL: '504',
  NIO: '505', CRC: '506',
};

export default function Onboarding() {
  const { saveSettings } = useApp();
  const locale = getLocales()[0];
  const guess = locale?.currencyCode ?? 'ARS';
  const region = locale?.regionCode ?? '';
  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [currency, setCurrency] = useState(CURRENCIES.some((c) => c.code === guess) ? guess : 'USD');
  const [cc, setCc] = useState(CALLING_CODE[region] ?? COUNTRY_BY_CURRENCY[guess] ?? '');
  const [busy, setBusy] = useState(false);

  const done = async () => {
    setBusy(true);
    try {
      await saveSettings({ ownerName: name, ownerDoc: doc, currency, countryCode: cc, onboarded: true });
      router.replace('/');
    } catch {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Text style={s.h1}>Tus alquileres, al día 🏠</Text>
        <Text style={[s.muted, { marginTop: 8, marginBottom: 20 }]}>
          Cobros, atrasos, ajustes por ICL o IPC y recibos, para dueños que alquilan uno o varios inmuebles. Todo queda en tu teléfono y funciona sin internet.
        </Text>
        <Field testID="owner-name" label="Tu nombre (firma de los recibos)" value={name} onChangeText={setName} placeholder="Ej.: Laura Fernández" maxLength={80} />
        <Field testID="owner-doc" label="DNI / CUIT (opcional)" value={doc} onChangeText={setDoc} maxLength={30} />
        <Text style={s.label}>Moneda de tus alquileres</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
          {CURRENCIES.map((c) => (
            <Chip
              key={c.code}
              label={c.code}
              active={currency === c.code}
              onPress={() => {
                setCurrency(c.code);
                if (COUNTRY_BY_CURRENCY[c.code]) setCc(COUNTRY_BY_CURRENCY[c.code]);
              }}
            />
          ))}
        </View>
        <Text style={[s.muted, { fontSize: 13, marginBottom: 12 }]}>Si un contrato es en dólares, lo eliges al cargarlo.</Text>
        <Field
          testID="country-code"
          label="Código de país para WhatsApp"
          value={cc}
          onChangeText={setCc}
          keyboardType="number-pad"
          maxLength={4}
          hint="Se agrega a los teléfonos que escribas sin +. Ej.: 54 Argentina, 52 México, 34 España."
        />
        <Button testID="start" title="Empezar" onPress={done} loading={busy} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
