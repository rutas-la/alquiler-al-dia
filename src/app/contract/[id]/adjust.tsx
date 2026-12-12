import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Card, Chip, colors, Empty, Field, s } from '../../../components/ui';
import { useSubmit } from '../../../components/useSubmit';
import { addMonthsYM, formatDateHuman, formatDateShort, ymLabel, ymShort } from '../../../domain/dates';
import { currencyDecimals, formatMoney, parseAmount } from '../../../domain/money';
import { decimalInput, parseDecimal } from '../../../domain/numbers';
import { applyFactor, compoundFactor, monthlyWindow, nextAdjustment, pctLabel, ratioFactor, rentAt, suspiciousFactor } from '../../../domain/rent';
import { useApp } from '../../../state/AppContext';

const ROUND = [0, 100, 1000];

/** "1.234" could be one thousand or 1,234: say how it is read. */
function readAs(text: string): string | undefined {
  const v = parseDecimal(text);
  if (v === null || !/^\d{1,3}[.,]\d{3}$/.test(text.trim())) return undefined;
  return `Se lee como ${v.toLocaleString('es-AR', { maximumFractionDigits: 6 })}. Si es un número de miles, escríbelo sin punto.`;
}

export default function AdjustScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { contracts, changes, indexValues, periods, repo, reload } = useApp();
  const c = contracts.find((x) => x.id === id);
  const slot = c ? nextAdjustment(c, changes) : null;
  const code = c?.index_code ?? '';
  const saved = (key: string) => indexValues.find((v) => v.code === code && v.key === key)?.value;
  const months = useMemo(() => (c && slot ? monthlyWindow(slot.ym, c.adjust_every, c.index_lag) : []), [c, slot]);
  const [base, setBase] = useState(decimalInput(slot ? saved(slot.baseDate) : null));
  const [current, setCurrent] = useState(decimalInput(slot ? saved(slot.date) : null));
  const [monthly, setMonthly] = useState<Record<string, string>>(() => Object.fromEntries(months.map((ym) => [ym, decimalInput(saved(ym))])));
  const [pct, setPct] = useState(decimalInput(c?.fixed_pct));
  const [manual, setManual] = useState('');
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();

  if (!c) return <Empty title="Contrato no encontrado" text="" />;
  if (!slot)
    return <Empty icon="📈" title="No hay ajustes pendientes" text={c.adjust_method === 'none' ? 'Este contrato no tiene ajustes.' : 'Ya se aplicaron todos los ajustes previstos hasta el fin del contrato.'} />;

  const m = (v: number) => formatMoney(v, c.currency);
  const prev = rentAt(c, changes.filter((x) => x.contract_id === c.id), addMonthsYM(slot.ym, -1));
  const step = round * 10 ** currencyDecimals(c.currency);

  // ---- the factor, from what the owner typed ----
  let factor: number | null = null;
  let detail = '';
  let missing = '';
  if (c.adjust_method === 'ratio') {
    const b = parseDecimal(base);
    const v = parseDecimal(current);
    if (b && v && b > 0 && v > 0) {
      factor = ratioFactor(b, v);
      detail = `${code || 'Índice'} ${decimalInput(b)} → ${decimalInput(v)}`;
    } else missing = 'Completa los dos valores del índice';
  } else if (c.adjust_method === 'monthly') {
    const vals = months.map((ym) => parseDecimal(monthly[ym] ?? ''));
    if (vals.every((v) => v !== null && v > -50 && v < 100)) {
      factor = compoundFactor(vals as number[]);
      detail = `${code || 'IPC'} ${ymShort(months[0])}–${ymShort(months[months.length - 1])}`;
    } else missing = 'Completa la variación de cada mes';
  } else if (c.adjust_method === 'percent') {
    const p = parseDecimal(pct);
    if (p !== null && p > -100 && p <= 1000) {
      factor = 1 + p / 100;
      detail = `${code ? `${code} ` : ''}${decimalInput(p)} %`;
    } else missing = 'Escribe el porcentaje';
  }
  const manualCents = c.adjust_method === 'manual' ? parseAmount(manual, c.currency) : null;
  const newRent = c.adjust_method === 'manual' ? manualCents : factor !== null ? applyFactor(prev, factor, step) : null;
  if (c.adjust_method === 'manual' && newRent === null) missing = 'Escribe el nuevo monto';
  const realFactor = newRent !== null && prev > 0 ? newRent / prev : factor;
  const touched = periods.filter((p) => p.contract_id === c.id && p.ym >= slot.ym).length;

  const apply = (skip: boolean) =>
    run(async () => {
      if (!skip && newRent === null) return setError(missing);
      try {
        if (!skip) {
          if (c.adjust_method === 'ratio') {
            await repo.saveIndexValue(code || 'Índice', slot.baseDate, parseDecimal(base)!);
            await repo.saveIndexValue(code || 'Índice', slot.date, parseDecimal(current)!);
          }
          if (c.adjust_method === 'monthly') for (const ym of months) await repo.saveIndexValue(code || 'IPC', ym, parseDecimal(monthly[ym])!);
        }
        const ch = await repo.applyAdjustment(c.id, {
          effective_ym: slot.ym,
          rent: skip ? prev : newRent!,
          factor: skip ? 1 : c.adjust_method === 'manual' ? null : realFactor,
          detail: skip ? 'Sin cambio (ya incluido)' : detail || 'Monto nuevo',
        });
        await reload();
        if (skip) router.back();
        else router.replace({ pathname: `/contract/${c.id}/message`, params: { change: ch.id } });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo aplicar');
      }
    });

  const confirmApply = () => {
    if (realFactor !== null && suspiciousFactor(realFactor))
      return Alert.alert('¿Seguro?', `El alquiler pasaría de ${m(prev)} a ${m(newRent ?? 0)} (${pctLabel(realFactor)}). Revisa los valores.`, [
        { text: 'Revisar', style: 'cancel' },
        { text: 'Aplicar igual', onPress: () => apply(false) },
      ]);
    apply(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ marginBottom: 14 }}>
          <Text style={s.muted}>Ajuste N° {slot.n} · {c.tenant_name}</Text>
          <Text style={[s.h2, { marginTop: 4 }]}>Desde {ymLabel(slot.ym)}</Text>
          <Text style={[s.muted, { marginTop: 4 }]}>Alquiler actual: {m(prev)}</Text>
        </Card>

        {c.adjust_method === 'ratio' ? (
          <View>
            <Text style={[s.muted, { marginBottom: 10 }]}>
              Nuevo alquiler = actual × ({code || 'índice'} al {formatDateShort(slot.date)} ÷ {code || 'índice'} al {formatDateShort(slot.baseDate)}).
            </Text>
            <Field testID="index-base" label={`${code || 'Índice'} al ${formatDateHuman(slot.baseDate)}`} value={base} onChangeText={setBase} keyboardType="decimal-pad" maxLength={16} hint={readAs(base) ?? (saved(slot.baseDate) !== undefined ? 'Guardado en Índices' : undefined)} />
            <Field testID="index-current" label={`${code || 'Índice'} al ${formatDateHuman(slot.date)}`} value={current} onChangeText={setCurrent} keyboardType="decimal-pad" maxLength={16} hint={readAs(current) ?? (saved(slot.date) !== undefined ? 'Guardado en Índices' : undefined)} />
          </View>
        ) : null}
        {c.adjust_method === 'monthly' ? (
          <View>
            <Text style={[s.muted, { marginBottom: 10 }]}>Variación mensual de {code || 'IPC'} de cada mes (en %). Se acumulan: 2 % y 3 % dan 5,06 %.</Text>
            {months.map((ym) => (
              <Field
                key={ym}
                testID={`month-${ym}`}
                label={ymLabel(ym)}
                value={monthly[ym] ?? ''}
                onChangeText={(t) => setMonthly((x) => ({ ...x, [ym]: t }))}
                keyboardType="decimal-pad"
                maxLength={8}
                placeholder="Ej.: 2,3"
                hint={saved(ym) !== undefined ? 'Guardado en Índices' : undefined}
              />
            ))}
          </View>
        ) : null}
        {c.adjust_method === 'percent' ? (
          <Field testID="adjust-pct" label={`Porcentaje de aumento${code ? ` (${code})` : ''}`} value={pct} onChangeText={setPct} keyboardType="decimal-pad" maxLength={8} placeholder="Ej.: 3,5" />
        ) : null}
        {c.adjust_method === 'manual' ? (
          <Field testID="adjust-manual" label="Nuevo alquiler" value={manual} onChangeText={setManual} keyboardType="decimal-pad" />
        ) : null}

        {c.adjust_method !== 'manual' ? (
          <View>
            <Text style={s.label}>Redondear</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
              {ROUND.map((r) => (
                <Chip key={r} testID={`round-${r}`} label={r ? `a ${r.toLocaleString('es-AR')}` : 'Sin redondear'} active={round === r} onPress={() => setRound(r)} />
              ))}
            </View>
          </View>
        ) : null}

        <Text style={[s.muted, { fontSize: 12, marginBottom: 8 }]}>Cálculo con los valores que cargaste. Verifícalo con tu contrato y con la fuente oficial del índice.</Text>
        <Card style={{ marginBottom: 14, backgroundColor: newRent !== null ? colors.soft : colors.card }}>
          {newRent !== null ? (
            <View>
              <Text style={s.muted}>Nuevo alquiler desde {ymLabel(slot.ym)}</Text>
              <Text testID="new-rent" style={{ fontSize: 26, fontWeight: '800', color: colors.primaryDark, marginTop: 4 }}>{m(newRent)}</Text>
              {realFactor !== null ? <Text testID="new-pct" style={[s.muted, { marginTop: 2 }]}>{pctLabel(realFactor)} · +{m(Math.max(0, newRent - prev))} por mes</Text> : null}
              {touched ? <Text style={[s.muted, { marginTop: 6, fontSize: 13 }]}>Se actualiza{touched > 1 ? 'n' : ''} {touched} {touched > 1 ? 'meses ya generados' : 'mes ya generado'} desde {ymLabel(slot.ym)}; si ya pagaron, queda la diferencia como saldo.</Text> : null}
            </View>
          ) : (
            <Text style={s.muted}>{missing}</Text>
          )}
        </Card>
        {error ? <Text style={[s.error, { marginBottom: 10 }]}>{error}</Text> : null}
        <Button testID="apply-adjust" title={`Aplicar desde ${ymLabel(slot.ym)}`} onPress={confirmApply} loading={busy} disabled={newRent === null} />
        <Button testID="skip-adjust" title="Ya estaba incluido en el monto: marcar como hecho" kind="ghost" style={{ marginTop: 8 }} onPress={() => apply(true)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
