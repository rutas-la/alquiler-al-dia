import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addMonths, ymOf } from '../src/domain/dates';
import { formatMoney } from '../src/domain/money';
import { go, onboard, repo, today } from './helpers/flow';

test('a late month: edit its rent and add the suggested late fee', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Depto' });
  const prev = addMonths(today, -1);
  await repo().createContract({ property_id: p.id, tenant_name: 'Ana', start_date: `${ymOf(prev)}-01`, end_date: addMonths(today, 20), due_day: 1, currency: 'ARS', initial_rent: 10000000, adjust_method: 'none', late_daily_pct: 1 });
  await repo().syncPeriods(today);
  const per = (await repo().listPeriods()).find((x) => x.ym === ymOf(prev))!;
  await go(`/period/${per.id}`);
  expect(await screen.findByText(/Punitorio sugerido/)).toBeTruthy();

  await fireEvent.press(screen.getByTestId('edit-rent'));
  await fireEvent.changeText(await screen.findByTestId('period-rent'), '50.000');
  await fireEvent.press(screen.getByTestId('save-rent'));
  await waitFor(async () => expect((await repo().listPeriods()).find((x) => x.id === per.id)!.rent).toBe(5000000));

  await fireEvent.press(await screen.findByTestId('add-fee'));
  await waitFor(async () => expect((await repo().listCharges()).some((c) => c.description.startsWith('Punitorio'))).toBe(true));
  const fee = (await repo().listCharges()).find((c) => c.description.startsWith('Punitorio'))!;
  const days = Number(today.slice(8)) - 1 + daysInPrevMonth();
  expect(fee.amount).toBe(Math.round((5000000 * 1 * days) / 100)); // 1 % per day over the unpaid rent

});

function daysInPrevMonth() {
  const [y, m] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
}
