import React, { useState } from 'react';
import { View } from 'react-native';
import { addDays, formatDateHuman, formatDateShort, isValidISODate, parseDateInput } from '../domain/dates';
import { Chip, Field } from './ui';

const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/**
 * Date box that accepts "23/12", "23/12/2026" or "2026-12-23", plus one-tap chips.
 * `value` is always an ISO date when valid; while the text is not a date it is passed through as typed.
 */
export function DateField({
  label,
  value,
  onChange,
  base,
  quick = [0, 1, 2, 3, 7, 14],
  error,
  testID,
  past = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  base: string;
  quick?: number[];
  error?: string | null;
  testID?: string;
  /** Without a year, "23/12" means the last 23/12 (for dates already passed, like a payment or a contract start). */
  past?: boolean;
}) {
  const [text, setText] = useState(isValidISODate(value) ? formatDateShort(value) : value);
  const valid = isValidISODate(value);
  const set = (iso: string) => {
    setText(formatDateShort(iso));
    onChange(iso);
  };
  return (
    <View>
      <Field
        testID={testID}
        label={label}
        value={text}
        onChangeText={(t) => {
          setText(t);
          onChange(parseDateInput(t, base, past) ?? t);
        }}
        placeholder="DD/MM, ej.: 23/12"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={error ?? (text && !valid ? 'Escribe la fecha como 23/12 o 23/12/2026' : null)}
        hint={valid ? formatDateHuman(value) : undefined}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -6, marginBottom: 8 }}>
        {quick.map((d) => {
          const v = addDays(base, past ? -d : d);
          const wd = WEEKDAYS[new Date(`${v}T12:00:00Z`).getUTCDay()];
          return <Chip key={d} label={d === 0 ? 'Hoy' : d === 1 ? (past ? 'Ayer' : 'Mañana') : d < 7 ? `${wd} ${Number(v.slice(8))}` : past ? `Hace ${d} días` : `+${d} días`} active={v === value} onPress={() => set(v)} />;
        })}
      </View>
    </View>
  );
}
