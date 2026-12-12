import { router } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { ymLabel } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import { PropertyRow } from '../../domain/overview';
import { canAddProperty, FREE_PROPERTY_LIMIT } from '../../domain/plan';
import { useApp } from '../../state/AppContext';
import { Fab } from '../Fab';
import { statusBadge } from '../PeriodCard';
import { Badge, Card, colors, Empty, s } from '../ui';
import { useOverview } from '../useOverview';

export function PropertiesTab() {
  const { isPro, properties } = useApp();
  const { props } = useOverview();
  const add = () => (canAddProperty(properties.length, isPro) ? router.push('/property/new') : router.push({ pathname: '/paywall', params: { reason: 'properties' } }));
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={props}
        keyExtractor={(p) => p.property.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        renderItem={({ item }) => <PropertyCard row={item} />}
        ListFooterComponent={
          !isPro && properties.length >= FREE_PROPERTY_LIMIT ? (
            <Text style={[s.muted, { textAlign: 'center', marginTop: 8, fontSize: 13 }]}>
              El plan gratis incluye {FREE_PROPERTY_LIMIT} inmueble. Con Pro cargas todos los que tengas.
            </Text>
          ) : undefined
        }
        ListEmptyComponent={<Empty icon="🏠" title="Sin inmuebles todavía" text="Agrega el primero con el botón de abajo." />}
      />
      <Fab testID="add-property" title="＋ Inmueble" onPress={add} />
    </View>
  );
}

function PropertyCard({ row }: { row: PropertyRow }) {
  const { property, contract, current } = row;
  return (
    <Pressable testID={`property-${property.id}`} accessibilityRole="button" onPress={() => router.push(`/property/${property.id}`)}>
      <Card style={{ marginBottom: 10 }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={[s.h2, { flex: 1 }]} numberOfLines={1}>{property.name}</Text>
          {contract && current ? <Text style={{ fontWeight: '800', color: colors.ink }}>{formatMoney(current.period.rent, contract.currency)}</Text> : null}
        </View>
        <Text style={[s.muted, { marginTop: 2 }]} numberOfLines={1}>
          {contract ? `👤 ${contract.tenant_name}` : 'Sin contrato activo'}
          {property.address ? ` · ${property.address}` : ''}
        </Text>
        <View style={[s.row, { marginTop: 8, gap: 8, flexWrap: 'wrap' }]}>
          {!contract ? <Badge text="Disponible" tone="muted" /> : row.lateMonths ? <Badge text={`Debe ${formatMoney(row.debt, contract.currency)}`} tone="danger" /> : current ? statusBadge(current) : null}
          {Object.entries(row.pastDebt).map(([cur, v]) => <Badge key={cur} text={`Ex inquilino debe ${formatMoney(v, cur)}`} tone="danger" />)}
          {row.adjust.kind === 'due' ? <Badge text={`Ajuste ${ymLabel(row.adjust.slot.ym)}`} tone="warn" /> : null}
          {row.adjust.kind === 'soon' ? <Badge text={`Ajuste en ${ymLabel(row.adjust.slot.ym)}`} tone="muted" /> : null}
        </View>
      </Card>
    </Pressable>
  );
}
