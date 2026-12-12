import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { formatDateShort, isValidYM, ymShort } from '../../domain/dates';
import { useApp } from '../../state/AppContext';
import { Button, Card, colors, s } from '../ui';

/** Where each index is published. Opening a link is the only thing that leaves the app, and only when the user taps it. */
export const INDEX_SOURCES: { label: string; text: string; url: string }[] = [
  { label: 'ICL, CER y CVS (Argentina)', text: 'Banco Central (BCRA), principales variables', url: 'https://www.bcra.gob.ar/PublicacionesEstadisticas/Principales_variables.asp' },
  { label: 'IPC mensual (Argentina)', text: 'INDEC, índice de precios al consumidor', url: 'https://www.indec.gob.ar/indec/web/Nivel4-Tema-3-5-31' },
  { label: 'Calculadora pública (Argentina)', text: 'Chequeado, para comparar el resultado', url: 'https://chequeado.com/calculadoradealquileres/index.html' },
  { label: 'IPC e IRAV (España)', text: 'Instituto Nacional de Estadística (INE)', url: 'https://www.ine.es' },
  { label: 'INPC (México)', text: 'INEGI', url: 'https://www.inegi.org.mx/temas/inpc/' },
];

export const INDEX_KINDS: { code: string; kind: 'level' | 'monthly'; help: string }[] = [
  { code: 'ICL', kind: 'level', help: 'Valor diario. Guarda el del día de inicio y el de cada ajuste.' },
  { code: 'IPC', kind: 'monthly', help: 'Variación mensual en %. Guarda la de cada mes.' },
  { code: 'CER', kind: 'level', help: 'Valor diario.' },
  { code: 'CVS', kind: 'level', help: 'Valor mensual del índice.' },
];

export function IndexesTab() {
  const { indexValues, contracts } = useApp();
  const used = useMemo(() => new Set(contracts.filter((c) => c.status === 'active').map((c) => c.index_code).filter(Boolean)), [contracts]);
  const codes = useMemo(() => {
    const set = new Set([...INDEX_KINDS.map((k) => k.code), ...indexValues.map((v) => v.code)]);
    return [...set].sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || a.localeCompare(b));
  }, [indexValues, used]);

  const open = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No se pudo abrir el enlace', url);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={[s.muted, { marginBottom: 12 }]}>
        La app no se conecta a internet: anota acá los valores de los índices que usan tus contratos (los encuentras en los enlaces de abajo). Se guardan para el próximo ajuste y para todos tus contratos.
      </Text>
      {codes.map((code) => {
        const vals = indexValues.filter((v) => v.code === code).slice(0, 6);
        const kind = INDEX_KINDS.find((k) => k.code === code);
        return (
          <Card key={code} style={{ marginBottom: 10 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={s.h2}>
                {code}
                {used.has(code) ? <Text style={{ color: colors.primary, fontSize: 13 }}>  · lo usan tus contratos</Text> : null}
              </Text>
              <Button testID={`add-index-${code}`} title="＋ Valor" kind="ghost" compact style={{ minHeight: 30, paddingVertical: 4 }} onPress={() => router.push({ pathname: '/index-value', params: { code } })} />
            </View>
            {kind ? <Text style={[s.muted, { fontSize: 13 }]}>{kind.help}</Text> : null}
            {vals.length ? (
              vals.map((v) => (
                <Pressable
                  key={v.key}
                  testID={`index-${code}-${v.key}`}
                  onPress={() => router.push({ pathname: '/index-value', params: { code, key: v.key } })}
                  style={[s.row, { justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderColor: colors.line, marginTop: 6 }]}
                >
                  <Text style={{ color: colors.ink }}>{isValidYM(v.key) ? ymShort(v.key) : formatDateShort(v.key)}</Text>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{isValidYM(v.key) ? `${v.value.toLocaleString('es-AR')} %` : v.value.toLocaleString('es-AR', { maximumFractionDigits: 6 })}</Text>
                </Pressable>
              ))
            ) : (
              <Text style={[s.muted, { marginTop: 6, fontSize: 13 }]}>Sin valores guardados.</Text>
            )}
          </Card>
        );
      })}
      <Text style={[s.h2, { marginTop: 16, marginBottom: 8 }]}>Dónde consultar los índices</Text>
      {INDEX_SOURCES.map((src) => (
        <Pressable key={src.url} accessibilityRole="link" onPress={() => open(src.url)}>
          <Card style={{ marginBottom: 8 }}>
            <Text style={{ fontWeight: '700', color: colors.primary }}>{src.label} ↗</Text>
            <Text style={[s.muted, { fontSize: 13 }]}>{src.text}</Text>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}
