import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { DateField } from '../components/DateField';
import { MonthField } from '../components/MonthField';
import { INDEX_KINDS } from '../components/tabs/IndexesTab';
import { Button, Chip, Field, s } from '../components/ui';
import { useSubmit } from '../components/useSubmit';
import { addMonthsYM, isValidISODate, isValidYM, ymOf } from '../domain/dates';
import { decimalInput, parseDecimal } from '../domain/numbers';
import { useApp } from '../state/AppContext';

export default function IndexValueScreen() {
  const params = useLocalSearchParams<{ code?: string; key?: string }>();
  const { repo, reload, today, indexValues } = useApp();
  const existing = indexValues.find((v) => v.code === params.code && v.key === params.key);
  const known = INDEX_KINDS.find((k) => k.code === params.code);
  const [code, setCode] = useState(params.code ?? '');
  const [monthly, setMonthly] = useState(existing ? isValidYM(existing.key) : known ? known.kind === 'monthly' : false);
  const [date, setDate] = useState(existing && !isValidYM(existing.key) ? existing.key : today);
  const [ym, setYm] = useState(existing && isValidYM(existing.key) ? existing.key : addMonthsYM(ymOf(today), -1));
  const [value, setValue] = useState(existing ? decimalInput(existing.value) : '');
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();
  const parsed = parseDecimal(value);

  const save = () =>
    run(async () => {
      const key = monthly ? ym : date;
      if (!code.trim()) return setError('Escribe el nombre del índice');
      if (monthly ? !isValidYM(key) : !isValidISODate(key)) return setError('Revisa la fecha');
      if (parsed === null) return setError('Escribe el valor, por ejemplo 2,7 o 27,4512');
      if (!monthly && parsed <= 0) return setError('El valor del índice tiene que ser mayor que cero');
      if (monthly && (parsed <= -50 || parsed >= 100)) return setError('Una variación mensual entre -50 % y 100 %');
      try {
        if (existing && existing.key !== key) await repo.deleteIndexValue(existing.code, existing.key);
        await repo.saveIndexValue(code.trim(), key, parsed);
        await reload();
        router.back();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo guardar');
      }
    });

  const remove = () =>
    Alert.alert('Borrar valor', '¿Borrar este valor del índice?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await repo.deleteIndexValue(existing!.code, existing!.key);
          await reload();
          router.back();
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Field testID="index-code" label="Índice" value={code} onChangeText={setCode} maxLength={20} placeholder="ICL, IPC, CER…" editable={!params.code} />
        {!known ? (
          <View style={{ flexDirection: 'row', marginBottom: 8 }}>
            <Chip label="Valor del índice" active={!monthly} onPress={() => setMonthly(false)} />
            <Chip testID="kind-monthly" label="Variación mensual (%)" active={monthly} onPress={() => setMonthly(true)} />
          </View>
        ) : null}
        {monthly ? (
          <MonthField testID="index-month" label="Mes de la variación" value={ym} onChange={setYm} base={ymOf(today)} />
        ) : (
          <DateField testID="index-date" label="Fecha del valor" value={date} onChange={setDate} base={today} past quick={[0, 1, 2, 7]} />
        )}
        <Field
          testID="index-value"
          label={monthly ? 'Variación del mes (%)' : 'Valor del índice'}
          value={value}
          onChangeText={setValue}
          keyboardType="decimal-pad"
          maxLength={16}
          placeholder={monthly ? 'Ej.: 2,7' : 'Ej.: 27,4512'}
          error={error}
          hint={parsed !== null ? `Se guardará como ${parsed.toLocaleString('es-AR', { maximumFractionDigits: 6 })}${monthly ? ' %' : ''}` : undefined}
        />
        <Text style={[s.muted, { fontSize: 13, marginBottom: 12 }]}>Copia el valor tal cual lo publica la fuente oficial. La app no lo descarga sola.</Text>
        <Button testID="save-index" title="Guardar" onPress={save} loading={busy} />
        {existing ? <Button title="Borrar" kind="ghost" style={{ marginTop: 8 }} onPress={remove} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
