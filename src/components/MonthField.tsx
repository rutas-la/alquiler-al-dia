import React, { useState } from 'react';
import { View } from 'react-native';
import { addMonthsYM, isValidYM, parseYMInput, ymLabel, ymShort } from '../domain/dates';
import { Chip, Field } from './ui';

function toText(ym: string): string {
  return isValidYM(ym) ? `${ym.slice(5, 7)}/${ym.slice(0, 4)}` : ym;
}

/** Month box: "12/2026", plus chips around `base`. `value` is YYYY-MM when valid. */
export function MonthField({
  label,
  value,
  onChange,
  base,
  quick = [-2, -1, 0, 1],
  testID,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  base: string;
  quick?: number[];
  testID?: string;
  hint?: string;
}) {
  const [text, setText] = useState(toText(value));
  const valid = isValidYM(value);
  return (
    <View>
      <Field
        testID={testID}
        label={label}
        value={text}
        onChangeText={(t) => {
          setText(t);
          onChange(parseYMInput(t) ?? t);
        }}
        placeholder="MM/AAAA, ej.: 03/2026"
        keyboardType="numbers-and-punctuation"
        maxLength={14}
        error={text && !valid ? 'Escribe el mes como 03/2026' : null}
        hint={valid ? `${ymLabel(value)}${hint ? ` · ${hint}` : ''}` : hint}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -6, marginBottom: 8 }}>
        {quick.map((d) => {
          const v = addMonthsYM(base, d);
          return (
            <Chip
              key={d}
              label={ymShort(v)}
              active={v === value}
              onPress={() => {
                setText(toText(v));
                onChange(v);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
