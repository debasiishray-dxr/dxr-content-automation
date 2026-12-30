import { createReadStream, createWriteStream, mkdirSync } from 'node:fs';
import { mkdir, rename, stat, unlink } from 'node:fs/promises';
import * as path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type {
  MediaStorageAdapter,
  StorageObjectStat,
  StorageReadOptions,
} from './media-storage.adapter';

const STORAGE_KEY_PATTERN = /^(image|video|audio)\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

export class LocalFilesystemStorageAdapter implements MediaStorageAdapter {
  readonly driver = 'local';
  private readonly rootDir: string;
  private readonly stagingDir: string;

  constructor(storageDir: string) {
    this.rootDir = path.resolve(storageDir);
    this.stagingDir = path.join(this.rootDir, '.tmp');
    mkdirSync(this.rootDir, { recursive: true, mode: 0o750 });
    mkdirSync(this.stagingDir, { recursive: true, mode: 0o750 });
  }

  getStagingDir(): string {
    return this.stagingDir;
  }

  /**
   * Validates storage key format and enforces strict containment within rootDir.
   */
  resolveSafePath(key: string): string {
    if (
      !key ||
      key.includes('\0') ||
      key.includes('\\') ||
      key.startsWith('/') ||
      !STORAGE_KEY_PATTERN.test(key)
    ) {
      throw new Error('Invalid media storage key.');
    }

    const resolved = path.resolve(this.rootDir, key);
    const rootWithSep = this.rootDir.endsWith(path.sep)
      ? this.rootDir
      : `${this.rootDir}${path.sep}`;

    if (!resolved.startsWith(rootWithSep)) {
      throw new Error('Storage key escapes configured storage directory.');
    }

    return resolved;
  }

  async putFromFile(key: string, sourceFilePath: string): Promise<void> {
    const destination = this.resolveSafePath(key);
    await mkdir(path.dirname(destination), { recursive: true, mode: 0o750 });

    try {
      await rename(sourceFilePath, destination);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EXDEV') {
        throw error;
      }
      await pipeline(
        createReadStream(sourceFilePath),
        createWriteStream(destination, { mode: 0o640 }),
      );
      await unlink(sourceFilePath).catch(() => undefined);
    }
  }

  async openReadStream(key: string, options?: StorageReadOptions): Promise<NodeJS.ReadableStream> {
    const filePath = this.resolveSafePath(key);
    return createReadStream(filePath, {
      start: options?.start,
      end: options?.end,
    });
  }

  async stat(key: string): Promise<StorageObjectStat | null> {
    const filePath = this.resolveSafePath(key);
    try {
      const info = await stat(filePath);
      if (!info.isFile()) return null;
      return { size: info.size };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    return (await this.stat(key)) !== null;
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    try {
      await unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }
}
