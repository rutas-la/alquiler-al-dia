import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, SectionList, Text, View } from 'react-native';
import { ymLabel } from '../../domain/dates';
import { paymentsCsv } from '../../domain/exporters';
import { hasFeature } from '../../domain/plan';
import { shareText } from '../../services/files';
import { useApp } from '../../state/AppContext';
import { PeriodCard } from '../PeriodCard';
import { Button, Chip, Empty, s } from '../ui';
import { useOverview } from '../useOverview';

type Filter = 'open' | 'all';
const PAGE = 6;

export function PaymentsTab() {
  const { isPro, properties, contracts, periods, charges, payments, today } = useApp();
  const { rows } = useOverview();
  const [filter, setFilter] = useState<Filter>('open');
  const [months, setMonths] = useState(PAGE);
  const sections = useMemo(() => {
    const shown = filter === 'open' ? rows.filter((r) => r.status !== 'paid') : rows;
    const byYm = new Map<string, typeof rows>();
    for (const r of shown) byYm.set(r.period.ym, [...(byYm.get(r.period.ym) ?? []), r]);
    return [...byYm.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([ym, data]) => ({ ym, title: ymLabel(ym), data }));
  }, [rows, filter]);
  const visible = sections.slice(0, months);

  const exportCsv = async () => {
    if (!hasFeature('csv_export', isPro)) return router.push({ pathname: '/paywall', params: { reason: 'csv' } });
    try {
      await shareText(`cobros-${today}.csv`, paymentsCsv({ properties, contracts, periods, charges, payments }), 'text/csv');
    } catch (e) {
      Alert.alert('No se pudo exportar', e instanceof Error ? e.message : '');
    }
  };

  return (
    <SectionList
      sections={visible}
      keyExtractor={(r) => r.period.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={
        <View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Chip testID="filter-open" label="Por cobrar" active={filter === 'open'} onPress={() => setFilter('open')} />
            <Chip testID="filter-all" label="Todos los meses" active={filter === 'all'} onPress={() => setFilter('all')} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Button testID="open-report" title={`Resumen anual${isPro ? '' : ' ⭐'}`} kind="secondary" compact style={{ flex: 1 }} onPress={() => router.push('/report')} />
            <Button testID="export-csv" title={`Excel (CSV)${isPro ? '' : ' ⭐'}`} kind="secondary" compact style={{ flex: 1 }} onPress={exportCsv} />
          </View>
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text style={[s.h2, { marginTop: 18, marginBottom: 8 }]}>{section.title.replace(/^./, (c) => c.toUpperCase())}</Text>
      )}
      renderItem={({ item }) => <PeriodCard r={item} />}
      ListFooterComponent={sections.length > months ? <Chip testID="more-months" label="Ver meses anteriores" onPress={() => setMonths((m) => m + PAGE)} /> : undefined}
      ListEmptyComponent={
        <Empty
          icon="💵"
          title={filter === 'open' ? 'Nada pendiente de cobro' : 'Todavía no hay meses de alquiler'}
          text={filter === 'open' ? 'Todos los alquileres están pagados.' : 'Cuando cargues un contrato, cada mes aparece acá solo.'}
        />
      }
    />
  );
}
