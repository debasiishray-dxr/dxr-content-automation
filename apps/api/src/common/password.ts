import argon2 from 'argon2';

/**
 * Argon2id parameters following OWASP Password Storage Cheat Sheet guidance.
 * (64 MiB memory, 3 iterations, parallelism 1)
 */
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
} as const;

let dummyHashPromise: Promise<string> | null = null;

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * Executes an Argon2id verification against a cached dummy hash so login
 * responses take comparable time when an email does not exist.
 */
export async function verifyDummyPassword(plainPassword: string): Promise<void> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('dxr-socialflow-timing-equalizer-dummy-value');
  }
  const dummyHash = await dummyHashPromise;
  await verifyPassword(dummyHash, plainPassword);
}
