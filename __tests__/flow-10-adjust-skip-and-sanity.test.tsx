import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { addMonths } from '../src/domain/dates';
import { go, onboard, repo, spy, today } from './helpers/flow';

test('percent adjustment: a typo (−60 %) asks for confirmation; "already included" records it without changing the rent', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Local' });
  const c = await repo().createContract({ property_id: p.id, tenant_name: 'Carla', start_date: addMonths(today, -12), end_date: addMonths(today, 12), due_day: 1, currency: 'USD', initial_rent: 60000, adjust_method: 'percent', index_code: 'Fijo', fixed_pct: 5, adjust_every: 12 });
  const alert = spy(jest.spyOn(Alert, 'alert')).mockImplementation(() => {});
  await go(`/contract/${c.id}/adjust`);
  expect((await screen.findByTestId('adjust-pct')).props.value).toBe('5');
  await fireEvent.changeText(screen.getByTestId('adjust-pct'), '-60');
  await fireEvent.press(screen.getByTestId('apply-adjust'));
  expect(alert).toHaveBeenCalledWith('¿Seguro?', expect.stringContaining('US$'), expect.any(Array));
  expect(await repo().listChanges()).toHaveLength(0);
  await fireEvent.press(screen.getByTestId('skip-adjust'));
  await waitFor(async () => expect(await repo().listChanges()).toHaveLength(1));
  expect((await repo().listChanges())[0]).toMatchObject({ rent: 60000, prev_rent: 60000, detail: 'Sin cambio (ya incluido)' });
});
