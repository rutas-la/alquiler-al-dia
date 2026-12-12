import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { PropertyForm } from '../../../components/PropertyForm';
import { Empty } from '../../../components/ui';
import { useApp } from '../../../state/AppContext';

export default function EditProperty() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, reload, properties } = useApp();
  const p = properties.find((x) => x.id === id);
  if (!p) return <Empty title="Inmueble no encontrado" text="" />;
  return (
    <PropertyForm
      initial={p}
      onSave={async (v) => {
        await repo.updateProperty(p.id, v);
        await reload();
        router.back();
      }}
    />
  );
}
