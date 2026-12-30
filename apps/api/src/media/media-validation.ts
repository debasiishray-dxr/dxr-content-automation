import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import * as path from 'node:path';
import type { MediaCategory } from '@dxr/shared';

export interface DetectedFormat {
  mimeType: string;
  category: MediaCategory;
  extension: string;
  label: string;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface ByteRange {
  start: number;
  end: number;
}

const DANGEROUS_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.ps1',
  '.php',
  '.phtml',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.xml',
  '.jar',
  '.msi',
  '.scr',
  '.com',
  '.py',
  '.rb',
  '.pl',
]);

const MIME_ALIASES: Readonly<Record<string, string>> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/x-m4a': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/x-mpeg': 'audio/mpeg',
  'audio/x-flac': 'audio/flac',
  'video/x-m4v': 'video/mp4',
  'application/ogg': 'audio/ogg',
};

const MP4_BRANDS = new Set([
  'isom',
  'iso2',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'avc1',
  'av01',
  'hev1',
  'hvc1',
  'dash',
  'M4V ',
  'MSNV',
  'f4v ',
]);

const M4A_BRANDS = new Set(['M4A ', 'M4B ', 'M4P ']);

export function normalizeClaimedMime(mimeType: string | undefined): string {
  if (!mimeType) return '';
  const cleaned = (mimeType.split(';')[0] ?? '').trim().toLowerCase();
  return MIME_ALIASES[cleaned] ?? cleaned;
}

export function sanitizeOriginalFilename(rawName: string | undefined): string {
  const base = path.basename((rawName ?? 'upload').replace(/\\/g, '/'));
  // Strip control characters, null bytes, and Unicode bidirectional override controls.
  const withoutControls = Array.from(base)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      if (code < 0x20 || code === 0x7f) return false;
      if (code >= 0x202a && code <= 0x202e) return false;
      if (code >= 0x2066 && code <= 0x2069) return false;
      return true;
    })
    .join('');
  const cleaned = withoutControls.replace(/\s+/g, ' ').trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'upload';
  }
  return cleaned.slice(0, 200);
}

export function hasDangerousExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  const ext = path.extname(lower);
  if (DANGEROUS_EXTENSIONS.has(ext)) {
    return true;
  }
  // Guard against double-extension tricks like "photo.php.jpg" or "clip.exe.mp4".
  const segments = lower.split('.');
  if (segments.length > 2) {
    for (let i = 1; i < segments.length - 1; i += 1) {
      if (DANGEROUS_EXTENSIONS.has(`.${segments[i]}`)) {
        return true;
      }
    }
  }
  return false;
}

export function buildStorageKey(
  category: MediaCategory,
  extension: string,
  now = new Date(),
): string {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const safeExt = extension.replace(/^\./, '').toLowerCase();
  return `${category.toLowerCase()}/${year}/${month}/${randomUUID()}.${safeExt}`;
}

