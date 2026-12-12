import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { ContractInput } from '../data/repo';
import { addDays, addMonths, isValidISODate, isValidYM, ymLabel, ymOf } from '../domain/dates';
import { CURRENCIES, currencyDecimals, moneyInput, parseAmount, parseAmountOrZero } from '../domain/money';
import { decimalInput, parseDecimal } from '../domain/numbers';
import { ADJUST_METHOD_LABELS, INDEX_SUGGESTIONS } from '../domain/rent';
import { AdjustMethod, Contract } from '../domain/types';
import { DateField } from './DateField';
import { MonthField } from './MonthField';
import { Button, Chip, colors, Field, s } from './ui';
import { useSubmit } from './useSubmit';

const METHODS: AdjustMethod[] = ['monthly', 'ratio', 'percent', 'manual', 'none'];

/** Usual adjustment by country (from the default currency). Only a starting point: the owner picks what the contract says. */
export function defaultAdjust(currency: string): { method: AdjustMethod; index: string; every: number } {
  if (currency === 'ARS') return { method: 'monthly', index: 'IPC', every: 3 };
  if (currency === 'EUR') return { method: 'percent', index: 'IRAV', every: 12 };
  if (currency === 'MXN') return { method: 'percent', index: 'INPC', every: 12 };
  return { method: 'percent', index: 'IPC anual', every: 12 };
}
const EVERY = [1, 3, 4, 6, 12];
const DUE_DAYS = [1, 5, 10];

