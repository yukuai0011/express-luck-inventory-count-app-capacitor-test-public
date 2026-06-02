import { describe, it, expect, beforeEach } from 'vitest';
import { getProfile, setProfile, clearProfile } from '@/lib/storage';
import type { Profile } from '@/types';

const sample: Profile = {
  apiEndpoint: 'https://example.com/api',
  bearerToken: 'tok-123',
  orderNo: '1234',
  recordingNo: 1,
  locationCode: 'FG HU',
};

describe('profile storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns null when nothing is stored', () => {
    expect(getProfile()).toBeNull();
  });

  it('round-trips a profile', () => {
    setProfile(sample);
    expect(getProfile()).toEqual(sample);
  });

  it('returns null when the stored JSON is corrupt', () => {
    localStorage.setItem('inventory_profile', 'not json');
    expect(getProfile()).toBeNull();
  });

  it('clearProfile removes the entry', () => {
    setProfile(sample);
    clearProfile();
    expect(getProfile()).toBeNull();
  });

  it('accepts a null bearerToken', () => {
    const noToken = { ...sample, bearerToken: null };
    setProfile(noToken);
    expect(getProfile()).toEqual(noToken);
  });
});
