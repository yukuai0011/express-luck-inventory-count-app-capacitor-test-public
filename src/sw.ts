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
  const reply = (payload: unknown) => {
    if (event.ports[0]) event.ports[0].postMessage(payload);
    else event.source?.postMessage(payload);
  };
  if (event.data.type === 'replay-queue') {
    void queue.replayRequests();
    return;
  }
  if (event.data.type === 'queue-size') {
    void queue.size().then((size) => reply({ type: 'queue-size', size }));
    return;
  }
  if (event.data.type === 'clear-queue') {
    // workbox-background-sync@7.3.0 has no public clear-by-name API.
    // Drain via the public shiftRequest() loop.
    (async () => {
      while (await queue.shiftRequest()) {
        /* discard */
      }
      reply({ type: 'queue-cleared' });
    })();
    return;
  }
});
