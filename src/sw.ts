/// <reference lib="webworker" />

// Placeholder SW; real workbox wiring (precacheAndRoute, etc.) lands in Task 8.
declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Reference the precache manifest sentinel in a side-effect context so that
// the bundler keeps it in the emitted bundle (a bare property access is
// tree-shaken as a no-op). vite-plugin-pwa's injectManifest strategy uses
// this exact identifier as a string-replace anchor to inject the real
// precache list at build time. Real workbox wiring lands in Task 8.
function __placeholderUse(m: unknown): void {
  // `m.length` is a no-op expression but the call to this function with
  // `self.__WB_MANIFEST` is a real side effect, so the bundler preserves it.
  // We assign to a property on `self` to make the call observable.
  ;(self as unknown as { __placeholder?: unknown }).__placeholder = m;
}
__placeholderUse(self.__WB_MANIFEST);
