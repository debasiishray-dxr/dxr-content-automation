# Media Storage Architecture — DXR SocialFlow AI

## Overview

Phase 3 implements a secure, local-first media management engine using a clean storage abstraction (`MediaStorageAdapter`) so an S3-compatible provider (e.g., Cloudflare R2, MinIO, AWS S3) can be swapped in later without changing API controllers or business logic.

## Storage Interface

Defined in `apps/api/src/media/storage/media-storage.adapter.ts`:

- `getStagingDir()`: Returns the staging directory used by Multer `diskStorage` so uploads stream straight to disk (never buffered in RAM).
- `putFromFile(key, sourceFilePath)`: Moves (or stream-copies across filesystems on `EXDEV`) a validated staged file to its permanent storage key.
- `openReadStream(key, { start?, end? })`: Streams file bytes with HTTP Range support for smooth `<video>` and `<audio>` playback/scrubbing.
- `stat(key)` / `exists(key)`: Metadata checks.
- `delete(key)`: Idempotent cleanup (ignores `ENOENT`).

## Local Filesystem Adapter (Development)

- Configured via `MEDIA_STORAGE_DIR` (defaults to `./var/media-storage`, ignored by Git and outside `apps/web/public`).
- Unpredictable UUID storage keys: `<category>/<yyyy>/<mm>/<uuid>.<ext>`.
- Strict regex + `path.resolve()` containment guarantees keys can never traverse outside `MEDIA_STORAGE_DIR`.
- Local filesystem paths and `storageKey` values are **never** returned by API endpoints or logged in audit entries.

## Supported Formats & Per-Category Size Limits

All uploads are validated by **binary magic-byte signatures** (never filename extension or client `Content-Type` alone). Executables (`MZ`, ELF, `#!`), SVG/HTML/XML, PDF, ZIP/JAR, and double-extension filenames (e.g., `photo.php.png`) are rejected.

| Category | Formats                       | Max File Size | Metadata Extracted                                                        |
| -------- | ----------------------------- | ------------- | ------------------------------------------------------------------------- |
| `IMAGE`  | JPEG, PNG, WebP, GIF          | 20 MiB        | Binary header `width` & `height`                                          |
| `AUDIO`  | MP3, WAV, M4A, AAC, OGG, FLAC | 50 MiB        | Detected format (`durationSeconds` deferred to FFmpeg phase)              |
| `VIDEO`  | MP4, WebM, MOV                | 100 MiB       | Detected format (`durationSeconds` / thumbnails deferred to FFmpeg phase) |

## Duplicate Detection

Each staged upload is stream-hashed with SHA-256 (`crypto.createHash('sha256')`) and checked against `media_assets.sha256_hash` (`UNIQUE`). Duplicate uploads return `409 Conflict` with the existing `duplicateAsset` summary, and the staged temp file is deleted.

## Future S3-Compatible Adapter

To add S3-compatible storage in a later phase, implement `MediaStorageAdapter` (e.g., `S3MediaStorageAdapter` using streaming `PutObject`/`GetObject` with `Range`) and switch the provider factory inside `apps/api/src/media/media.module.ts` based on `MEDIA_STORAGE_DRIVER`.
