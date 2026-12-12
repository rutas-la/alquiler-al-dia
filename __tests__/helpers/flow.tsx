import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { migrate } from '../../src/data/db';
import { Repo } from '../../src/data/repo';
import { todayISO } from '../../src/domain/dates';
import { memoryDb, seqIds } from './sqlite';

/**
 * Shared setup for the screen-flow tests. Each flow lives in its own test file because
 * expo-router's test renderer cannot mount the app again after a previous test unmounted it.
 */
export const mockState: { handle: { repo: Repo; db: ReturnType<typeof memoryDb> }; pro: boolean; locale: { currencyCode?: string; regionCode?: string } } = {
  handle: null as never,
  pro: false,
  locale: { currencyCode: 'ARS' },
};

jest.mock('../../src/services/database', () => ({ openRepo: () => Promise.resolve(mockState.handle) }));
jest.mock('../../src/services/billing', () => ({
  billingEnabled: false,
  isProActive: () => Promise.resolve(mockState.pro),
  onProChange: () => () => {},
  loadOffers: () => Promise.resolve([]),
  restore: () => Promise.resolve(false),
  buy: jest.fn(),
}));
jest.mock('../../src/services/files', () => ({
  sharePdf: jest.fn(() => Promise.resolve()),
  shareText: jest.fn(() => Promise.resolve()),
  pickTextFile: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('expo-localization', () => ({ getLocales: () => [mockState.locale] }));

export const files = jest.requireMock('../../src/services/files') as { sharePdf: jest.Mock; shareText: jest.Mock; pickTextFile: jest.Mock };
export const APP = './src/app';
export const today = todayISO();
const spies: jest.SpyInstance[] = [];
export const spy = <T extends jest.SpyInstance>(x: T): T => (spies.push(x), x);
let rendered = false;

beforeEach(async () => {
  const db = memoryDb();
  await migrate(db);
  mockState.handle = { db, repo: new Repo(db, seqIds()) };
  mockState.pro = false;
  mockState.locale = { currencyCode: 'ARS' };
  rendered = false;
  jest.clearAllMocks();
  for (const m of spies.splice(0)) m.mockRestore();
});

export function repo() {
  return mockState.handle.repo;
}

export async function onboard(extra = {}) {
  await repo().saveSettings({ onboarded: true, ownerName: 'Laura Fernández', currency: 'ARS', countryCode: '54', ...extra });
}

/** Opens the app at a URL the first time, then navigates inside the same app. */
export async function go(url: string) {
  if (!rendered) {
    rendered = true;
    await renderRouter(APP, { initialUrl: url });
    return;
  }
  await act(async () => {
    router.replace(url as never);
  });
}

/** Waits until the modal with this save button has closed. */
export async function closed(testID: string) {
  await waitFor(() => expect(screen.queryByTestId(testID)).toBeNull());
}

/** Presses the button with this text on every Alert. */
export function answerAlerts(text: string) {
  return spy(jest.spyOn(Alert, 'alert')).mockImplementation((...args: unknown[]) => {
    const buttons = (args[2] ?? []) as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === text)?.onPress?.();
  });
}
