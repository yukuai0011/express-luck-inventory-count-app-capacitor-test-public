import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

export type ScanMode = 'qr' | 'barcode';

export type ScanCallback = (text: string) => boolean; // return true to stop

export function useScanner() {
  const instanceRef = useRef<Html5Qrcode | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(async () => {
    if (!instanceRef.current) return;
    try {
      if (instanceRef.current.isScanning) {
        await instanceRef.current.stop();
      }
      await instanceRef.current.clear();
    } catch {
      /* already torn down */
    }
    instanceRef.current = null;
    setRunning(false);
  }, []);

  const start = useCallback(
    async (elementId: string, mode: ScanMode, onText: ScanCallback) => {
      if (instanceRef.current) return;
      try {
        const inst = new Html5Qrcode(elementId);
        instanceRef.current = inst;
        const formatsToSupport =
          mode === 'qr' ? [Html5QrcodeSupportedFormats.QR_CODE] : undefined;
        await inst.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (vw: number, vh: number) => {
              const min = Math.min(vw, vh);
              const size = Math.floor(min * 0.7);
              return { width: size, height: size };
            },
            ...(formatsToSupport ? { formatsToSupport } : {}),
          },
          async (decodedText) => {
            const shouldClose = onText(decodedText);
            if (shouldClose) await stop();
          },
          () => {
            /* per-frame failure, ignore */
          }
        );
        setError(null);
        setRunning(true);
      } catch (err) {
        setError((err as Error).message || 'Camera failed to start');
        instanceRef.current = null;
        setRunning(false);
      }
    },
    [stop]
  );

  useEffect(() => {
    return () => {
      void stop();
    };
  }, [stop]);

  return { start, stop, running, error };
}
