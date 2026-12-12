import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addMonthsYM, ymOf } from '../src/domain/dates';
import { go, onboard, repo, today } from './helpers/flow';

test('Índices tab: add a monthly IPC value with decimal comma; it shows in the list', async () => {
  await onboard();
  await go('/?tab=indexes');
  await fireEvent.press(await screen.findByTestId('add-index-IPC'));
  await fireEvent.changeText(await screen.findByTestId('index-value'), '2,7');
  expect(screen.getByText(/Se guardará como 2,7 %/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('save-index'));
  const key = addMonthsYM(ymOf(today), -1);
  await waitFor(async () => expect(await repo().listIndexValues()).toEqual([{ code: 'IPC', key, value: 2.7 }]));
  expect(await screen.findByTestId(`index-IPC-${key}`)).toBeTruthy();
});
