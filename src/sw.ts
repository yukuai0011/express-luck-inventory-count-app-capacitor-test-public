/// <reference lib="webworker" />
import { precacheAndRoute } from 'workbox-precaching';
import { Queue } from 'workbox-background-sync';
import { registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

precacheAndRoute(self.__WB_MANIFEST);

const queue = new Queue('inventory-submissions', {
  maxRetentionTime: 7 * 24 * 60, // 7 days, in minutes
  onSync: async ({ queue }) => {
    let entry;
    while ((entry = await queue.shiftRequest())) {
      try {
        await fetch(entry.request.clone());
      } catch (err) {
        await queue.unshiftRequest(entry);
        throw err;
      }
    }
  },
});

registerRoute(
  ({ request }) => request.method === 'POST',
  async ({ request }) => {
    let response: Response;
    try {
      response = await fetch(request.clone());
    } catch (err) {
      await queue.pushRequest({ request });
      return new Response(JSON.stringify({ queued: true, reason: 'network' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (response.status >= 500) {
      await queue.pushRequest({ request });
      return new Response(JSON.stringify({ queued: true, reason: '5xx' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return response;
  },
  'POST'
);

// React <-> SW messages
self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'replay-queue') {
    void queue.replayRequests();
  }
  if (event.data.type === 'queue-size') {
    void queue.size().then((size) => {
      event.source?.postMessage({ type: 'queue-size', size });
    });
  }
  if (event.data.type === 'clear-queue') {
    // workbox-background-sync@7.3.0 doesn't expose a `clear` API on Queue
    // (the spec's `queue._queueDb.clear(name)` references a method that
    // doesn't exist on either Queue or its internal QueueDb), so we drain
    // the queue via the public shiftRequest API instead.
    void (async () => {
      while (await queue.shiftRequest()) {
        /* discard entry */
      }
      event.source?.postMessage({ type: 'queue-cleared' });
    })();
  }
});
