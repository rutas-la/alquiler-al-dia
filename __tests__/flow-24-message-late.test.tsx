import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { seedDemo } from '../src/services/demo';
import { go, repo, spy, today } from './helpers/flow';

test('WhatsApp from a late month suggests the late notice; switching template changes the text', async () => {
  await seedDemo(repo(), today);
  const open = spy(jest.spyOn(Linking, 'openURL')).mockResolvedValue(undefined);
  const c = (await repo().listContracts()).find((x) => x.tenant_name === 'Martín Ríos')!;
  await go(`/contract/${c.id}/message`);
  const text = (await screen.findByTestId('message-text')).props.value as string;
  expect(text).toContain('venció');
  await fireEvent.press(screen.getByTestId('tpl-ending'));
  expect(screen.getByTestId('message-text').props.value).toContain('vence el');
  await fireEvent.press(screen.getByTestId('send-whatsapp'));
  await waitFor(() => expect(open).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/wa\.me\/5491144449876\?text=/)));
});
