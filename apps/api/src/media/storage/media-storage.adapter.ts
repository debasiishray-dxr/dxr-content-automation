export const MEDIA_STORAGE_ADAPTER = Symbol('MEDIA_STORAGE_ADAPTER');

export interface StorageReadOptions {
  start?: number;
  end?: number;
}

export interface StorageObjectStat {
  size: number;
}

/**
 * Storage abstraction designed so an S3-compatible adapter (e.g. R2, MinIO, AWS S3)
 * can be registered later without changing MediaService or API controllers.
 */
export interface MediaStorageAdapter {
  readonly driver: string;
  getStagingDir(): string;
  putFromFile(key: string, sourceFilePath: string): Promise<void>;
  openReadStream(key: string, options?: StorageReadOptions): Promise<NodeJS.ReadableStream>;
  stat(key: string): Promise<StorageObjectStat | null>;
  exists(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
}
