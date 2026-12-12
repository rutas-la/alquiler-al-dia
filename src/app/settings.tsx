import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { Button, Card, Chip, colors, Field, s } from '../components/ui';
import { BackupError, exportBackup, MAX_BACKUP_BYTES, parseBackup, restoreBackup } from '../data/backup';
import { CURRENCIES } from '../domain/money';
import { FREE_PROPERTY_LIMIT } from '../domain/plan';
import { restore } from '../services/billing';
import { pickTextFile, shareText } from '../services/files';
import { useApp } from '../state/AppContext';

export const PRIVACY_URL = 'https://rutas-la.github.io/politicas/alquiler-al-dia/privacidad.html';

export default function SettingsScreen() {
  const { settings, saveSettings, isPro, setPro, today, db, reload } = useApp();
  const [name, setName] = useState(settings.ownerName);
  const [doc, setDoc] = useState(settings.ownerDoc);
  const [cc, setCc] = useState(settings.countryCode);
  const [currency, setCurrency] = useState(settings.currency);
  const [next, setNext] = useState(String(settings.nextReceipt));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);

  const save = async () => {
    const n = Number(next);
    if (!Number.isSafeInteger(n) || n < 1 || n > 99999999) return setError('Un número entre 1 y 99.999.999');
    setError(null);
    try {
      await saveSettings({ ownerName: name, ownerDoc: doc, countryCode: cc, currency, nextReceipt: n });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar');
    }
  };

  const doBackup = async () => {
    setBackupBusy('export');
    try {
      const backup = await exportBackup(db, settings);
      await shareText(`respaldo-alquiler-al-dia-${today}.json`, JSON.stringify(backup), 'application/json');
      // Android does not say whether the file was really saved or sent: ask before clearing the reminder
      Alert.alert('¿Guardaste el respaldo?', 'Confírmalo solo si el archivo quedó en Drive, en tu correo o en un chat tuyo.', [
        { text: 'No', style: 'cancel' },
        { text: 'Sí, quedó guardado', onPress: () => saveSettings({ lastBackupAt: today }) },
      ]);
    } catch (e) {
      Alert.alert('No se pudo crear el respaldo', e instanceof Error ? e.message : '');
    } finally {
      setBackupBusy(null);
    }
  };

  const doImport = async () => {
    setBackupBusy('import');
    try {
      const text = await pickTextFile(MAX_BACKUP_BYTES);
      if (text === null) return;
      const backup = parseBackup(text);
      const when = backup.exported_at && !Number.isNaN(Date.parse(backup.exported_at)) ? ` (guardado el ${new Date(backup.exported_at).toLocaleDateString('es')})` : '';
      Alert.alert(
        'Restaurar respaldo',
        `El respaldo tiene ${backup.properties.length} inmuebles, ${backup.contracts.length} contratos y ${backup.payments.length} cobros${when}. Se reemplazará TODO lo que hay ahora en este teléfono. ¿Continuar?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Reemplazar',
            style: 'destructive',
            onPress: async () => {
              try {
                await restoreBackup(db, backup);
                await reload();
                router.replace('/');
                Alert.alert('Listo', 'Tus datos se restauraron.');
              } catch (e) {
                Alert.alert('No se pudo restaurar', e instanceof Error ? e.message : '');
              }
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert(e instanceof BackupError ? 'Archivo no válido' : 'No se pudo leer el archivo', e instanceof Error ? e.message : '');
    } finally {
      setBackupBusy(null);
    }
  };

  const doRestorePurchases = async () => {
    try {
      const ok = await restore();
      setPro(ok);
      Alert.alert(ok ? '¡Listo!' : 'Sin compras', ok ? 'Tu suscripción Pro está activa.' : 'No encontramos una suscripción activa en esta cuenta de Google.');
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : '');
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Card style={{ marginBottom: 16, backgroundColor: isPro ? colors.okBg : colors.soft }}>
        <Text style={s.h2}>{isPro ? '⭐ Alquiler al Día Pro activo' : 'Plan gratis'}</Text>
        <Text style={[s.muted, { marginTop: 4 }]}>
          {isPro ? 'Gracias por apoyar la app.' : `${FREE_PROPERTY_LIMIT} inmueble con todo incluido. Pro: inmuebles ilimitados, recibos en PDF, resumen anual y Excel.`}
        </Text>
        {!isPro ? <Button testID="go-pro" title="Ver Pro" style={{ marginTop: 10 }} onPress={() => router.push('/paywall')} /> : null}
      </Card>

      <Text style={[s.h2, { marginBottom: 10 }]}>Tus datos para los recibos</Text>
      <Field testID="settings-name" label="Nombre del propietario" value={name} onChangeText={setName} maxLength={80} />
      <Field testID="settings-doc" label="DNI / CUIT (opcional)" value={doc} onChangeText={setDoc} maxLength={30} />
      <Field testID="settings-next" label="Próximo número de recibo" value={next} onChangeText={setNext} keyboardType="number-pad" maxLength={8} error={error} hint="Si ya venías numerando a mano, sigue desde tu último número." />
      <Field label="Código de país para WhatsApp" value={cc} onChangeText={setCc} keyboardType="number-pad" maxLength={4} />
      <Text style={s.label}>Moneda para contratos nuevos</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
        {CURRENCIES.map((c) => (
          <Chip key={c.code} label={c.code} active={currency === c.code} onPress={() => setCurrency(c.code)} />
        ))}
      </View>
      <Button testID="save-settings" title={saved ? 'Guardado ✓' : 'Guardar'} onPress={save} />

      <Text style={[s.h2, { marginTop: 28, marginBottom: 10 }]}>Respaldo</Text>
      <Text style={[s.muted, { marginBottom: 10 }]}>
        Tus inmuebles, contratos y cobros viven en este teléfono (y en la copia de seguridad de Android de tu cuenta de Google, si la tienes activada). Guarda un respaldo de vez en cuando (por ejemplo en Google Drive o enviándotelo por WhatsApp) para no perderlos si cambias o pierdes el teléfono.
      </Text>
      <Button testID="backup-export" title="Guardar respaldo" kind="secondary" loading={backupBusy === 'export'} onPress={doBackup} />
      <Button testID="backup-import" title="Restaurar desde un respaldo" kind="secondary" style={{ marginTop: 10 }} loading={backupBusy === 'import'} onPress={doImport} />
      <Button title="Restaurar compras" kind="ghost" style={{ marginTop: 10 }} onPress={doRestorePurchases} />

      <Text style={[s.h2, { marginTop: 28, marginBottom: 10 }]}>Acerca de</Text>
      <Text style={[s.muted, { marginBottom: 8, fontSize: 13 }]}>
        La app ayuda a calcular y anotar; no es asesoramiento legal ni contable. Los ajustes salen de los valores que cargas: revísalos con lo que dice tu contrato.
      </Text>
      <Button title="Política de privacidad" kind="ghost" onPress={() => Linking.openURL(PRIVACY_URL)} />
      <Text style={[s.muted, { textAlign: 'center', marginTop: 12, fontSize: 12 }]}>
        Versión {Constants.expoConfig?.version ?? '1.0.0'} · Tus datos se guardan en tu teléfono.
      </Text>
    </ScrollView>
  );
}
