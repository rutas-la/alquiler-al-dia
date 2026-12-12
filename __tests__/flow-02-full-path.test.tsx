import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { formatDateShort, ymOf } from '../src/domain/dates';
import { go, onboard, repo, spy, today } from './helpers/flow';

const nb = (s: string) => s.replace(/ | /g, ' ');

test('owner adds a property and its contract, records the rent and sends the receipt by WhatsApp', async () => {
  await onboard();
  const open = spy(jest.spyOn(Linking, 'openURL')).mockResolvedValue(undefined);
  await go('/');
  await fireEvent.press(await screen.findByTestId('first-property'));
  await fireEvent.changeText(await screen.findByTestId('property-name'), 'Depto Palermo 3B');
  await fireEvent.changeText(screen.getByTestId('property-address'), 'Gorriti 4520, 3° B');
  await fireEvent.press(screen.getByTestId('save-property'));

  // contract form opens right after
  await fireEvent.changeText(await screen.findByTestId('tenant-name'), 'Lucía Benítez');
  await fireEvent.changeText(screen.getByTestId('tenant-phone'), '11 5555-1234');
  await fireEvent.changeText(screen.getByTestId('start-date'), formatDateShort(today));
  await fireEvent.press(screen.getByTestId('end-24'));
  await fireEvent.changeText(screen.getByTestId('due-day'), '28');
  await fireEvent.changeText(screen.getByTestId('rent'), '650.000');
  await fireEvent.press(screen.getByTestId('method-monthly'));
  await fireEvent.press(screen.getByTestId('every-3'));
  await fireEvent.press(screen.getByTestId('save-contract'));

  expect(nb((await screen.findByTestId('rent-now')).props.children)).toBe('$ 650.000,00');
  const [c] = await repo().listContracts();
  expect(c).toMatchObject({ tenant_name: 'Lucía Benítez', due_day: 28, initial_rent: 65000000, adjust_method: 'monthly', index_code: 'IPC', adjust_every: 3, first_ym: ymOf(today) });
  expect(c.end_date > today).toBe(true);

  // record the payment of this month
  await fireEvent.press(screen.getByTestId('quick-pay'));
  expect((await screen.findByTestId('payment-amount')).props.value).toBe('650000.00');
  await fireEvent.press(screen.getByTestId('method-cash'));
  await fireEvent.press(screen.getByTestId('save-payment'));
  const receipt = nb((await screen.findByTestId('receipt-text')).props.children);
  expect(receipt).toContain('RECIBO N° 000001');
  expect(receipt).toContain('Recibí de Lucía Benítez la suma de $ 650.000,00 (pesos seiscientos cincuenta mil con 00/100)');
  expect(receipt).toContain('Forma de pago: Efectivo');
  expect(receipt).toContain('Laura Fernández');
  await fireEvent.press(screen.getByTestId('receipt-whatsapp'));
  await waitFor(() => expect(open).toHaveBeenCalled());
  expect(open.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/5491155551234\?text=RECIBO/);
  const [pay] = await repo().listPayments();
  expect(pay).toMatchObject({ amount: 65000000, method: 'cash', receipt_no: 1, paid_on: today });
});
