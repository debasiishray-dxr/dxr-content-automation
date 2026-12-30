import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12; // NIST SP 800-38D recommended 96-bit IV for GCM
const AUTH_TAG_LENGTH_BYTES = 16;
const KEY_LENGTH_BYTES = 32;

export interface EncryptedTokenPayload {
  envelope: string;
  keyVersion: string;
}

/**
 * Pure AES-256-GCM envelope encryption helper prepared for Phase 2 social OAuth tokens.
 * Output format: "<keyVersion>:<ivBase64>:<authTagBase64>:<ciphertextBase64>"
 */
export function encryptSecret(
  plaintext: string,
  key: Buffer,
  keyVersion = 'v1',
): EncryptedTokenPayload {
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new Error('AES-256-GCM key must be exactly 32 bytes.');
  }
  if (!keyVersion || keyVersion.includes(':')) {
    throw new Error('Invalid encryption key version.');
  }

  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  // Bind key version as Additional Authenticated Data (AAD) to prevent version tampering.
  cipher.setAAD(Buffer.from(keyVersion, 'utf8'));

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    envelope: `${keyVersion}:${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`,
    keyVersion,
  };
}

export function decryptSecret(envelope: string, key: Buffer, expectedKeyVersion?: string): string {
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new Error('AES-256-GCM key must be exactly 32 bytes.');
  }

  const parts = envelope.split(':');
  if (parts.length !== 4) {
    throw new Error('Malformed encrypted token envelope.');
  }

  const [keyVersion, ivB64, authTagB64, ciphertextB64] = parts as [string, string, string, string];
  if (expectedKeyVersion && keyVersion !== expectedKeyVersion) {
    throw new Error(`Encryption key version mismatch (expected ${expectedKeyVersion}).`);
  }

  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(authTagB64, 'base64');
  const ciphertext = Buffer.from(ciphertextB64, 'base64');

  if (iv.length !== IV_LENGTH_BYTES || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error('Invalid IV or authentication tag length.');
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  decipher.setAAD(Buffer.from(keyVersion, 'utf8'));
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

@Injectable()
export class TokenEncryptionService {
  private readonly keyVersion: string;
  private readonly key: Buffer | null;

  constructor(configService: ConfigService<AppEnv, true>) {
    this.keyVersion = configService.get('TOKEN_ENCRYPTION_KEY_VERSION', { infer: true });
    const rawKey = configService.get('TOKEN_ENCRYPTION_KEY', { infer: true });
    this.key = rawKey ? Buffer.from(rawKey, 'base64') : null;
  }

  isConfigured(): boolean {
    return this.key !== null && this.key.length === KEY_LENGTH_BYTES;
  }

  getKeyVersion(): string {
    return this.keyVersion;
  }

  encrypt(plaintext: string): EncryptedTokenPayload {
    if (!this.key) {
      throw new Error('TOKEN_ENCRYPTION_KEY is not configured.');
    }
    return encryptSecret(plaintext, this.key, this.keyVersion);
  }

  decrypt(envelope: string): string {
    if (!this.key) {
      throw new Error('TOKEN_ENCRYPTION_KEY is not configured.');
    }
    return decryptSecret(envelope, this.key, this.keyVersion);
  }
}
