import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { go, onboard, repo } from './helpers/flow';

test('settings: owner data and the next receipt number are saved; invalid number is refused', async () => {
  await onboard();
  await go('/settings');
  await fireEvent.changeText(await screen.findByTestId('settings-name'), 'Laura F.');
  await fireEvent.changeText(screen.getByTestId('settings-next'), '0');
  await fireEvent.press(screen.getByTestId('save-settings'));
  expect(await screen.findByText('Un número entre 1 y 99.999.999')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('settings-next'), '120');
  await fireEvent.press(screen.getByTestId('save-settings'));
  await waitFor(async () => expect(await repo().getSettings()).toMatchObject({ ownerName: 'Laura F.', nextReceipt: 120 }));
});