export function buildContentDispositionFilename(filename: string): string {
  const safe = sanitizeOriginalFilename(filename).replace(/["\\]/g, '_');
  const asciiFallback = safe.replace(/[^\x20-\x7e]/g, '_');
  return `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

/**
 * Detects supported image, video, and audio formats strictly from binary magic bytes.
 * Returns null for unsupported, spoofed, executable, HTML, SVG, PDF, or archive payloads.
 */
export function detectMediaFormat(header: Buffer): DetectedFormat | null {
  if (header.length < 4) {
    return null;
  }

  // --- Explicitly block common executable / active-content signatures ---
  if (header[0] === 0x4d && header[1] === 0x5a) return null; // PE/EXE/DLL "MZ"
  if (header[0] === 0x7f && header.subarray(1, 4).toString('ascii') === 'ELF') return null; // ELF
  if (header[0] === 0x23 && header[1] === 0x21) return null; // Shebang "#!"
  if (header.subarray(0, 4).toString('ascii') === '%PDF') return null; // PDF
  if (header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04) {
    return null; // ZIP/JAR/DOCX
  }

  const leadingText = header
    .subarray(0, Math.min(header.length, 64))
    .toString('utf8')
    .trimStart()
    .toLowerCase();
  if (
    leadingText.startsWith('<svg') ||
    leadingText.startsWith('<?xml') ||
    leadingText.startsWith('<!doctype') ||
    leadingText.startsWith('<html') ||
    leadingText.startsWith('<script')
  ) {
    return null;
  }

  // --- Images ---
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { mimeType: 'image/jpeg', category: 'IMAGE', extension: 'jpg', label: 'JPEG' };
  }
  if (
    header.length >= 8 &&
    header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { mimeType: 'image/png', category: 'IMAGE', extension: 'png', label: 'PNG' };
  }
  if (header.length >= 12) {
    const riff = header.subarray(0, 4).toString('ascii');
    const type = header.subarray(8, 12).toString('ascii');
    if (riff === 'RIFF' && type === 'WEBP') {
      return { mimeType: 'image/webp', category: 'IMAGE', extension: 'webp', label: 'WebP' };
    }
    if (riff === 'RIFF' && type === 'WAVE') {
      return { mimeType: 'audio/wav', category: 'AUDIO', extension: 'wav', label: 'WAV' };
    }
  }
  if (header.length >= 6) {
    const gifSig = header.subarray(0, 6).toString('ascii');
    if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
      return { mimeType: 'image/gif', category: 'IMAGE', extension: 'gif', label: 'GIF' };
    }
  }

  // --- ISO Base Media File Format (MP4, MOV, M4A) ---
  if (header.length >= 12 && header.subarray(4, 8).toString('ascii') === 'ftyp') {
    const majorBrand = header.subarray(8, 12).toString('ascii');
    if (majorBrand === 'qt  ') {
      return { mimeType: 'video/quicktime', category: 'VIDEO', extension: 'mov', label: 'MOV' };
    }
    if (M4A_BRANDS.has(majorBrand)) {
      return { mimeType: 'audio/mp4', category: 'AUDIO', extension: 'm4a', label: 'M4A' };
    }
    if (MP4_BRANDS.has(majorBrand)) {
      return { mimeType: 'video/mp4', category: 'VIDEO', extension: 'mp4', label: 'MP4' };
    }
    // Check compatible brands if major brand is generic/unknown.
    if (header.length >= 16) {
      const boxSize = Math.min(header.readUInt32BE(0), header.length);
      for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
        const brand = header.subarray(offset, offset + 4).toString('ascii');
        if (brand === 'qt  ') {
          return { mimeType: 'video/quicktime', category: 'VIDEO', extension: 'mov', label: 'MOV' };
        }
        if (M4A_BRANDS.has(brand)) {
          return { mimeType: 'audio/mp4', category: 'AUDIO', extension: 'm4a', label: 'M4A' };
        }
        if (MP4_BRANDS.has(brand)) {
          return { mimeType: 'video/mp4', category: 'VIDEO', extension: 'mp4', label: 'MP4' };
        }
      }
    }
  }

  // Legacy QuickTime atom headers (moov, wide, free)
  if (header.length >= 8) {
    const atom = header.subarray(4, 8).toString('ascii');
    if (atom === 'moov' || atom === 'wide') {
      return { mimeType: 'video/quicktime', category: 'VIDEO', extension: 'mov', label: 'MOV' };
    }
  }

  // --- WebM (EBML) ---
  if (
    header.length >= 4 &&
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    const ebmlSlice = header
      .subarray(0, Math.min(header.length, 64))
      .toString('ascii')
      .toLowerCase();
    if (ebmlSlice.includes('webm')) {
      return { mimeType: 'video/webm', category: 'VIDEO', extension: 'webm', label: 'WebM' };
    }
  }

  // --- Audio formats ---
  if (header.subarray(0, 4).toString('ascii') === 'OggS') {
    return { mimeType: 'audio/ogg', category: 'AUDIO', extension: 'ogg', label: 'OGG' };
  }
  if (header.subarray(0, 4).toString('ascii') === 'fLaC') {
    return { mimeType: 'audio/flac', category: 'AUDIO', extension: 'flac', label: 'FLAC' };
  }
  if (header.subarray(0, 3).toString('ascii') === 'ID3') {
    return { mimeType: 'audio/mpeg', category: 'AUDIO', extension: 'mp3', label: 'MP3' };
  }
  if (header.subarray(0, 4).toString('ascii') === 'ADIF') {
    return { mimeType: 'audio/aac', category: 'AUDIO', extension: 'aac', label: 'AAC' };
  }

  // ADTS AAC frame sync (layer bits == 00) vs MPEG audio (layer bits != 00)
  const b0 = header[0]!;
  const b1 = header[1]!;
  if (b0 === 0xff && (b1 & 0xf6) === 0xf0) {
    return { mimeType: 'audio/aac', category: 'AUDIO', extension: 'aac', label: 'AAC' };
  }
  if (b0 === 0xff && (b1 & 0xe0) === 0xe0 && (b1 & 0x06) !== 0x00) {
    const b2 = header[2]!;
    if ((b2 & 0xf0) !== 0xf0 && (b2 & 0x0c) !== 0x0c) {
      return { mimeType: 'audio/mpeg', category: 'AUDIO', extension: 'mp3', label: 'MP3' };
    }
  }

  return null;
}

export async function readFileHeader(filePath: string, length = 128): Promise<Buffer> {
  const handle = await open(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

export async function computeFileSha256(filePath: string): Promise<string> {
  const hash = createHash('sha256');
  const stream = createReadStream(filePath);
  for await (const chunk of stream) {
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

function parsePngDimensions(buf: Buffer): ImageDimensions | null {
  if (buf.length < 24 || buf.subarray(12, 16).toString('ascii') !== 'IHDR') {
    return null;
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return width > 0 && height > 0 ? { width, height } : null;
}

function parseGifDimensions(buf: Buffer): ImageDimensions | null {
  if (buf.length < 10) return null;
  const width = buf.readUInt16LE(6);
  const height = buf.readUInt16LE(8);
  return width > 0 && height > 0 ? { width, height } : null;
}

function parseWebpDimensions(buf: Buffer): ImageDimensions | null {
  if (buf.length < 30) return null;
  const chunkType = buf.subarray(12, 16).toString('ascii');
  if (chunkType === 'VP8X' && buf.length >= 30) {
    const width = 1 + buf.readUIntLE(24, 3);
    const height = 1 + buf.readUIntLE(27, 3);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunkType === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunkType === 'VP8 ' && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return width > 0 && height > 0 ? { width, height } : null;
  }
  return null;
}

function parseJpegDimensions(buf: Buffer): ImageDimensions | null {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1]!;
    if (
      marker === 0xd8 ||
      marker === 0xd9 ||
      (marker >= 0xd0 && marker <= 0xd7) ||
      marker === 0x01
    ) {
      offset += 2;
      continue;
    }
    if (offset + 4 >= buf.length) break;
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) break;
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 9 <= buf.length) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    offset += 2 + segmentLength;
  }
  return null;
}

/**
 * Extracts image dimensions from the first 64 KiB only (no native libs, no FFmpeg, no full-file load).
 */
export async function parseImageDimensions(
  filePath: string,
  mimeType: string,
): Promise<ImageDimensions | null> {
  if (!mimeType.startsWith('image/')) {
    return null;
  }
  const header = await readFileHeader(filePath, 65536);
  switch (mimeType) {
    case 'image/png':
      return parsePngDimensions(header);
    case 'image/gif':
      return parseGifDimensions(header);
    case 'image/webp':
      return parseWebpDimensions(header);
    case 'image/jpeg':
      return parseJpegDimensions(header);
    default:
      return null;
  }
}

export function parseByteRange(
  rangeHeader: string | undefined,
  totalSize: number,
): ByteRange | null {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=') || totalSize <= 0) {
    return null;
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return null;

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  let start: number;
  let end: number;

  if (!rawStart && rawEnd) {
    const suffixLength = Number(rawEnd);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd ? Number(rawEnd) : totalSize - 1;
  }

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    start >= totalSize ||
    end < start
  ) {
    return null;
  }

  return {
    start,
    end: Math.min(end, totalSize - 1),
  };
}
