import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { go, onboard, repo, today } from './helpers/flow';
import { ymOf } from '../src/domain/dates';

test('a triple tap on save records the payment only once', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Depto' });
  await repo().createContract({ property_id: p.id, tenant_name: 'Ana', start_date: `${ymOf(today)}-01`, end_date: '2030-01-01', due_day: 10, currency: 'ARS', initial_rent: 100000, adjust_method: 'none' });
  await repo().syncPeriods(today);
  const [per] = await repo().listPeriods();
  await go(`/period/${per.id}/payment`);
  const btn = await screen.findByTestId('save-payment');
  fireEvent.press(btn);
  fireEvent.press(btn);
  await fireEvent.press(btn);
  await screen.findByTestId('receipt-text');
  await waitFor(async () => expect(await repo().listPayments()).toHaveLength(1));
});
