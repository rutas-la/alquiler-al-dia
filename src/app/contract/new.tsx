import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';
import { ContractForm } from '../../components/ContractForm';
import { Empty, s } from '../../components/ui';
import { useApp } from '../../state/AppContext';

export default function NewContract() {
  const { property, first } = useLocalSearchParams<{ property: string; first?: string }>();
  const { repo, reload, properties, settings, today } = useApp();
  const p = properties.find((x) => x.id === property);
  if (!p) return <Empty title="Inmueble no encontrado" text="" />;
  return (
    <>
      <Text style={[s.muted, { paddingHorizontal: 20, paddingTop: 12 }]}>
        {first ? `✓ ${p.name} guardado. Ahora carga el contrato vigente (o vuelve atrás si está libre).` : p.name}
      </Text>
      <ContractForm
        defaultCurrency={settings.currency}
        today={today}
        onSave={async (v) => {
          await repo.createContract({ ...v, property_id: p.id });
          await reload();
          router.replace(`/property/${p.id}`);
        }}
      />
    </>
  );
}
