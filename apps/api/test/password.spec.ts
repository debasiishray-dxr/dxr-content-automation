import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/common/password';
import { generateSessionToken, hashSessionToken } from '../src/common/session-token';

describe('password and session token security helpers', () => {
  it('hashes passwords with Argon2id and verifies matching/non-matching values', async () => {
    const plain = 'Sup3r-Str0ng-DXR-Passphrase!';
    const hash = await hashPassword(plain);

    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain(plain);
    expect(await verifyPassword(hash, plain)).toBe(true);
    expect(await verifyPassword(hash, 'wrong-password')).toBe(false);
    expect(await verifyPassword('corrupted-hash', plain)).toBe(false);
  });

  it('generates high-entropy session tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();

    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(hashSessionToken(t1)).toHaveLength(64);
    expect(hashSessionToken(t1)).not.toBe(t1);
    expect(hashSessionToken(t1)).toBe(hashSessionToken(t1));
  });
});
