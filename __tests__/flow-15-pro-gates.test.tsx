import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { seedDemo } from '../src/services/demo';
import { files, go, repo, today } from './helpers/flow';

test('free plan: PDF receipt, annual report and Excel open the paywall; WhatsApp receipt stays free', async () => {
  await seedDemo(repo(), today);
  const [pay] = await repo().listPayments();
  await go(`/payment/${pay.id}`);
  expect(await screen.findByTestId('receipt-text')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('receipt-pdf'));
  expect(await screen.findByText(/El recibo en PDF es parte de Pro/)).toBeTruthy();
  expect(files.sharePdf).not.toHaveBeenCalled();
  await go('/report');
  expect(await screen.findByTestId('report-pro')).toBeTruthy();
  await go('/?tab=payments');
  await fireEvent.press(await screen.findByTestId('export-csv'));
  expect(await screen.findByText(/Exportar a Excel es parte de Pro/)).toBeTruthy();
  await waitFor(() => expect(files.shareText).not.toHaveBeenCalled());
});
