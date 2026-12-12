import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addDays, ymOf } from '../src/domain/dates';
import { answerAlerts, files, go, onboard, repo, today } from './helpers/flow';

test('home reminds to save a backup after 14 days with data; saving one clears it', async () => {
  await onboard({ lastBackupAt: addDays(today, -20) });
  const p = await repo().createProperty({ name: 'Depto' });
  await repo().createContract({ property_id: p.id, tenant_name: 'Ana', start_date: `${ymOf(today)}-01`, end_date: '2030-01-01', due_day: 28, currency: 'ARS', initial_rent: 100, adjust_method: 'none' });
  await go('/');
  expect(await screen.findByText(/Hace 20 días que no guardas un respaldo/)).toBeTruthy();
  answerAlerts('Sí, quedó guardado');
  await fireEvent.press(screen.getByTestId('backup-reminder'));
  await fireEvent.press(await screen.findByTestId('backup-export'));
  await waitFor(() => expect(files.shareText).toHaveBeenCalled());
  await waitFor(async () => expect((await repo().getSettings()).lastBackupAt).toBe(today));
});
