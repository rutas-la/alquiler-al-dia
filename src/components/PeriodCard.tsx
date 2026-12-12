import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatDateHuman, ymLabel } from '../domain/dates';
import { formatMoney } from '../domain/money';
import { PeriodRow } from '../domain/overview';
import { PERIOD_STATUS_LABELS } from '../domain/rent';
import { Badge, Card, colors, s } from './ui';

export function statusBadge(r: PeriodRow) {
  const tone = r.status === 'paid' ? 'ok' : r.status === 'late' ? 'danger' : r.status === 'partial' ? 'warn' : 'muted';
  const text = r.status === 'late' ? `Atrasado ${r.daysLate} ${r.daysLate === 1 ? 'día' : 'días'}` : PERIOD_STATUS_LABELS[r.status];
  return <Badge text={text} tone={tone} />;
}

export function PeriodCard({ r, showProperty = true }: { r: PeriodRow; showProperty?: boolean }) {
  const m = (c: number) => formatMoney(c, r.contract.currency);
  return (
    <Pressable testID={`period-${r.period.id}`} accessibilityRole="button" onPress={() => router.push(`/period/${r.period.id}`)}>
      <Card style={{ marginBottom: 8 }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={[s.h2, { flex: 1, fontSize: 16 }]} numberOfLines={1}>
            {showProperty ? r.property.name : ymLabel(r.period.ym).replace(/^./, (c) => c.toUpperCase())}
          </Text>
          <Text style={{ fontWeight: '800', color: colors.ink }}>{m(r.totals.due)}</Text>
        </View>
        <Text style={[s.muted, { marginTop: 2 }]} numberOfLines={1}>
          {showProperty ? `${r.contract.tenant_name} · ` : ''}vence {formatDateHuman(r.period.due_date)}
        </Text>
        <View style={[s.row, { marginTop: 8, gap: 8 }]}>
          {statusBadge(r)}
          {r.status !== 'paid' && r.totals.paid > 0 ? <Text style={s.muted}>Saldo {m(r.totals.balance)}</Text> : null}
        </View>
      </Card>
    </Pressable>
  );
}
