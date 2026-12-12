import { useCallback, useRef, useState } from 'react';

/**
 * Runs a save action at most once at a time: a double or triple tap on "Guardar"
 * before the screen re-renders can never create duplicates.
 */
export function useSubmit() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (job: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await job();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, run };
}
