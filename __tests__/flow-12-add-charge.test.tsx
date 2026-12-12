import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { ymOf } from '../src/domain/dates';
import { formatMoney } from '../src/domain/money';
import { go, onboard, repo, today } from './helpers/flow';

test('add expensas to a month from the quick concepts; the total includes it', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Depto' });
  await repo().createContract({ property_id: p.id, tenant_name: 'Ana', start_date: `${ymOf(today)}-01`, end_date: '2030-01-01', due_day: 28, currency: 'ARS', initial_rent: 10000000, adjust_method: 'none' });
  await repo().syncPeriods(today);
  const [per] = await repo().listPeriods();
  await go(`/period/${per.id}`);
  await fireEvent.press(await screen.findByTestId('add-charge'));
  await fireEvent.press(await screen.findByText('Expensas'));
  await fireEvent.changeText(screen.getByTestId('charge-amount'), '15.000');
  await fireEvent.press(screen.getByTestId('save-charge'));
  await waitFor(async () => expect(await repo().listCharges()).toHaveLength(1));
  expect((await repo().listCharges())[0]).toMatchObject({ description: 'Expensas', amount: 1500000 });
  expect((await screen.findAllByText(formatMoney(11500000, 'ARS'))).length).toBeGreaterThan(0);
});
