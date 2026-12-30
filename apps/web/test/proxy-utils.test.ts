import { describe, expect, it } from 'vitest';
import { buildProxyTargetUrl } from '../src/lib/proxy-utils';

describe('buildProxyTargetUrl', () => {
  const base = 'http://api:4000';

  it('builds valid /api/v1 URLs and preserves query strings', () => {
    const url = buildProxyTargetUrl(base, ['audit'], '?page=2&status=SUCCESS');
    expect(url?.toString()).toBe('http://api:4000/api/v1/audit?page=2&status=SUCCESS');

    const nested = buildProxyTargetUrl('http://localhost:4000/', ['auth', 'me'], '');
    expect(nested?.toString()).toBe('http://localhost:4000/api/v1/auth/me');
  });

  it('rejects path traversal and encoded escape attempts', () => {
    expect(buildProxyTargetUrl(base, [], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['..', 'docs'], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['%2e%2e', 'docs'], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['auth%2f..%2fdocs'], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['auth\\me'], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['auth\0me'], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['.'], '')).toBeNull();
    expect(buildProxyTargetUrl(base, ['%ZZ'], '')).toBeNull();
  });
});
