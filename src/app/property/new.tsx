import { router } from 'expo-router';
import React from 'react';
import { PropertyForm } from '../../components/PropertyForm';
import { canAddProperty } from '../../domain/plan';
import { useApp } from '../../state/AppContext';

export default function NewProperty() {
  const { repo, reload, isPro } = useApp();
  return (
    <PropertyForm
      onSave={async (v) => {
        // checked again at save time: a fast double entry cannot skip the free limit
        if (!canAddProperty(await repo.countProperties(), isPro)) {
          router.replace({ pathname: '/paywall', params: { reason: 'properties' } });
          return;
        }
        const p = await repo.createProperty(v);
        await reload();
        router.replace({ pathname: '/contract/new', params: { property: p.id, first: '1' } });
      }}
    />
  );
}
