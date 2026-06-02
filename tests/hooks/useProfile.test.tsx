import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useProfile } from '@/hooks/useProfile';

beforeEach(() => {
  localStorage.clear();
});

describe('useProfile', () => {
  it('starts with no profile and no scans', () => {
    const { result } = renderHook(() => useProfile());
    expect(result.current.profile).toBeNull();
    expect(result.current.scannedApi).toBeNull();
    expect(result.current.scannedInfo).toBeNull();
    expect(result.current.hasBothScans).toBe(false);
  });

  it('records an api scan', () => {
    const { result } = renderHook(() => useProfile());
    act(() => result.current.setScannedApi('https://example.com'));
    expect(result.current.scannedApi).toBe('https://example.com');
    expect(result.current.hasBothScans).toBe(false);
  });

  it('records an info scan', () => {
    const { result } = renderHook(() => useProfile());
    act(() =>
      result.current.setScannedInfo({ orderNo: '1234', recordingNo: 1, locationCode: 'A' })
    );
    expect(result.current.scannedInfo).toEqual({ orderNo: '1234', recordingNo: 1, locationCode: 'A' });
    expect(result.current.hasBothScans).toBe(false);
  });

  it('hasBothScans is true when both are set', () => {
    const { result } = renderHook(() => useProfile());
    act(() => {
      result.current.setScannedApi('https://example.com');
      result.current.setScannedInfo({ orderNo: '1234', recordingNo: 1, locationCode: 'A' });
    });
    expect(result.current.hasBothScans).toBe(true);
  });

  it('save() persists the profile and reload returns it', async () => {
    const { result } = renderHook(() => useProfile());
    act(() => {
      result.current.setScannedApi('https://example.com');
      result.current.setScannedInfo({ orderNo: '1234', recordingNo: 1, locationCode: 'A' });
      result.current.setBearerToken('tok');
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.profile).toEqual({
      apiEndpoint: 'https://example.com',
      bearerToken: 'tok',
      orderNo: '1234',
      recordingNo: 1,
      locationCode: 'A',
    });
    expect(localStorage.getItem('inventory_profile')).toBeTruthy();
  });

  it('save() treats empty bearer token as null', async () => {
    const { result } = renderHook(() => useProfile());
    act(() => {
      result.current.setScannedApi('https://example.com');
      result.current.setScannedInfo({ orderNo: '1234', recordingNo: 1, locationCode: 'A' });
      result.current.setBearerToken('   ');
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.profile?.bearerToken).toBeNull();
  });

  it('clearSaved() removes the profile', async () => {
    const { result } = renderHook(() => useProfile());
    act(() => {
      result.current.setScannedApi('https://example.com');
      result.current.setScannedInfo({ orderNo: '1234', recordingNo: 1, locationCode: 'A' });
    });
    await act(async () => {
      await result.current.save();
    });
    await act(async () => {
      await result.current.clearSaved();
    });
    expect(result.current.profile).toBeNull();
  });
});
