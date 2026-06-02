import type { Profile } from '@/types';

const STORAGE_PROFILE = 'inventory_profile';

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function getProfile(): Profile | null {
  const raw = safeGet(STORAGE_PROFILE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Profile;
  } catch {
    return null;
  }
}

export function setProfile(profile: Profile): boolean {
  return safeSet(STORAGE_PROFILE, JSON.stringify(profile));
}

export function clearProfile(): void {
  safeRemove(STORAGE_PROFILE);
}
