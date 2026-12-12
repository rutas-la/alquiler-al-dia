import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { PeriodCard } from '../../../components/PeriodCard';
import { Badge, Button, Card, colors, Empty, s } from '../../../components/ui';
import { useOverview } from '../../../components/useOverview';
import { formatDateHuman, ymLabel } from '../../../domain/dates';
import { formatMoney } from '../../../domain/money';
import { ADJUST_METHOD_LABELS, adjustState, daysToEnd, nextAdjustment, pctLabel, rentAt } from '../../../domain/rent';
import { Contract } from '../../../domain/types';
import { useApp } from '../../../state/AppContext';

export default function PropertyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { properties, contracts, repo, reload } = useApp();
  const { rows } = useOverview();
  const p = properties.find((x) => x.id === id);
  const mine = useMemo(() => contracts.filter((c) => c.property_id === id), [contracts, id]);
  const active = mine.find((c) => c.status === 'active') ?? null;
  const past = mine.filter((c) => c.status === 'ended');
  if (!p) return <Empty title="Inmueble no encontrado" text="" />;

  const removeProperty = () =>
    Alert.alert('Eliminar inmueble', `Se borran ${p.name}, sus contratos, cobros y recibos de este teléfono. No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await repo.deleteProperty(p.id);
          await reload();
          router.replace('/?tab=properties');
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: p.name }} />
      {p.address ? <Text style={[s.muted, { marginBottom: 10 }]}>📍 {p.address}</Text> : null}
      {active ? (
        <ContractCard c={active} />
      ) : (
        <Card style={{ marginBottom: 12 }}>
          <Text style={s.h2}>Sin contrato activo</Text>
          <Text style={[s.muted, { marginTop: 4, marginBottom: 10 }]}>Carga el contrato para que la app arme los meses a cobrar y te avise de los ajustes.</Text>
          <Button testID="add-contract" title="＋ Cargar contrato" onPress={() => router.push({ pathname: '/contract/new', params: { property: p.id } })} />
        </Card>
      )}

      {active ? (
        <View>
          <Text style={[s.h2, { marginTop: 16, marginBottom: 8 }]}>Meses</Text>
          {rows.filter((r) => r.contract.id === active.id).map((r) => <PeriodCard key={r.period.id} r={r} showProperty={false} />)}
          {!rows.some((r) => r.contract.id === active.id) ? (
            <Text style={s.muted}>El primer mes aparece cuando llegue {ymLabel(active.first_ym > active.start_date.slice(0, 7) ? active.first_ym : active.start_date.slice(0, 7))}.</Text>
          ) : null}
          <AdjustHistory c={active} />
        </View>
      ) : null}

      {past.length ? (
        <View>
          <Text style={[s.h2, { marginTop: 20, marginBottom: 8 }]}>Contratos anteriores</Text>
          {past.map((c) => {
            const debt = rows.filter((r) => r.contract.id === c.id && r.totals.balance > 0).reduce((a, r) => a + r.totals.balance, 0);
            return (
              <Card key={c.id} style={{ marginBottom: 8 }}>
                <Text style={{ fontWeight: '700', color: colors.ink }}>{c.tenant_name}</Text>
                <Text style={s.muted}>
                  {formatDateHuman(c.start_date)} → {formatDateHuman(c.ended_on ?? c.end_date)}
                </Text>
                {debt > 0 ? <Text style={{ color: colors.danger, marginTop: 4 }}>Quedó debiendo {formatMoney(debt, c.currency)}</Text> : null}
                {rows.filter((r) => r.contract.id === c.id && r.totals.balance > 0).map((r) => <PeriodCard key={r.period.id} r={r} showProperty={false} />)}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  {!active ? (
                    <Button
                      title="Reactivar"
                      kind="ghost"
                      compact
                      style={{ flex: 1 }}
                      onPress={async () => {
                        try {
                          await repo.reopenContract(c.id);
                          await reload();
                        } catch (e) {
                          Alert.alert('No se pudo', e instanceof Error ? e.message : '');
                        }
                      }}
                    />
                  ) : null}
                  <Button
                    title="Borrar"
                    kind="ghost"
                    compact
                    style={{ flex: 1 }}
                    onPress={() =>
                      Alert.alert('Borrar contrato', `Se borran el contrato de ${c.tenant_name}, sus meses y cobros. No se puede deshacer.`, [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Borrar', style: 'destructive', onPress: async () => { await repo.deleteContract(c.id); await reload(); } },
                      ])
                    }
                  />
                </View>
              </Card>
            );
          })}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 24 }}>
        <Button testID="edit-property" title="Editar inmueble" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/property/${p.id}/edit`)} />
        <Button testID="delete-property" title="Eliminar" kind="ghost" style={{ flex: 1 }} onPress={removeProperty} />
      </View>
    </ScrollView>
  );
}

