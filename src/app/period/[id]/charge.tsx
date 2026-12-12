import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Button, Chip, Empty, Field } from '../../../components/ui';
import { useSubmit } from '../../../components/useSubmit';
import { parseAmount } from '../../../domain/money';
import { useApp } from '../../../state/AppContext';

const CONCEPTS = ['Expensas', 'Luz', 'Gas', 'Agua', 'ABL / Impuesto municipal', 'Internet', 'Reparación'];

export default function ChargeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { periods, contracts, repo, reload } = useApp();
  const period = periods.find((p) => p.id === id);
  const contract = period && contracts.find((c) => c.id === period.contract_id);
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();
  if (!period || !contract) return <Empty title="Mes no encontrado" text="" />;
  const save = () =>
    run(async () => {
      const v = parseAmount(amount, contract.currency);
      if (!desc.trim()) return setError('Escribe el concepto');
      if (v === null) return setError('Escribe un monto válido');
      try {
        await repo.addCharge(period.id, desc, v);
        await reload();
        router.back();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo guardar');
      }
    });
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
          {CONCEPTS.map((c) => (
            <Chip key={c} label={c} active={desc === c} onPress={() => setDesc(c)} />
          ))}
        </View>
        <Field testID="charge-desc" label="Concepto" value={desc} onChangeText={setDesc} maxLength={80} />
        <Field testID="charge-amount" label="Monto" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={error} />
        <Button testID="save-charge" title="Agregar al mes" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
