import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import {
  MEDIA_MAX_FILE_SIZE_BYTES,
  type MediaAssetDto,
  type MediaListResponse,
  type MediaQueryInput,
} from '@dxr/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestClientMeta } from '../auth/auth.types';
import { Prisma, type MediaAsset, type MediaMetadata } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildStorageKey,
  computeFileSha256,
  detectMediaFormat,
  hasDangerousExtension,
  normalizeClaimedMime,
  parseImageDimensions,
  readFileHeader,
  sanitizeOriginalFilename,
} from './media-validation';
import { MEDIA_STORAGE_ADAPTER, type MediaStorageAdapter } from './storage/media-storage.adapter';

type MediaAssetWithMetadata = MediaAsset & { metadata: MediaMetadata | null };

function toMediaAssetDto(asset: MediaAssetWithMetadata): MediaAssetDto {
  return {
    id: asset.id,
    originalFilename: asset.originalFilename,
    mimeType: asset.mimeType,
    category: asset.category,
    fileSize: Number(asset.fileSize),
    sha256Hash: asset.sha256Hash,
    processingStatus: asset.processingStatus,
    previewUrl: `/api/v1/media/${asset.id}/preview`,
    metadata: asset.metadata
      ? {
          width: asset.metadata.width,
          height: asset.metadata.height,
          durationSeconds: asset.metadata.durationSeconds,
          detectedFormat: asset.metadata.detectedFormat,
        }
      : null,
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  };
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @Inject(MEDIA_STORAGE_ADAPTER) private readonly storage: MediaStorageAdapter,
  ) {}

  getStagingDir(): string {
    return this.storage.getStagingDir();
  }

  async uploadFromStagedFile(
    file: Express.Multer.File | undefined,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<MediaAssetDto> {
    if (!file || !file.path) {
      throw new BadRequestException('No file provided. Upload using the "file" multipart field.');
    }

    const stagedPath = file.path;
    const safeFilename = sanitizeOriginalFilename(file.originalname);
    let promotedKey: string | null = null;

    try {
      if (file.size <= 0) {
        throw new BadRequestException('Empty files cannot be uploaded.');
      }

      if (hasDangerousExtension(safeFilename)) {
        await this.recordFailure(actorUserId, safeFilename, 'dangerous_extension', meta);
        throw new BadRequestException('Executable or unsafe file extensions are not allowed.');
      }

      // 1. Validate binary signature (never trust filename extension or client Content-Type alone).
      const header = await readFileHeader(stagedPath, 128);
      const detected = detectMediaFormat(header);
      if (!detected) {
        await this.recordFailure(actorUserId, safeFilename, 'invalid_signature', meta);
        throw new BadRequestException(
          'Unsupported file format or invalid file signature. Allowed: JPEG, PNG, WebP, GIF, MP4, WebM, MOV, MP3, WAV, M4A, AAC, OGG, FLAC.',
        );
      }

      // 2. Reject obvious cross-category MIME spoofing (e.g. PNG bytes claiming video/mp4).
      const claimedMime = normalizeClaimedMime(file.mimetype);
      if (claimedMime && claimedMime !== 'application/octet-stream') {
        const claimedCategory = claimedMime.startsWith('image/')
          ? 'IMAGE'
          : claimedMime.startsWith('video/')
            ? 'VIDEO'
            : claimedMime.startsWith('audio/')
              ? 'AUDIO'
              : 'OTHER';

        if (claimedCategory !== detected.category) {
          await this.recordFailure(actorUserId, safeFilename, 'mime_signature_mismatch', meta);
          throw new BadRequestException(
            `Declared MIME type (${claimedMime}) does not match detected file signature (${detected.mimeType}).`,
          );
        }
      }

      // 3. Enforce per-category file size limits.
      const maxAllowed = MEDIA_MAX_FILE_SIZE_BYTES[detected.category];
      if (file.size > maxAllowed) {
        const limitMb = Math.round(maxAllowed / (1024 * 1024));
        await this.recordFailure(actorUserId, safeFilename, 'file_too_large', meta);
        throw new PayloadTooLargeException(
          `${detected.category} files must not exceed ${limitMb} MB.`,
        );
      }

      // 4. Streaming SHA-256 hash for duplicate detection.
      const sha256Hash = await computeFileSha256(stagedPath);
      const existing = await this.prisma.mediaAsset.findUnique({
        where: { sha256Hash },
        include: { metadata: true },
      });
      if (existing) {
        throw new ConflictException({
          message: `Duplicate file detected. This file matches "${existing.originalFilename}".`,
          duplicateAsset: toMediaAssetDto(existing),
        });
      }

      // 5. Extract image dimensions from header bytes only (no FFmpeg).
      const dimensions = await parseImageDimensions(stagedPath, detected.mimeType);

      // 6. Promote staged file into unpredictable storage key outside web root.
      const storageKey = buildStorageKey(detected.category, detected.extension);
      await this.storage.putFromFile(storageKey, stagedPath);
      promotedKey = storageKey;

      // 7. Persist database records (cleanup file immediately if DB write fails).
      const created = await this.prisma.mediaAsset.create({
        data: {
          originalFilename: safeFilename,
          storageKey,
          storageDriver: this.storage.driver,
          sha256Hash,
          mimeType: detected.mimeType,
          category: detected.category,
          fileSize: BigInt(file.size),
          processingStatus: 'READY',
          uploadedBy: { connect: { id: actorUserId } },
          metadata: {
            create: {
              width: dimensions?.width ?? null,
              height: dimensions?.height ?? null,
              durationSeconds: null,
              detectedFormat: detected.label,
            },
          },
        },
        include: { metadata: true },
      });

      // Clear promotedKey so finally doesn't delete a successfully committed file.
      promotedKey = null;

      await this.auditService.record({
        actorUserId,
        action: 'MEDIA_UPLOADED',
        entityType: 'MediaAsset',
        entityId: created.id,
        status: 'SUCCESS',
        metadata: {
          category: created.category,
          mimeType: created.mimeType,
          fileSize: Number(created.fileSize),
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return toMediaAssetDto(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const hash = await computeFileSha256(stagedPath).catch(() => null);
        const dup = hash
          ? await this.prisma.mediaAsset.findUnique({
              where: { sha256Hash: hash },
              include: { metadata: true },
            })
          : null;
        throw new ConflictException({
          message: 'Duplicate file detected.',
          ...(dup ? { duplicateAsset: toMediaAssetDto(dup) } : {}),
        });
      }
      throw error;
    } finally {
      await unlink(stagedPath).catch(() => undefined);
      if (promotedKey) {
        await this.storage.delete(promotedKey).catch((err: unknown) => {
          this.logger.warn(
            `Failed to roll back staged storage object: ${err instanceof Error ? err.message : 'unknown'}`,
          );
        });
      }
    }
  }

  async list(query: MediaQueryInput): Promise<MediaListResponse> {
    const where: Prisma.MediaAssetWhereInput = {};
    if (query.category) {
      where.category = query.category;
    }
    if (query.search) {
      where.originalFilename = {
        contains: query.search,
        mode: 'insensitive',
      };
    }

    const skip = (query.page - 1) * query.limit;

    const [total, rows, grouped, totals] = await Promise.all([
      this.prisma.mediaAsset.count({ where }),
      this.prisma.mediaAsset.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: { metadata: true },
      }),
      this.prisma.mediaAsset.groupBy({
        by: ['category'],
        _count: { _all: true },
      }),
      this.prisma.mediaAsset.aggregate({
        _sum: { fileSize: true },
        _count: { _all: true },
      }),
    ]);

    const counts = { IMAGE: 0, VIDEO: 0, AUDIO: 0 };
    for (const row of grouped) {
      counts[row.category] = row._count._all;
    }

    return {
      items: rows.map(toMediaAssetDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
      summary: {
        totalCount: totals._count._all,
        imageCount: counts.IMAGE,
        videoCount: counts.VIDEO,
        audioCount: counts.AUDIO,
        totalBytes: Number(totals._sum.fileSize ?? BigInt(0)),
      },
    };
  }

  async getById(id: string): Promise<MediaAssetDto> {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id },
      include: { metadata: true },
    });
    if (!asset) {
      throw new NotFoundException('Media asset not found.');
    }
    return toMediaAssetDto(asset);
  }

  async getPreviewTarget(id: string): Promise<{
    asset: MediaAssetWithMetadata;
    fileSize: number;
  }> {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id },
      include: { metadata: true },
    });
    if (!asset) {
      throw new NotFoundException('Media asset not found.');
    }

    const stat = await this.storage.stat(asset.storageKey);
    if (!stat) {
      throw new NotFoundException('Media file is missing from storage.');
    }

    return { asset, fileSize: stat.size };
  }

  async openStream(
    storageKey: string,
    options?: { start?: number; end?: number },
  ): Promise<NodeJS.ReadableStream> {
    return this.storage.openReadStream(storageKey, options);
  }

  async delete(
    id: string,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<{ deleted: true; id: string }> {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id },
    });
    if (!asset) {
      throw new NotFoundException('Media asset not found.');
    }

    await this.prisma.mediaAsset.delete({ where: { id } });

    await this.storage.delete(asset.storageKey).catch((error: unknown) => {
      this.logger.warn(
        `Storage cleanup failed for media ${id}: ${error instanceof Error ? error.message : 'unknown'}`,
      );
    });

    await this.auditService.record({
      actorUserId,
      action: 'MEDIA_DELETED',
      entityType: 'MediaAsset',
      entityId: id,
      status: 'SUCCESS',
      metadata: {
        category: asset.category,
        mimeType: asset.mimeType,
        fileSize: Number(asset.fileSize),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true, id };
  }

  private async recordFailure(
    actorUserId: string,
    filename: string,
    reason: string,
    meta: RequestClientMeta,
  ): Promise<void> {
    await this.auditService.record({
      actorUserId,
      action: 'MEDIA_UPLOAD_FAILED',
      entityType: 'MediaAsset',
      status: 'FAILURE',
      metadata: { filename: filename.slice(0, 120), reason },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}
