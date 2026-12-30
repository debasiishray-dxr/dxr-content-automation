import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret } from '../src/common/token-encryption.service';

describe('AES-256-GCM token encryption', () => {
  const key = randomBytes(32);

  it('encrypts and decrypts secrets round-trip with unique IVs per call', () => {
    const secret = 'ya29.mock-oauth-access-token-value';
    const first = encryptSecret(secret, key, 'v1');
    const second = encryptSecret(secret, key, 'v1');

    expect(first.envelope).not.toBe(second.envelope);
    expect(first.envelope.startsWith('v1:')).toBe(true);
    expect(first.envelope).not.toContain(secret);

    expect(decryptSecret(first.envelope, key, 'v1')).toBe(secret);
    expect(decryptSecret(second.envelope, key, 'v1')).toBe(secret);
  });

  it('fails closed on ciphertext tampering or wrong key', () => {
    const { envelope } = encryptSecret('secret-token', key, 'v1');
    const parts = envelope.split(':');
    const cipherBuf = Buffer.from(parts[3]!, 'base64');
    cipherBuf[0] = cipherBuf[0]! ^ 0xff;
    parts[3] = cipherBuf.toString('base64');

    expect(() => decryptSecret(parts.join(':'), key, 'v1')).toThrow();
    expect(() => decryptSecret(envelope, randomBytes(32), 'v1')).toThrow();
    expect(() => decryptSecret(envelope, key, 'v2')).toThrow();
  });

  it('rejects non-256-bit keys and malformed envelopes', () => {
    expect(() => encryptSecret('hello', randomBytes(16), 'v1')).toThrow();
    expect(() => decryptSecret('not-an-envelope', key, 'v1')).toThrow();
  });
});
