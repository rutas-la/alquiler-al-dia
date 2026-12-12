import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addMonths, ymOf } from '../src/domain/dates';
import { go, onboard, repo, today } from './helpers/flow';

const nb = (s: string) => s.replace(/ | /g, ' ');

test('ICL adjustment by ratio: the base value comes from Índices, the new one is typed and saved for next time', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Casa' });
  const start = addMonths(today, -6);
  const c = await repo().createContract({ property_id: p.id, tenant_name: 'Martín', start_date: start, end_date: addMonths(today, 18), due_day: 5, currency: 'ARS', initial_rent: 48000000, adjust_method: 'ratio', index_code: 'ICL', adjust_every: 6 });
  await repo().saveIndexValue('ICL', start, 20);
  await go(`/contract/${c.id}/adjust`);
  expect((await screen.findByTestId('index-base')).props.value).toBe('20');
  await fireEvent.changeText(screen.getByTestId('index-current'), '23,5');
  expect(nb(screen.getByTestId('new-rent').props.children)).toBe('$ 564.000,00');
  expect(nb(screen.getByTestId('new-pct').props.children.join(''))).toContain('+17,50 %');
  await fireEvent.press(screen.getByTestId('apply-adjust'));
  await screen.findByTestId('message-text');
  await waitFor(async () => expect((await repo().listIndexValues()).find((v) => v.key === addMonths(start, 6))?.value).toBe(23.5));
  const [ch] = await repo().listChanges();
  expect(ch).toMatchObject({ effective_ym: ymOf(addMonths(start, 6)), prev_rent: 48000000, rent: 56400000, detail: 'ICL 20 → 23,5' });
});
