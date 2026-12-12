import { go, repo } from './helpers/flow';
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

test('first launch: onboarding saves the owner data and lands on an empty home', async () => {
  await go('/');
  await fireEvent.changeText(await screen.findByTestId('owner-name'), 'Laura Fernández');
  await fireEvent.changeText(screen.getByTestId('owner-doc'), 'CUIT 27-1');
  expect(screen.getByTestId('country-code').props.value).toBe('54'); // ARS → Argentina
  await fireEvent.press(screen.getByTestId('start'));
  expect(await screen.findByTestId('first-property')).toBeTruthy();
  await waitFor(async () => expect(await repo().getSettings()).toMatchObject({ onboarded: true, ownerName: 'Laura Fernández', ownerDoc: 'CUIT 27-1', currency: 'ARS' }));
});
