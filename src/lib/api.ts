import { uuidv4 } from '@/lib/uuid';

export type SubmitResult =
  | { kind: 'sent'; status: number; body: string }
  | { kind: 'queued'; reason: 'network' | '5xx' };

function swAvailable(): boolean {
  return typeof navigator !== 'undefined' && navigator.serviceWorker !== undefined;
}

export async function submit(
  url: string,
  payload: Record<string, unknown>,
  bearerToken: string | null
): Promise<SubmitResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-ms-client-tracking-id': uuidv4(),
  };
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

  let resp: Response;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (swAvailable()) throw err; // SW would have intercepted; let it surface
    return { kind: 'queued', reason: 'network' };
  }

  if (resp.status === 202) {
    let parsed: { queued?: boolean; reason?: 'network' | '5xx' } = {};
    try {
      parsed = (await resp.json()) as typeof parsed;
    } catch {
      /* not JSON */
    }
    if (parsed.queued) {
      return { kind: 'queued', reason: parsed.reason ?? 'network' };
    }
  }

  const body = await resp.text();
  return { kind: 'sent', status: resp.status, body };
}
