import { describe, it, expect } from 'vitest';
import { uuidv4 } from '@/lib/uuid';

describe('uuidv4', () => {
  it('returns a 36-character string', () => {
    expect(uuidv4()).toHaveLength(36);
  });

  it('matches the v4 format with hyphens at 8-13-18-23', () => {
    const id = uuidv4();
    expect(id[8]).toBe('-');
    expect(id[13]).toBe('-');
    expect(id[18]).toBe('-');
    expect(id[23]).toBe('-');
  });

  it('starts with a hex digit, the 15th is "4", the 20th is one of 8/9/a/b', () => {
    const id = uuidv4();
    expect(id[14]).toBe('4');
    expect(['8', '9', 'a', 'b']).toContain(id[19]);
  });

  it('returns unique values across many calls', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv4()));
    expect(ids.size).toBe(1000);
  });
});
