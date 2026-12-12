import { fireEvent, screen } from 'expo-router/testing-library';
import { go, onboard, repo } from './helpers/flow';

test('free plan: one property; the second one opens the paywall and is not created', async () => {
  await onboard();
  await repo().createProperty({ name: 'Depto' });
  await go('/?tab=properties');
  await fireEvent.press(await screen.findByTestId('add-property'));
  expect(await screen.findByText(/El plan gratis incluye 1 inmueble/)).toBeTruthy();
  expect(screen.getByTestId('no-offers')).toBeTruthy();
  expect(await repo().countProperties()).toBe(1);
});
