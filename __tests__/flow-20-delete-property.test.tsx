import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { seedDemo } from '../src/services/demo';
import { answerAlerts, go, repo, today } from './helpers/flow';

test('deleting a property asks first and removes its contracts and payments', async () => {
  await seedDemo(repo(), today);
  const p = (await repo().listProperties()).find((x) => x.name === 'Casa Bernal')!;
  answerAlerts('Eliminar');
  await go(`/property/${p.id}`);
  await fireEvent.press(await screen.findByTestId('delete-property'));
  await waitFor(async () => expect(await repo().countProperties()).toBe(2));
  expect((await repo().listContracts()).some((c) => c.property_id === p.id)).toBe(false);
  expect(await repo().listPayments()).toHaveLength(6);
});
