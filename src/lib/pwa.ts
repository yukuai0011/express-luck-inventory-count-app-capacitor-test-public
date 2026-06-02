export function isSwSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'SyncManager' in window
  );
}

export async function registerSW(): Promise<void> {
  if (!isSwSupported()) return;
  if (import.meta.env.DEV) return; // skip in dev
  try {
    // vite-plugin-pwa virtual module; resolved at build time.
    const { registerSW: vpRegister } = await import('virtual:pwa-register');
    vpRegister({ immediate: true });
  } catch (err) {
    console.warn('Service worker registration failed', err);
  }
}

export function getQueueSize(): Promise<number> {
  return new Promise((resolve) => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker?.controller) {
      resolve(0);
      return;
    }
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      if (event.data?.type === 'queue-size') resolve(event.data.size as number);
    };
    navigator.serviceWorker.controller.postMessage({ type: 'queue-size' }, [channel.port2]);
  });
}

export function replayQueue(): void {
  navigator.serviceWorker?.controller?.postMessage({ type: 'replay-queue' });
}

export function clearQueue(): Promise<void> {
  return new Promise((resolve) => {
    if (!navigator.serviceWorker?.controller) {
      resolve();
      return;
    }
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      if (event.data?.type === 'queue-cleared') resolve();
    };
    navigator.serviceWorker.controller.postMessage({ type: 'clear-queue' }, [channel.port2]);
  });
}
