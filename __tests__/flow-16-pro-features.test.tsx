import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { seedDemo } from '../src/services/demo';
import { files, go, mockState, repo, today } from './helpers/flow';

test('Pro: PDF receipt is shared, the annual report shows totals and the CSV is exported', async () => {
  mockState.pro = true;
  await seedDemo(repo(), today);
  const [pay] = await repo().listPayments();
  await go(`/payment/${pay.id}`);
  await fireEvent.press(await screen.findByTestId('receipt-pdf'));
  await waitFor(() => expect(files.sharePdf).toHaveBeenCalled());
  expect(files.sharePdf.mock.calls[0][0]).toContain('Duplicado para el propietario');
  await go('/report');
  expect(await screen.findByTestId('report-collected')).toBeTruthy();
  expect(screen.getByText('Depto Palermo 3B')).toBeTruthy();
  await go('/?tab=payments');
  await fireEvent.press(await screen.findByTestId('export-csv'));
  await waitFor(() => expect(files.shareText).toHaveBeenCalled());
  const [name, csv, mime] = files.shareText.mock.calls[0];
  expect(name).toBe(`cobros-${today}.csv`);
  expect(mime).toBe('text/csv');
  expect(csv.split('\r\n')).toHaveLength(10);
});
