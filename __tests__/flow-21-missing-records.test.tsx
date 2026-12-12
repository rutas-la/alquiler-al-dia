import { screen } from 'expo-router/testing-library';
import { go, onboard } from './helpers/flow';

test('links to deleted records show a friendly message instead of crashing', async () => {
  await onboard();
  await go('/property/nope-1234');
  expect(await screen.findByText('Inmueble no encontrado')).toBeTruthy();
  await go('/period/nope-1234');
  expect(await screen.findByText('Mes no encontrado')).toBeTruthy();
  await go('/payment/nope-1234');
  expect(await screen.findByText('Cobro no encontrado')).toBeTruthy();
  await go('/contract/nope-1234/adjust');
  expect(await screen.findByText('Contrato no encontrado')).toBeTruthy();
  await go('/contract/nope-1234/message');
  expect(await screen.findAllByText('Contrato no encontrado')).toBeTruthy();
});
