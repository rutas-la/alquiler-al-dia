import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeTab } from '../components/tabs/HomeTab';
import { IndexesTab } from '../components/tabs/IndexesTab';
import { PaymentsTab } from '../components/tabs/PaymentsTab';
import { PropertiesTab } from '../components/tabs/PropertiesTab';
import { colors, Screen } from '../components/ui';
import { useApp } from '../state/AppContext';

type Tab = 'home' | 'properties' | 'payments' | 'indexes';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Inicio', icon: '🔔' },
  { key: 'properties', label: 'Inmuebles', icon: '🏠' },
  { key: 'payments', label: 'Cobros', icon: '💵' },
  { key: 'indexes', label: 'Índices', icon: '📈' },
];

export default function Home() {
  const { settings } = useApp();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.key === params.tab) ? (params.tab as Tab) : 'home');
  const insets = useSafeAreaInsets();

  if (!settings.onboarded) return <Redirect href="/onboarding" />;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'Alquiler al Día',
          headerRight: () => (
            <Pressable testID="open-settings" accessibilityRole="button" accessibilityLabel="Ajustes" onPress={() => router.push('/settings')} hitSlop={12}>
              <Text style={{ fontSize: 22 }}>⚙️</Text>
            </Pressable>
          ),
        }}
      />
      <View style={{ flex: 1 }}>
        {tab === 'home' ? <HomeTab /> : tab === 'properties' ? <PropertiesTab /> : tab === 'payments' ? <PaymentsTab /> : <IndexesTab />}
      </View>
      <View
        accessibilityRole="tablist"
        style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.line, backgroundColor: '#fff', paddingBottom: insets.bottom }}
      >
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            testID={`tab-${t.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.key }}
            accessibilityLabel={t.label}
            onPress={() => setTab(t.key)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}
          >
            <Text style={{ fontSize: 20, opacity: tab === t.key ? 1 : 0.55 }}>{t.icon}</Text>
            <Text style={{ fontSize: 12, fontWeight: tab === t.key ? '800' : '500', color: tab === t.key ? colors.primary : colors.muted }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
