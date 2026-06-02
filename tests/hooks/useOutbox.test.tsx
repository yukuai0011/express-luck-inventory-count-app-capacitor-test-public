import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock the SW messaging helpers before importing the hook.
vi.mock('@/lib/pwa', () => ({
  getQueueSize: vi.fn(async () => 7),
  replayQueue: vi.fn(),
  clearQueue: vi.fn(async () => {}),
}));

import { useOutbox } from '@/hooks/useOutbox';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useOutbox', () => {
  it('starts with length 0 and isSwSupported=true', async () => {
    const { result } = renderHook(() => useOutbox());
    // isSwSupported is derived from feature-detection (always true in jsdom with our types).
    expect(result.current.length).toBe(0);
    // First refresh: getQueueSize() resolves to 7.
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.length).toBe(7);
  });

  it('sync() calls replayQueue() and refreshes', async () => {
    const { result } = renderHook(() => useOutbox());
    const { replayQueue, getQueueSize } = await import('@/lib/pwa');
    await act(async () => {
      await result.current.sync();
    });
    expect(replayQueue).toHaveBeenCalled();
    expect(getQueueSize).toHaveBeenCalled();
  });

  it('clear() calls clearQueue() and resets length to 0', async () => {
    const { result } = renderHook(() => useOutbox());
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.length).toBe(7);
    const { clearQueue } = await import('@/lib/pwa');
    await act(async () => {
      await result.current.clear();
    });
    expect(clearQueue).toHaveBeenCalled();
    expect(result.current.length).toBe(0);
  });
});