function ContractCard({ c }: { c: Contract }) {
  const { changes, today, repo, reload } = useApp();
  const { rows } = useOverview();
  const m = (v: number) => formatMoney(v, c.currency);
  const mine = changes.filter((x) => x.contract_id === c.id);
  const rentNow = rentAt(c, mine, today.slice(0, 7));
  const adj = adjustState(c, changes, today);
  const next = nextAdjustment(c, changes);
  const end = daysToEnd(c, today);
  const open = rows.filter((r) => r.contract.id === c.id && r.status !== 'paid').sort((a, b) => (a.period.ym < b.period.ym ? -1 : 1));

  const finish = () =>
    Alert.alert(
      'Terminar contrato',
      `El inquilino deja el inmueble hoy (${formatDateHuman(today)}). Los meses pendientes quedan anotados como deuda; no se generan meses nuevos. Para otra fecha, edita la fecha de fin del contrato antes.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Terminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await repo.endContract(c.id, today < c.end_date ? today : c.end_date);
              await reload();
            } catch (e) {
              Alert.alert('No se pudo', e instanceof Error ? e.message : '');
            }
          },
        },
      ],
    );

  return (
    <Card style={{ marginBottom: 4 }}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text style={[s.h2, { flex: 1 }]} numberOfLines={1}>👤 {c.tenant_name}</Text>
        <Text testID="rent-now" style={{ fontSize: 18, fontWeight: '800', color: colors.ink }}>{m(rentNow)}</Text>
      </View>
      <Text style={[s.muted, { marginTop: 4 }]}>
        Vence el día {c.due_day} · {formatDateHuman(c.start_date)} → {formatDateHuman(c.end_date)}
      </Text>
      <Text style={[s.muted, { marginTop: 2 }]}>
        {c.adjust_method === 'none'
          ? 'Sin ajustes'
          : `${c.index_code ? `${c.index_code} · ` : ''}${ADJUST_METHOD_LABELS[c.adjust_method]} · cada ${c.adjust_every} ${c.adjust_every === 1 ? 'mes' : 'meses'}`}
        {next ? ` · próximo: ${ymLabel(next.ym)}` : ''}
      </Text>
      {c.deposit ? <Text style={[s.muted, { marginTop: 2 }]}>Depósito: {m(c.deposit)}</Text> : null}
      <View style={[s.row, { gap: 8, marginTop: 8, flexWrap: 'wrap' }]}>
        {adj.kind === 'due' ? <Badge text={`Ajuste pendiente (${ymLabel(adj.slot.ym)})`} tone="warn" /> : null}
        {end <= 60 ? <Badge text={end < 0 ? 'Contrato vencido' : `Vence en ${end} días`} tone={end < 0 ? 'danger' : 'warn'} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Button
          testID="quick-pay"
          title="Registrar cobro"
          style={{ flex: 1 }}
          disabled={!open.length}
          onPress={() => open[0] && router.push(`/period/${open[0].period.id}/payment`)}
        />
        <Button testID="contract-whatsapp" title="WhatsApp" kind="whatsapp" style={{ flex: 1 }} onPress={() => router.push({ pathname: `/contract/${c.id}/message`, params: open[0] ? { period: open[0].period.id } : {} })} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {c.adjust_method !== 'none' ? (
          <Button testID="open-adjust" title="Ajustar" kind="secondary" compact style={{ flex: 1 }} onPress={() => router.push(`/contract/${c.id}/adjust`)} />
        ) : null}
        <Button testID="edit-contract" title="Editar" kind="secondary" compact style={{ flex: 1 }} onPress={() => router.push(`/contract/${c.id}/edit`)} />
        <Button testID="end-contract" title="Terminar" kind="secondary" compact style={{ flex: 1 }} onPress={finish} />
      </View>
    </Card>
  );
}

function AdjustHistory({ c }: { c: Contract }) {
  const { changes, repo, reload } = useApp();
  const mine = changes.filter((x) => x.contract_id === c.id);
  if (!mine.length) return null;
  const m = (v: number) => formatMoney(v, c.currency);
  return (
    <View>
      <Text style={[s.h2, { marginTop: 16, marginBottom: 8 }]}>Ajustes aplicados</Text>
      {mine.map((ch) => (
        <Pressable
          key={ch.id}
          testID={`change-${ch.id}`}
          onLongPress={() =>
            Alert.alert('Borrar ajuste', `¿Borrar el ajuste de ${ymLabel(ch.effective_ym)}? Los meses desde ahí vuelven a ${m(ch.prev_rent)}.`, [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Borrar',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await repo.deleteChange(ch.id);
                    await reload();
                  } catch (e) {
                    Alert.alert('No se pudo borrar', e instanceof Error ? e.message : '');
                  }
                },
              },
            ])
          }
          onPress={() => router.push({ pathname: `/contract/${c.id}/message`, params: { change: ch.id } })}
        >
          <Card style={{ marginBottom: 8 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ fontWeight: '700', color: colors.ink }}>Desde {ymLabel(ch.effective_ym)}</Text>
              <Text style={{ fontWeight: '700', color: colors.ink }}>{m(ch.rent)}</Text>
            </View>
            <Text style={s.muted}>
              Antes {m(ch.prev_rent)}{ch.prev_rent > 0 ? ` · ${pctLabel(ch.rent / ch.prev_rent)}` : ''}{ch.detail ? ` · ${ch.detail}` : ''}
            </Text>
            <Text style={[s.muted, { fontSize: 12, marginTop: 2 }]}>Toca para avisar por WhatsApp{ch === mine[0] ? ' · mantén apretado para borrar' : ''}</Text>
          </Card>
        </Pressable>
      ))}
    </View>
  );
}
