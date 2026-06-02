import { useCallback, useState } from 'react';
import { getQueueSize, replayQueue, clearQueue } from '@/lib/pwa';

export function useOutbox() {
  const [length, setLength] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const n = await getQueueSize();
      setLength(n);
    } catch {
      /* ignore */
    }
  }, []);

  const sync = useCallback(async () => {
    replayQueue();
    // Give the SW a moment to drain; the size message will arrive eventually.
    await new Promise((r) => setTimeout(r, 100));
    await refresh();
  }, [refresh]);

  const clear = useCallback(async () => {
    await clearQueue();
    setLength(0);
  }, []);

  return { length, refresh, sync, clear };
}
