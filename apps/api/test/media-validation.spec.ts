import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildContentDispositionFilename,
  buildStorageKey,
  computeFileSha256,
  detectMediaFormat,
  hasDangerousExtension,
  parseByteRange,
  parseImageDimensions,
  sanitizeOriginalFilename,
} from '../src/media/media-validation';
import { LocalFilesystemStorageAdapter } from '../src/media/storage/local-filesystem-storage.adapter';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mUAAAAASUVORK5CYII=',
  'base64',
);

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('media-validation security & format detection', () => {
  it('detects all supported image, video, and audio magic-byte signatures', () => {
    expect(detectMediaFormat(PNG_1X1)?.mimeType).toBe('image/png');
    expect(detectMediaFormat(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]))?.mimeType).toBe(
      'image/jpeg',
    );
    expect(detectMediaFormat(Buffer.from('RIFF\x24\x00\x00\x00WEBP'))?.mimeType).toBe('image/webp');
    expect(detectMediaFormat(Buffer.from('GIF89a\x01\x00\x01\x00'))?.mimeType).toBe('image/gif');

    expect(
      detectMediaFormat(Buffer.from('\x00\x00\x00\x18ftypisom\x00\x00\x02\x00'))?.mimeType,
    ).toBe('video/mp4');
    expect(
      detectMediaFormat(Buffer.from('\x00\x00\x00\x18ftypqt  \x00\x00\x00\x00'))?.mimeType,
    ).toBe('video/quicktime');
    const webm = Buffer.alloc(40);
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3]).copy(webm, 0);
    webm.write('webm', 24, 'ascii');
    expect(detectMediaFormat(webm)?.mimeType).toBe('video/webm');

    expect(detectMediaFormat(Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00'))?.mimeType).toBe(
      'audio/mpeg',
    );
    expect(detectMediaFormat(Buffer.from('RIFF\x24\x00\x00\x00WAVE'))?.mimeType).toBe('audio/wav');
    expect(
      detectMediaFormat(Buffer.from('\x00\x00\x00\x18ftypM4A \x00\x00\x00\x00'))?.mimeType,
    ).toBe('audio/mp4');
    expect(detectMediaFormat(Buffer.from([0xff, 0xf1, 0x50, 0x80]))?.mimeType).toBe('audio/aac');
    expect(detectMediaFormat(Buffer.from('OggS\x00\x02\x00\x00'))?.mimeType).toBe('audio/ogg');
    expect(detectMediaFormat(Buffer.from('fLaC\x00\x00\x00\x22'))?.mimeType).toBe('audio/flac');
  });

  it('rejects executables, scripts, SVG, HTML, PDF, and archives even with media extensions', () => {
    expect(detectMediaFormat(Buffer.from('MZ\x90\x00\x03\x00'))).toBeNull();
    expect(detectMediaFormat(Buffer.from('\x7fELF\x02\x01\x01\x00'))).toBeNull();
    expect(detectMediaFormat(Buffer.from('#!/bin/sh\nrm -rf /'))).toBeNull();
    expect(
      detectMediaFormat(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')),
    ).toBeNull();
    expect(detectMediaFormat(Buffer.from('<?xml version="1.0"?><svg/>'))).toBeNull();
    expect(detectMediaFormat(Buffer.from('<html><script>alert(1)</script></html>'))).toBeNull();
    expect(detectMediaFormat(Buffer.from('%PDF-1.7'))).toBeNull();
    expect(detectMediaFormat(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]))).toBeNull();
  });

  it('sanitizes malicious filenames and detects dangerous/double extensions', () => {
    expect(sanitizeOriginalFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeOriginalFilename('..\\..\\evil\0name.png')).toBe('evilname.png');
    expect(sanitizeOriginalFilename('..')).toBe('upload');
    expect(hasDangerousExtension('shell.php')).toBe(true);
    expect(hasDangerousExtension('image.php.jpg')).toBe(true);
    expect(hasDangerousExtension('vector.svg')).toBe(true);
    expect(hasDangerousExtension('clip.exe.mp4')).toBe(true);
    expect(hasDangerousExtension('studio-cover.v2.png')).toBe(false);

    const disposition = buildContentDispositionFilename('bad"\r\nX-Injected: 1.png');
    expect(disposition).not.toContain('\r');
    expect(disposition).not.toContain('\n');
  });

  it('parses PNG dimensions and computes SHA-256 without native libraries', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'dxr-media-test-'));
    tempDirs.push(dir);
    const pngPath = path.join(dir, 'pixel.png');
    await writeFile(pngPath, PNG_1X1);

    const dims = await parseImageDimensions(pngPath, 'image/png');
    expect(dims).toEqual({ width: 1, height: 1 });
    const hash = await computeFileSha256(pngPath);
    expect(hash).toHaveLength(64);
  });

  it('parses valid HTTP byte ranges and rejects out-of-bounds ranges', () => {
    expect(parseByteRange('bytes=0-99', 1000)).toEqual({ start: 0, end: 99 });
    expect(parseByteRange('bytes=500-', 1000)).toEqual({ start: 500, end: 999 });
    expect(parseByteRange('bytes=-100', 1000)).toEqual({ start: 900, end: 999 });
    expect(parseByteRange('bytes=1200-1300', 1000)).toBeNull();
    expect(parseByteRange('bytes=500-100', 1000)).toBeNull();
    expect(parseByteRange('items=0-10', 1000)).toBeNull();
  });
});

describe('LocalFilesystemStorageAdapter path safety & lifecycle', () => {
  it('stores, stats, streams ranges, and deletes files cleanly', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'dxr-store-'));
    const srcDir = await mkdtemp(path.join(os.tmpdir(), 'dxr-src-'));
    tempDirs.push(root, srcDir);

    const adapter = new LocalFilesystemStorageAdapter(root);
    const srcFile = path.join(srcDir, 'sample.png');
    await writeFile(srcFile, PNG_1X1);

    const key = buildStorageKey('IMAGE', 'png');
    await adapter.putFromFile(key, srcFile);
    expect(await adapter.exists(key)).toBe(true);
    expect((await adapter.stat(key))?.size).toBe(PNG_1X1.length);

    const stream = await adapter.openReadStream(key, { start: 0, end: 7 });
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(chunk as Buffer);
    }
    expect(Buffer.concat(chunks).equals(PNG_1X1.subarray(0, 8))).toBe(true);

    await adapter.delete(key);
    expect(await adapter.exists(key)).toBe(false);
    // Idempotent delete
    await expect(adapter.delete(key)).resolves.toBeUndefined();
  });

  it('rejects path traversal and malformed storage keys', () => {
    const root = path.join(os.tmpdir(), 'dxr-store-guard');
    const adapter = new LocalFilesystemStorageAdapter(root);
    tempDirs.push(root);

    expect(() => adapter.resolveSafePath('../secret.txt')).toThrow();
    expect(() => adapter.resolveSafePath('image/2026/12/../../secret.png')).toThrow();
    expect(() => adapter.resolveSafePath('/etc/passwd')).toThrow();
    expect(() => adapter.resolveSafePath('image/2026/12/not-a-uuid.png')).toThrow();
  });
});
