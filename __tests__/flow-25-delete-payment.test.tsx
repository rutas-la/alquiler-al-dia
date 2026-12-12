import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { seedDemo } from '../src/services/demo';
import { answerAlerts, go, repo, today } from './helpers/flow';

test('deleting a payment asks first; its receipt number is not reused', async () => {
  await seedDemo(repo(), today);
  const pays = await repo().listPayments();
  const last = pays.reduce((a, b) => (a.receipt_no > b.receipt_no ? a : b));
  answerAlerts('Borrar');
  await go(`/payment/${last.id}`);
  await fireEvent.press(await screen.findByTestId('delete-payment'));
  await waitFor(async () => expect(await repo().listPayments()).toHaveLength(pays.length - 1));
  const [per] = await repo().listPeriods();
  expect((await repo().addPayment(per.id, { paid_on: today, amount: 1 })).receipt_no).toBe(last.receipt_no + 1);
});
