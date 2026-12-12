import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addMonthsYM, ymOf } from '../src/domain/dates';
import { go, onboard, repo, today } from './helpers/flow';

test('contract form: validation messages, and a contract that started long ago only tracks from this month', async () => {
  await onboard();
  const p = await repo().createProperty({ name: 'Depto' });
  await go(`/contract/new?property=${p.id}`);
  await fireEvent.press(await screen.findByTestId('save-contract'));
  expect(await screen.findByText('Escribe el nombre del inquilino')).toBeTruthy();
  expect(screen.getByText('Escribe el monto del alquiler')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('tenant-name'), 'Ana');
  await fireEvent.changeText(screen.getByTestId('start-date'), '01/03/2025');
  await fireEvent.press(await screen.findByTestId('end-36'));
  expect(await screen.findByText(/^Alquiler de /)).toBeTruthy();
  expect(screen.getByTestId('first-ym').props.value).toBe(`${today.slice(5, 7)}/${today.slice(0, 4)}`);
  await fireEvent.changeText(screen.getByTestId('rent'), '400000');
  await fireEvent.changeText(screen.getByTestId('due-day'), '31');
  await fireEvent.press(screen.getByTestId('save-contract'));
  expect(await screen.findByText('Un día entre 1 y 28')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('due-day'), '5');
  await fireEvent.press(screen.getByTestId('save-contract'));
  await waitFor(async () => expect(await repo().listContracts()).toHaveLength(1));
  const [c] = await repo().listContracts();
  expect(c).toMatchObject({ start_date: '2025-03-01', end_date: '2028-02-29', first_ym: ymOf(today), adjust_method: 'monthly', index_code: 'IPC', adjust_every: 3 }); // usual default in Argentina
  await waitFor(async () => expect((await repo().listPeriods()).map((x) => x.ym)).toEqual([ymOf(today)]));
  expect(addMonthsYM(ymOf(today), 0)).toBe(ymOf(today));
});
