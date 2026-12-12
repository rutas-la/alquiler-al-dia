import { screen } from 'expo-router/testing-library';
import { seedDemo } from '../src/services/demo';
import { go, repo, today } from './helpers/flow';

const nb = (s: string) => s.replace(/ | /g, ' ');

test('home lists what needs attention: late rents, adjustment due, contract ending, and the month totals by currency', async () => {
  await seedDemo(repo(), today);
  await go('/');
  const palermo = (await repo().listContracts()).find((c) => c.tenant_name === 'Lucía Benítez')!;
  const local = (await repo().listContracts()).find((c) => c.currency === 'USD')!;
  expect(await screen.findByTestId(`alert-adjust-${palermo.id}`)).toBeTruthy();
  expect(screen.getByTestId(`alert-ending-${local.id}`)).toBeTruthy();
  expect(screen.getAllByText(/de atraso/).length).toBeGreaterThanOrEqual(1);
  const pending = nb(screen.getByTestId('month-pending').props.children);
  expect(pending).toContain('$');
  expect(pending).toContain('US$');
  expect(screen.getByTestId('total-debt')).toBeTruthy();
  expect(screen.queryByTestId('all-good')).toBeNull();
});
