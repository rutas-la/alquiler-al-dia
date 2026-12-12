import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addMonthsYM, ymOf } from '../src/domain/dates';
import { seedDemo } from '../src/services/demo';
import { go, repo, today } from './helpers/flow';

const nb = (s: string) => s.replace(/ | /g, ' ');

test('IPC adjustment: saved monthly values prefill, the new rent is computed, applied to the open month and the tenant is notified', async () => {
  await seedDemo(repo(), today);
  const c = (await repo().listContracts()).find((x) => x.tenant_name === 'Lucía Benítez')!;
  await go(`/contract/${c.id}/adjust`);
  const cur = ymOf(today);
  // window: 3 months ending two months before the adjustment
  for (const back of [4, 3, 2]) expect(screen.getByTestId(`month-${addMonthsYM(cur, -back)}`).props.value).not.toBe('');
  expect(nb((await screen.findByTestId('new-rent')).props.children)).toBe('$ 690.460,13'); // 650.000 × 1,019 × 1,022 × 1,020 (IPC 1,9 / 2,2 / 2,0 %)
  await fireEvent.press(screen.getByTestId('round-1000'));
  expect(nb(screen.getByTestId('new-rent').props.children)).toBe('$ 690.000,00');
  await fireEvent.press(screen.getByTestId('apply-adjust'));
  // message screen with the adjustment notice
  const msg = nb((await screen.findByTestId('message-text')).props.value);
  expect(msg).toContain('pasa de $ 650.000,00 a $ 690.000,00');
  expect(msg).toContain('por IPC');
  const per = (await repo().listPeriods()).find((p) => p.contract_id === c.id && p.ym === cur)!;
  expect(per.rent).toBe(69000000);
  await waitFor(async () => expect((await repo().listChanges()).filter((x) => x.contract_id === c.id)).toHaveLength(2));
});
