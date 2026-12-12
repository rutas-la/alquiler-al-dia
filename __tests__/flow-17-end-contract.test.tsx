import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addMonths, ymOf } from '../src/domain/dates';
import { answerAlerts, go, onboard, repo, today } from './helpers/flow';

test('ending a contract keeps the debt visible and frees the property for a new tenant', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Depto' });
  const c = await repo().createContract({ property_id: p.id, tenant_name: 'Ana', start_date: `${ymOf(addMonths(today, -2))}-01`, end_date: addMonths(today, 12), due_day: 1, currency: 'ARS', initial_rent: 100000, adjust_method: 'none' });
  answerAlerts('Terminar');
  await go(`/property/${p.id}`);
  await fireEvent.press(await screen.findByTestId('end-contract'));
  await waitFor(async () => expect((await repo().getContract(c.id))!.status).toBe('ended'));
  expect(await screen.findByTestId('add-contract')).toBeTruthy();
  expect(await screen.findByText(/Quedó debiendo/)).toBeTruthy();
  expect((await repo().getContract(c.id))!.ended_on).toBe(today);
});
