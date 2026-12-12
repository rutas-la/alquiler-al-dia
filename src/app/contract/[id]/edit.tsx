import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ContractForm } from '../../../components/ContractForm';
import { Empty } from '../../../components/ui';
import { useApp } from '../../../state/AppContext';

export default function EditContract() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, reload, contracts, settings, today } = useApp();
  const c = contracts.find((x) => x.id === id);
  if (!c) return <Empty title="Contrato no encontrado" text="" />;
  return (
    <ContractForm
      initial={c}
      defaultCurrency={settings.currency}
      today={today}
      onSave={async (v) => {
        await repo.updateContract(c.id, v);
        await reload();
        router.back();
      }}
    />
  );
}
