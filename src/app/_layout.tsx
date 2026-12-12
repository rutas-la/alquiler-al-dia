import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../components/ui';
import { AppProvider } from '../state/AppContext';

export const unstable_settings = { anchor: 'index' };

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Alquiler al Día' }} />
          <Stack.Screen name="onboarding" options={{ title: 'Bienvenida', headerBackVisible: false }} />
          <Stack.Screen name="property/new" options={{ title: 'Nuevo inmueble', presentation: 'modal' }} />
          <Stack.Screen name="property/[id]/index" options={{ title: 'Inmueble' }} />
          <Stack.Screen name="property/[id]/edit" options={{ title: 'Editar inmueble', presentation: 'modal' }} />
          <Stack.Screen name="contract/new" options={{ title: 'Nuevo contrato', presentation: 'modal' }} />
          <Stack.Screen name="contract/[id]/edit" options={{ title: 'Editar contrato', presentation: 'modal' }} />
          <Stack.Screen name="contract/[id]/adjust" options={{ title: 'Ajustar alquiler', presentation: 'modal' }} />
          <Stack.Screen name="contract/[id]/message" options={{ title: 'Enviar por WhatsApp', presentation: 'modal' }} />
          <Stack.Screen name="period/[id]/index" options={{ title: 'Mes de alquiler' }} />
          <Stack.Screen name="period/[id]/payment" options={{ title: 'Registrar cobro', presentation: 'modal' }} />
          <Stack.Screen name="period/[id]/charge" options={{ title: 'Agregar cargo', presentation: 'modal' }} />
          <Stack.Screen name="payment/[id]" options={{ title: 'Recibo' }} />
          <Stack.Screen name="index-value" options={{ title: 'Valor del índice', presentation: 'modal' }} />
          <Stack.Screen name="report" options={{ title: 'Resumen anual' }} />
          <Stack.Screen name="settings" options={{ title: 'Ajustes' }} />
          <Stack.Screen name="paywall" options={{ title: 'Alquiler al Día Pro', presentation: 'modal' }} />
        </Stack>
      </AppProvider>
    </SafeAreaProvider>
  );
}
