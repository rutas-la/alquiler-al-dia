import { fireEvent, screen } from 'expo-router/testing-library';
import { go, mockState, onboard, repo } from './helpers/flow';

test('Pro: more properties; a vacant property shows the add-contract button', async () => {
  mockState.pro = true;
  await onboard();
  await repo().createProperty({ name: 'Depto' });
  await go('/?tab=properties');
  await fireEvent.press(await screen.findByTestId('add-property'));
  await fireEvent.changeText(await screen.findByTestId('property-name'), 'Cochera');
  await fireEvent.press(screen.getByTestId('save-property'));
  expect(await screen.findByTestId('tenant-name')).toBeTruthy();
  expect(await repo().countProperties()).toBe(2);
  const cochera = (await repo().listProperties()).find((p) => p.name === 'Cochera')!;
  await go(`/property/${cochera.id}`);
  expect(await screen.findByTestId('add-contract')).toBeTruthy();
});
