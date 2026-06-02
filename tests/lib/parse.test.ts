import { describe, it, expect } from 'vitest';
import { parseJson, parseRecordingInfo, parseQr } from '@/lib/parse';

describe('parseJson', () => {
  it('returns null for non-JSON', () => {
    expect(parseJson('hello')).toBeNull();
  });
  it('parses valid JSON', () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  });
});

describe('parseRecordingInfo', () => {
  it('extracts a valid recording info', () => {
    expect(parseRecordingInfo({ orderNo: '1234', recordingNo: 1, locationCode: 'FG HU' })).toEqual({
      orderNo: '1234',
      recordingNo: 1,
      locationCode: 'FG HU',
    });
  });
  it('coerces numeric strings and strips whitespace', () => {
    expect(parseRecordingInfo({ orderNo: ' 1234 ', recordingNo: '5', locationCode: ' FG HU ' })).toEqual({
      orderNo: '1234',
      recordingNo: 5,
      locationCode: 'FG HU',
    });
  });
  it('rejects missing fields', () => {
    expect(parseRecordingInfo({ orderNo: '1234', recordingNo: 1 })).toBeNull();
    expect(parseRecordingInfo({ orderNo: '1234', recordingNo: 'x', locationCode: 'A' })).toBeNull();
  });
  it('truncates non-integer recordingNo', () => {
    expect(parseRecordingInfo({ orderNo: '1234', recordingNo: 1.9, locationCode: 'A' })).toEqual({
      orderNo: '1234',
      recordingNo: 1,
      locationCode: 'A',
    });
  });
});

describe('parseQr', () => {
  it('returns the api endpoint when given an apiEndpoint object', () => {
    expect(parseQr('{"apiEndpoint":"https://example.com"}')).toEqual({
      kind: 'api',
      apiEndpoint: 'https://example.com',
    });
  });
  it('strips surrounding angle brackets from the endpoint', () => {
    expect(parseQr('{"apiEndpoint":"<https://example.com>"}')).toEqual({
      kind: 'api',
      apiEndpoint: 'https://example.com',
    });
  });
  it('returns recording info when given a recording object', () => {
    expect(parseQr('{"orderNo":"1234","recordingNo":1,"locationCode":"FG HU"}')).toEqual({
      kind: 'info',
      info: { orderNo: '1234', recordingNo: 1, locationCode: 'FG HU' },
    });
  });
  it('returns null for malformed input', () => {
    expect(parseQr('hello')).toBeNull();
    expect(parseQr('{"foo":1}')).toBeNull();
  });
});
