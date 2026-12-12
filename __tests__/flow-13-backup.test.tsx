import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { seedDemo } from '../src/services/demo';
import { files, go, mockState, onboard, repo, spy, today } from './helpers/flow';

test('backup: save to a file, then restore it on a "new phone" after confirming', async () => {
  await seedDemo(repo(), today);
  await go('/settings');
  await fireEvent.press(await screen.findByTestId('backup-export'));
  await waitFor(() => expect(files.shareText).toHaveBeenCalled());
  const [name, json, mime] = files.shareText.mock.calls[0];
  expect(name).toMatch(/^respaldo-alquiler-al-dia-\d{4}-\d{2}-\d{2}\.json$/);
  expect(mime).toBe('application/json');

  for (const t of ['payments', 'charges', 'periods', 'rent_changes', 'contracts', 'properties', 'index_values', 'settings']) await mockState.handle.db.runAsync(`DELETE FROM ${t}`);
  await onboard({ ownerName: 'Otro' });
  files.pickTextFile.mockResolvedValueOnce('no es json').mockResolvedValueOnce(json);
  const alert = spy(jest.spyOn(Alert, 'alert')).mockImplementation(() => {});
  await go('/settings');
  await fireEvent.press(await screen.findByTestId('backup-import'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Archivo no válido', expect.any(String)));
  await fireEvent.press(screen.getByTestId('backup-import'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Restaurar respaldo', expect.stringContaining('3 inmuebles, 3 contratos y 9 cobros'), expect.any(Array)));
  expect(await repo().countProperties()).toBe(0);
  const buttons = alert.mock.calls.find((c) => c[0] === 'Restaurar respaldo')![2] as { text: string; onPress?: () => Promise<void> }[];
  await buttons.find((b) => b.text === 'Reemplazar')!.onPress!();
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Listo', expect.any(String)));
  expect(await repo().countProperties()).toBe(3);
  expect(await repo().getSettings()).toMatchObject({ ownerName: 'Laura Fernández', nextReceipt: 50 });
});
