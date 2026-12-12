import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { SqlDb } from '../data/db';
import { DEFAULT_SETTINGS, Repo, Settings } from '../data/repo';
import { todayISO } from '../domain/dates';
import { Charge, Contract, IndexValue, Payment, Period, Property, RentChange } from '../domain/types';
import { isProActive, onProChange } from '../services/billing';
import { openRepo } from '../services/database';
import { maybeSeedDemo } from '../services/demo';

interface AppValue {
  repo: Repo;
  db: SqlDb;
  settings: Settings;
  properties: Property[];
  contracts: Contract[];
  changes: RentChange[];
  periods: Period[];
  charges: Charge[];
  payments: Payment[];
  indexValues: IndexValue[];
  today: string;
  isPro: boolean;
  reload(): Promise<void>;
  saveSettings(p: Partial<Settings>): Promise<void>;
  setPro(v: boolean): void;
}

const Ctx = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [handle, setHandle] = useState<{ repo: Repo; db: SqlDb } | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [data, setData] = useState({
    properties: [] as Property[],
    contracts: [] as Contract[],
    changes: [] as RentChange[],
    periods: [] as Period[],
    charges: [] as Charge[],
    payments: [] as Payment[],
    indexValues: [] as IndexValue[],
  });
  const [isPro, setPro] = useState(false);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(todayISO());
  const lastSynced = useRef(today);

  const reload = useCallback(async () => {
    if (!handle) return;
    const { repo } = handle;
    const t = todayISO();
    await repo.syncPeriods(t); // months that started since the last time the app was open
    const [s, properties, contracts, changes, periods, charges, payments, indexValues] = await Promise.all([
      repo.getSettings(),
      repo.listProperties(),
      repo.listContracts(),
      repo.listChanges(),
      repo.listPeriods(),
      repo.listCharges(),
      repo.listPayments(),
      repo.listIndexValues(),
    ]);
    setSettings(s);
    setData({ properties, contracts, changes, periods, charges, payments, indexValues });
    lastSynced.current = t;
    setToday(t);
  }, [handle]);

  useEffect(() => {
    if (!handle) openRepo().then(setHandle);
  }, [handle]);

  useEffect(() => {
    if (!handle) return;
    (async () => {
      await maybeSeedDemo(handle.repo);
      await reload();
      setReady(true);
      setPro(await isProActive());
    })();
    return onProChange(setPro);
  }, [handle, reload]);

  // a new month creates its rent; late months depend on the date: refresh at midnight and when the app comes back
  useEffect(() => {
    if (ready && today !== lastSynced.current) {
      lastSynced.current = today;
      reload();
    }
  }, [today, ready, reload]);

  // the date changes at midnight or while the app was in the background
  useEffect(() => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
    const t = setTimeout(() => setToday(todayISO()), next.getTime() - now.getTime());
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setToday(todayISO()));
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [today]);

  const value = useMemo<AppValue | null>(
    () =>
      handle
        ? {
            repo: handle.repo,
            db: handle.db,
            settings,
            ...data,
            today,
            isPro,
            reload,
            saveSettings: async (p) => setSettings(await handle.repo.saveSettings(p)),
            setPro,
          }
        : null,
    [handle, settings, data, today, isPro, reload],
  );

  if (!value || !ready) return null; // native splash stays until local data is loaded
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera de AppProvider');
  return v;
}
