import { fireEvent, screen } from 'expo-router/testing-library';
import { seedDemo } from '../src/services/demo';
import { go, repo, today } from './helpers/flow';

test('Cobros tab: shows only unpaid months by default, all months on demand', async () => {
  await seedDemo(repo(), today);
  await go('/?tab=payments');
  await screen.findByTestId('filter-open');
  const periods = await repo().listPeriods();
  const pays = await repo().listPayments();
  const paidIds = periods.filter((p) => pays.some((x) => x.period_id === p.id)).map((p) => p.id);
  const open = screen.getAllByTestId(/^period-/).map((e) => e.props.testID.replace('period-', ''));
  expect(open.length).toBeGreaterThan(0);
  expect(open.length).toBeLessThan(periods.length);
  await fireEvent.press(screen.getByTestId('filter-all'));
  // the list is virtualized: check that paid months now appear
  expect(screen.getAllByText('Pagado').length).toBeGreaterThan(0);
  expect(open).toHaveLength(4); // the 3 rents of this month + Bernal's partly paid previous month
  expect(paidIds.length).toBeGreaterThan(open.length);

});
