import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { PropertyInput } from '../data/repo';
import { Property } from '../domain/types';
import { Button, Field } from './ui';
import { useSubmit } from './useSubmit';

export function PropertyForm({ initial, onSave }: { initial?: Property; onSave: (v: PropertyInput) => Promise<void> }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();
  const save = () =>
    run(async () => {
      if (!name.trim()) return setError('Escribe un nombre para reconocerlo (ej.: Depto Palermo)');
      try {
        await onSave({ name, address, notes });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo guardar');
      }
    });
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Field testID="property-name" label="Nombre" value={name} onChangeText={setName} placeholder="Ej.: Depto Palermo 3B" maxLength={80} error={error} autoFocus={!initial} />
        <Field testID="property-address" label="Dirección (sale en los recibos)" value={address} onChangeText={setAddress} placeholder="Ej.: Av. Santa Fe 1234, 3° B, CABA" maxLength={140} />
        <Field label="Notas (opcional)" value={notes} onChangeText={setNotes} multiline maxLength={500} placeholder="Medidores, llaves, administración…" />
        <Button testID="save-property" title="Guardar" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
