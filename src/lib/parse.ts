import type { RecordingInfo } from '@/types';

const sanitizeEndpoint = (input: string): string => {
  let value = input.trim();
  if (value.startsWith('<') && value.endsWith('>')) {
    value = value.slice(1, -1);
  }
  return value;
};

export function parseJson(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function parseRecordingInfo(value: Record<string, unknown>): RecordingInfo | null {
  const orderNo = `${value.orderNo ?? ''}`.trim();
  const locationCode = `${value.locationCode ?? ''}`.trim();
  const recordingNo = Number(value.recordingNo);
  if (!orderNo || !locationCode || Number.isNaN(recordingNo)) {
    return null;
  }
  return {
    orderNo,
    recordingNo: Math.trunc(recordingNo),
    locationCode,
  };
}

export type ParsedQr =
  | { kind: 'api'; apiEndpoint: string }
  | { kind: 'info'; info: RecordingInfo };

export function parseQr(text: string): ParsedQr | null {
  const obj = parseJson(text);
  if (!obj) return null;
  if (typeof obj.apiEndpoint === 'string') {
    return { kind: 'api', apiEndpoint: sanitizeEndpoint(obj.apiEndpoint) };
  }
  const info = parseRecordingInfo(obj);
  if (info) return { kind: 'info', info };
  return null;
}
