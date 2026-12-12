import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { go, onboard, repo } from './helpers/flow';

test('free limit is checked again when saving (property created elsewhere meanwhile)', async () => {
  await onboard();
  await go('/property/new');
  await fireEvent.changeText(await screen.findByTestId('property-name'), 'Segundo');
  await repo().createProperty({ name: 'Primero' });
  await fireEvent.press(screen.getByTestId('save-property'));
  expect(await screen.findByText(/El plan gratis incluye 1 inmueble/)).toBeTruthy();
  await waitFor(async () => expect(await repo().countProperties()).toBe(1));
});
