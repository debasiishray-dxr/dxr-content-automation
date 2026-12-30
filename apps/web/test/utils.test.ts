import { describe, expect, it } from 'vitest';
import { cn, formatActionLabel, formatDateTime } from '../src/lib/utils';

describe('web utility helpers', () => {
  it('joins truthy class names', () => {
    expect(cn('px-4', false, null, undefined, 'py-2')).toBe('px-4 py-2');
  });

  it('formats audit action identifiers into readable labels', () => {
    expect(formatActionLabel('AUTH_LOGIN_SUCCESS')).toBe('Auth Login Success');
    expect(formatActionLabel('BRAND_PROFILE_UPDATED')).toBe('Brand Profile Updated');
  });

  it('handles missing or invalid dates cleanly', () => {
    expect(formatDateTime(null)).toBe('Never');
    expect(formatDateTime('not-a-date')).toBe('Invalid date');
    expect(formatDateTime('2026-12-30T10:00:00.000Z')).toContain('2026');
  });
});
