import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { submit } from '@/lib/api';

const originalFetch = globalThis.fetch;

beforeEach(() => {
  // Register a minimal service worker shim so submit() thinks SW is in play.
  // The SW intercepts POSTs in production; in tests we mock fetch directly.
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('submit', () => {
  it('returns kind="sent" on 200 with the response body', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response('"ok"', { status: 200, headers: { 'content-type': 'application/json' } })
    ) as unknown as typeof fetch;
    const result = await submit('https://example.com/api', { foo: 1 }, 'tok');
    expect(result.kind).toBe('sent');
    if (result.kind === 'sent') expect(result.status).toBe(200);
  });

  it('treats SW-queued 202 with queued:true as kind="queued"', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ queued: true, reason: 'network' }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      })
    ) as unknown as typeof fetch;
    const result = await submit('https://example.com/api', { foo: 1 }, null);
    expect(result.kind).toBe('queued');
    if (result.kind === 'queued') expect(result.reason).toBe('network');
  });

  it('treats a thrown fetch (no SW) as kind="queued" reason:"network"', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error('network');
    }) as unknown as typeof fetch;
    // Pretend SW is unavailable by setting navigator.serviceWorker = undefined.
    Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true });
    const result = await submit('https://example.com/api', { foo: 1 }, null);
    expect(result.kind).toBe('queued');
    if (result.kind === 'queued') expect(result.reason).toBe('network');
    Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true });
  });

  it('passes through 4xx responses as kind="sent"', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response('unauthorized', { status: 401 })
    ) as unknown as typeof fetch;
    const result = await submit('https://example.com/api', { foo: 1 }, 'bad');
    expect(result.kind).toBe('sent');
    if (result.kind === 'sent') expect(result.status).toBe(401);
  });

  it('includes a v4 uuid in x-ms-client-tracking-id', async () => {
    let capturedHeaders: Record<string, string> = {};
    globalThis.fetch = vi.fn(async (_url, init) => {
      const h = (init?.headers ?? {}) as Record<string, string>;
      capturedHeaders = h;
      return new Response('"ok"', { status: 200 });
    }) as unknown as typeof fetch;
    await submit('https://example.com/api', { foo: 1 }, 'tok');
    expect(capturedHeaders['x-ms-client-tracking-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it('includes Bearer authorization when token is provided', async () => {
    let capturedHeaders: Record<string, string> = {};
    globalThis.fetch = vi.fn(async (_url, init) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response('"ok"', { status: 200 });
    }) as unknown as typeof fetch;
    await submit('https://example.com/api', { foo: 1 }, 'tok');
    expect(capturedHeaders['Authorization']).toBe('Bearer tok');
  });

  it('omits Authorization when token is null/empty', async () => {
    let capturedHeaders: Record<string, string> = {};
    globalThis.fetch = vi.fn(async (_url, init) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response('"ok"', { status: 200 });
    }) as unknown as typeof fetch;
    await submit('https://example.com/api', { foo: 1 }, null);
    expect(capturedHeaders['Authorization']).toBeUndefined();
  });
});
