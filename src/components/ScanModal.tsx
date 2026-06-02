import { useEffect, useRef, useState } from 'react';
import { Modal, ModalBody, useOverlayState } from '@heroui/react';
import { useScanner, type ScanMode } from '@/hooks/useScanner';

type Props = {
  open: boolean;
  onClose: () => void;
  mode: ScanMode;
  title: string;
  onScan: (text: string) => boolean; // return true to auto-close
};

export function ScanModal({ open, onClose, mode, title, onScan }: Props) {
  const [hostId] = useState(() => `scanner-${Math.random().toString(36).slice(2)}`);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const { start, stop, error, running } = useScanner();
  const startedRef = useRef(false);

  // Drive HeroUI's Modal open state from our `open` prop.
  const state = useOverlayState({
    isOpen: open,
    onOpenChange: (next) => {
      if (!next) onClose();
    },
  });

  // Keep a stable reference to the latest onScan callback.
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  // Start the scanner once the modal host element has mounted.
  useEffect(() => {
    if (!open || startedRef.current) return;
    const tick = setInterval(() => {
      if (hostRef.current) {
        clearInterval(tick);
        startedRef.current = true;
        void start(hostId, mode, (text) => {
          const close = onScanRef.current(text);
          return close;
        });
      }
    }, 50);
    return () => clearInterval(tick);
  }, [open, hostId, mode, start]);

  useEffect(() => {
    if (!open) {
      startedRef.current = false;
      void stop();
    }
  }, [open, stop]);

  return (
    <Modal isOpen={state.isOpen} onOpenChange={state.setOpen}>
      <Modal.Backdrop>
        <Modal.Container size="full" placement="center" scroll="inside">
          <Modal.Dialog>
            <Modal.Header className="flex items-center justify-between">
              <span className="text-lg font-semibold">{title}</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-200 px-3 py-1 text-sm"
              >
                Close
              </button>
            </Modal.Header>
            <ModalBody>
              <div
                id={hostId}
                ref={hostRef}
                className="aspect-square w-full max-w-md mx-auto overflow-hidden rounded-lg bg-black"
              />
              {error ? (
                <p className="mt-3 text-sm text-rose-600">
                  Camera unavailable: {error}. Use the JSON paste box instead.
                </p>
              ) : null}
              {!running && !error ? (
                <p className="mt-3 text-sm text-slate-600">Starting camera…</p>
              ) : null}
            </ModalBody>
          </Modal.Dialog>
        </Modal.Container>
        {/* Hide the default close button — we render our own. */}
        <Modal.CloseTrigger className="hidden" />
      </Modal.Backdrop>
    </Modal>
  );
}