export function ContractForm({
  initial,
  defaultCurrency,
  today,
  onSave,
}: {
  initial?: Contract;
  defaultCurrency: string;
  today: string;
  onSave: (v: Omit<ContractInput, 'property_id'>) => Promise<void>;
}) {
  const [tenant, setTenant] = useState(initial?.tenant_name ?? '');
  const [phone, setPhone] = useState(initial?.tenant_phone ?? '');
  const [doc, setDoc] = useState(initial?.tenant_doc ?? '');
  const [start, setStart] = useState(initial?.start_date ?? today);
  const [end, setEnd] = useState(initial?.end_date ?? addDays(addMonths(today, 24), -1));
  const [endKey, setEndKey] = useState(0);
  const [endTouched, setEndTouched] = useState(!!initial);
  /** Until the owner sets the end by hand, it follows the start: start + 2 years − 1 day. */
  const changeStart = (v: string) => {
    setStart(v);
    if (!endTouched && isValidISODate(v)) {
      setEnd(addDays(addMonths(v, 24), -1));
      setEndKey((k) => k + 1);
    }
  };
  const [dueDay, setDueDay] = useState(String(initial?.due_day ?? 10));
  const [currency, setCurrency] = useState(initial?.currency ?? defaultCurrency);
  const [rent, setRent] = useState(initial ? moneyInput(initial.initial_rent, initial.currency) : '');
  const def = defaultAdjust(defaultCurrency);
  const [method, setMethod] = useState<AdjustMethod>(initial?.adjust_method ?? def.method);
  const [indexCode, setIndexCode] = useState(initial?.index_code ?? def.index);
  const [every, setEvery] = useState(String(initial?.adjust_every ?? def.every));
  const [fixedPct, setFixedPct] = useState(decimalInput(initial?.fixed_pct));
  const [lag, setLag] = useState(initial?.index_lag ?? 2);
  const [firstYm, setFirstYm] = useState(initial?.first_ym ?? '');
  const [deposit, setDeposit] = useState(initial ? moneyInput(initial.deposit, initial.currency) : '');
  const [late, setLate] = useState(decimalInput(initial?.late_daily_pct));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, run } = useSubmit();

  const startOk = isValidISODate(start);
  const startYm = startOk ? ymOf(start) : '';
  const curYm = ymOf(today);
  const startedBefore = startOk && startYm < curYm;
  const effectiveFirst = firstYm || (startedBefore ? curYm : startYm);

  const pickMethod = (m: AdjustMethod) => {
    setMethod(m);
    const sug = INDEX_SUGGESTIONS[m];
    if (sug.length && !sug.includes(indexCode)) setIndexCode(sug[0]);
    if (m === 'manual') setIndexCode('');
  };

  /** Keeps what the boxes say when the currency changes decimals (15.00 USD → 15 CLP). */
  const changeCurrency = (next: string) => {
    const conv = (box: string) => {
      const v = parseAmountOrZero(box, currency);
      if (v === null) return box;
      return moneyInput(Math.round((v / 10 ** currencyDecimals(currency)) * 10 ** currencyDecimals(next)), next);
    };
    setRent(conv(rent));
    setDeposit(conv(deposit));
    setCurrency(next);
  };

  const save = () =>
    run(async () => {
      const e: Record<string, string> = {};
      const r = parseAmount(rent, currency);
      const dep = parseAmountOrZero(deposit, currency);
      const day = Number(dueDay);
      const ev = Number(every);
      const fp = fixedPct.trim() ? parseDecimal(fixedPct) : null;
      const lt = late.trim() ? parseDecimal(late) : null;
      if (!tenant.trim()) e.tenant = 'Escribe el nombre del inquilino';
      if (!startOk) e.start = 'Revisa la fecha de inicio';
      if (!isValidISODate(end)) e.end = 'Revisa la fecha de fin';
      else if (startOk && end < start) e.end = 'Termina antes de empezar';
      if (!Number.isInteger(day) || day < 1 || day > 28) e.due = 'Un día entre 1 y 28';
      if (r === null) e.rent = 'Escribe el monto del alquiler';
      if (dep === null) e.deposit = 'Monto no válido';
      if (method !== 'none' && (!Number.isInteger(ev) || ev < 1 || ev > 24)) e.every = 'Entre 1 y 24 meses';
      if (fixedPct.trim() && (fp === null || fp <= -100 || fp > 1000)) e.fixed = 'Porcentaje no válido';
      if (late.trim() && (lt === null || lt < 0 || lt > 10)) e.late = 'Entre 0 y 10 % por día';
      if (startOk && !isValidYM(effectiveFirst)) e.first = 'Revisa el mes';
      else if (startOk && effectiveFirst < startYm) e.first = 'No puede ser antes del inicio';
      setErrors(e);
      if (Object.keys(e).length) return;
      try {
        await onSave({
          tenant_name: tenant,
          tenant_phone: phone,
          tenant_doc: doc,
          start_date: start,
          end_date: end,
          due_day: day,
          currency,
          initial_rent: r!,
          adjust_method: method,
          index_code: method === 'none' ? null : indexCode,
          adjust_every: method === 'none' ? 12 : ev,
          fixed_pct: method === 'percent' ? fp : null,
          index_lag: lag,
          first_ym: effectiveFirst,
          deposit: dep!,
          late_daily_pct: lt,
          notes,
        });
      } catch (err) {
        setErrors({ form: err instanceof Error ? err.message : 'No se pudo guardar' });
      }
    });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={[s.h2, { marginBottom: 10 }]}>Inquilino</Text>
        <Field testID="tenant-name" label="Nombre y apellido" value={tenant} onChangeText={setTenant} maxLength={80} error={errors.tenant} />
        <Field testID="tenant-phone" label="WhatsApp (opcional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={30} placeholder="Ej.: 11 5555-1234" />
        <Field label="DNI / CUIT (opcional, sale en el recibo)" value={doc} onChangeText={setDoc} maxLength={30} />

        <Text style={[s.h2, { marginTop: 10, marginBottom: 10 }]}>Contrato</Text>
        <DateField testID="start-date" label="Inicio del contrato" value={start} onChange={changeStart} base={today} past quick={[]} error={errors.start} />
        <DateField
          key={`end-${endKey}`}
          testID="end-date"
          label="Fin del contrato"
          value={end}
          onChange={(v) => {
            setEnd(v);
            setEndTouched(true);
          }}
          base={today}
          quick={[]}
          error={errors.end}
        />
        {startOk ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -6, marginBottom: 8 }}>
            {[12, 24, 36].map((m) => {
              const v = addDays(addMonths(start, m), -1);
              return <Chip key={m} testID={`end-${m}`} label={`${m / 12} ${m === 12 ? 'año' : 'años'}`} active={end === v} onPress={() => { setEnd(v); setEndTouched(true); setEndKey((k) => k + 1); }} />;
            })}
          </View>
        ) : null}
        <Text style={s.label}>Vence el día de cada mes</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {DUE_DAYS.map((d) => (
            <Chip key={d} label={`Día ${d}`} active={dueDay === String(d)} onPress={() => setDueDay(String(d))} />
          ))}
          <View style={{ width: 90 }}>
            <Field testID="due-day" label="Otro" value={dueDay} onChangeText={setDueDay} keyboardType="number-pad" maxLength={2} error={errors.due} />
          </View>
        </View>

        <Text style={s.label}>Moneda</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
          {CURRENCIES.map((c) => (
            <Chip key={c.code} label={c.code} active={currency === c.code} onPress={() => changeCurrency(c.code)} />
          ))}
        </View>
        <Field
          testID="rent"
          label={startedBefore && !initial && isValidYM(effectiveFirst) ? `Alquiler de ${ymLabel(effectiveFirst)}` : initial && initial.first_ym > ymOf(initial.start_date) ? `Alquiler de ${ymLabel(initial.first_ym)}` : 'Alquiler mensual'}
          value={rent}
          onChangeText={setRent}
          keyboardType="decimal-pad"
          error={errors.rent}
          hint={
            startedBefore && !initial
              ? 'Lo que paga ese mes, con los ajustes ya hechos. La app toma como aplicados los ajustes hasta ese mes y te avisa de los siguientes.'
              : undefined
          }
        />
        {startedBefore || initial ? (
          <MonthField
            key={`first-${startYm}`}
            testID="first-ym"
            label="¿Desde qué mes llevas los cobros en la app?"
            value={effectiveFirst}
            onChange={setFirstYm}
            base={curYm}
            hint="los meses anteriores no se anotan"
          />
        ) : null}
        {errors.first ? <Text style={[s.error, { marginTop: -6, marginBottom: 8 }]}>{errors.first}</Text> : null}

        <Text style={[s.h2, { marginTop: 10, marginBottom: 4 }]}>Ajuste</Text>
        <Text style={[s.muted, { fontSize: 13, marginBottom: 8 }]}>Elige lo que dice tu contrato: índice y cada cuántos meses se actualiza.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
          {METHODS.map((m) => (
            <Chip key={m} testID={`method-${m}`} label={ADJUST_METHOD_LABELS[m]} active={method === m} onPress={() => pickMethod(m)} />
          ))}
        </View>
        {method !== 'none' ? (
          <View>
            {method !== 'manual' ? (
              <View>
                <Text style={s.label}>Índice</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {INDEX_SUGGESTIONS[method].map((c) => (
                    <Chip key={c} testID={`index-${c}`} label={c} active={indexCode === c} onPress={() => setIndexCode(c)} />
                  ))}
                </View>
                <Field testID="index-code" label="Otro índice" value={indexCode} onChangeText={setIndexCode} maxLength={20} />
              </View>
            ) : null}
            <Text style={s.label}>Cada cuántos meses</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {EVERY.map((m) => (
                <Chip key={m} testID={`every-${m}`} label={m === 12 ? 'Anual' : m === 6 ? 'Semestral' : m === 4 ? 'Cuatrimestral' : m === 3 ? 'Trimestral' : 'Mensual'} active={every === String(m)} onPress={() => setEvery(String(m))} />
              ))}
              <View style={{ width: 90 }}>
                <Field testID="every" label="Meses" value={every} onChangeText={setEvery} keyboardType="number-pad" maxLength={2} error={errors.every} />
              </View>
            </View>
            {method === 'percent' ? (
              <Field testID="fixed-pct" label="Porcentaje acordado (opcional)" value={fixedPct} onChangeText={setFixedPct} keyboardType="decimal-pad" maxLength={8} error={errors.fixed} hint="Déjalo vacío si cambia en cada ajuste (por ejemplo IRAV o IPC anual)." />
            ) : null}
            {method === 'monthly' ? (
              <View>
                <Text style={s.label}>¿Hasta qué mes se toma la inflación?</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
                  <Chip testID="lag-1" label="El mes anterior al ajuste" active={lag === 1} onPress={() => setLag(1)} />
                  <Chip testID="lag-2" label="Dos meses antes (último publicado)" active={lag === 2} onPress={() => setLag(2)} />
                </View>
                <Text style={[s.muted, { fontSize: 13, marginBottom: 10 }]}>Fíjate qué dice tu contrato. Si no lo aclara, lo habitual es usar los últimos meses publicados.</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <Text style={[s.h2, { marginTop: 10, marginBottom: 10 }]}>Otros datos (opcionales)</Text>
        <Field testID="deposit" label="Depósito en garantía" value={deposit} onChangeText={setDeposit} keyboardType="decimal-pad" error={errors.deposit} />
        <Field testID="late-pct" label="Interés por atraso (% por día)" value={late} onChangeText={setLate} keyboardType="decimal-pad" maxLength={6} placeholder="Ej.: 0,5" error={errors.late} hint="Si el contrato lo prevé, la app te sugiere el punitorio cuando hay atraso." />
        <Field label="Notas" value={notes} onChangeText={setNotes} multiline maxLength={500} placeholder="Garante, inmobiliaria, cláusulas…" />
        {errors.form ? <Text style={[s.error, { marginBottom: 10 }]}>{errors.form}</Text> : null}
        {startOk && isValidYM(effectiveFirst) && !initial ? (
          <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 10 }}>Los cobros empiezan en {ymLabel(effectiveFirst)}.</Text>
        ) : null}
        <Button testID="save-contract" title="Guardar contrato" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
