import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PLATFORM_CONTENT_RULES,
  validateVariantContent,
  type ApproveVariantInput,
  type AttachMediaInput,
  type ContentActorDto,
  type ContentListResponse,
  type ContentMediaAttachmentDto,
  type ContentMutationResponse,
  type ContentPostDto,
  type ContentPostSummaryDto,
  type ContentQueryInput,
  type ContentRevisionDto,
  type ContentVariantDto,
  type ContentVariantHistoryResponse,
  type ContentVariantMutationResponse,
  type CreateContentPostInput,
  type MediaAssetDto,
  type Platform,
  type RevokeVariantApprovalInput,
  type UpdateContentPostInput,
  type UpsertContentVariantInput,
} from '@dxr/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestClientMeta } from '../auth/auth.types';
import { Prisma, type MediaAsset, type MediaMetadata, type User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type MediaWithMetadata = MediaAsset & { metadata: MediaMetadata | null };

const ACTOR_SELECT = {
  id: true,
  email: true,
  displayName: true,
} satisfies Prisma.UserSelect;

const ATTACHMENT_INCLUDE = {
  mediaAsset: {
    include: {
      metadata: true,
    },
  },
} satisfies Prisma.ContentMediaAttachmentInclude;

const POST_FULL_INCLUDE = {
  createdBy: { select: ACTOR_SELECT },
  attachments: {
    where: { contentVariantId: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: ATTACHMENT_INCLUDE,
  },
  variants: {
    orderBy: { createdAt: 'asc' },
    include: {
      approvedBy: { select: ACTOR_SELECT },
      attachments: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: ATTACHMENT_INCLUDE,
      },
      _count: {
        select: { revisions: true },
      },
    },
  },
  _count: {
    select: { revisions: true },
  },
} satisfies Prisma.ContentPostInclude;

type PostFullRecord = Prisma.ContentPostGetPayload<{ include: typeof POST_FULL_INCLUDE }>;
type VariantFullRecord = PostFullRecord['variants'][number];
type AttachmentFullRecord = PostFullRecord['attachments'][number];

function toActorDto(
  user: Pick<User, 'id' | 'email' | 'displayName'> | null,
): ContentActorDto | null {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
  };
}

function toMediaAssetDto(asset: MediaWithMetadata): MediaAssetDto {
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

function toAttachmentDto(att: AttachmentFullRecord): ContentMediaAttachmentDto {
  return {
    id: att.id,
    contentPostId: att.contentPostId,
    contentVariantId: att.contentVariantId,
    mediaAssetId: att.mediaAssetId,
    sortOrder: att.sortOrder,
    altText: att.altText,
    mediaAsset: toMediaAssetDto(att.mediaAsset),
    createdAt: att.createdAt.toISOString(),
  };
}

function toVariantDto(variant: VariantFullRecord): ContentVariantDto {
  return {
    id: variant.id,
    contentPostId: variant.contentPostId,
    platform: variant.platform,
    title: variant.title,
    caption: variant.caption,
    currentRevision: variant.currentRevision,
    approvalStatus: variant.approvalStatus,
    approvedRevision: variant.approvedRevision,
    approvedAt: variant.approvedAt ? variant.approvedAt.toISOString() : null,
    approvedBy: toActorDto(variant.approvedBy),
    attachments: variant.attachments.map(toAttachmentDto),
    revisionCount: variant._count.revisions,
    createdAt: variant.createdAt.toISOString(),
    updatedAt: variant.updatedAt.toISOString(),
  };
}

function toPostDto(post: PostFullRecord): ContentPostDto {
  return {
    id: post.id,
    title: post.title,
    masterCaption: post.masterCaption,
    status: post.status,
    currentRevision: post.currentRevision,
    createdBy: toActorDto(post.createdBy),
    attachments: post.attachments.map(toAttachmentDto),
    variants: post.variants.map(toVariantDto),
    revisionCount: post._count.revisions,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function setsEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  if (setA.size !== b.length) return false;
  return b.every((item) => setA.has(item));
}

function normalizeVariantTitle(
  platform: Platform,
  title: string | null | undefined,
): string | null {
  const rule = PLATFORM_CONTENT_RULES[platform];
  if (!rule.titleSupported) {
    return null;
  }
  if (title === undefined || title === null) return null;
  return title === '' ? null : title;
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(query: ContentQueryInput): Promise<ContentListResponse> {
    const where: Prisma.ContentPostWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.platform) {
      where.variants = {
        some: { platform: query.platform },
      };
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { masterCaption: { contains: query.search, mode: 'insensitive' } },
        {
          variants: {
            some: {
              OR: [
                { title: { contains: query.search, mode: 'insensitive' } },
                { caption: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          },
        },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const orderBy: Prisma.ContentPostOrderByWithRelationInput = {
      [query.sortBy]: query.sortDir,
    };

    const [rows, total, statusGroups] = await Promise.all([
      this.prisma.contentPost.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        include: {
          attachments: {
            where: { contentVariantId: null },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            include: {
              mediaAsset: {
                select: { id: true, category: true },
              },
            },
          },
          variants: {
            orderBy: { createdAt: 'asc' },
            include: {
              attachments: {
                orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
                include: {
                  mediaAsset: {
                    select: { id: true, category: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.contentPost.count({ where }),
      this.prisma.contentPost.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const statusCounts = new Map<string, number>();
    let totalCount = 0;
    for (const group of statusGroups) {
      statusCounts.set(group.status, group._count._all);
      totalCount += group._count._all;
    }

    const items: ContentPostSummaryDto[] = rows.map((row) => {
      const masterFirst = row.attachments[0]?.mediaAsset ?? null;
      const variantFirst = row.variants.flatMap((v) => v.attachments)[0]?.mediaAsset ?? null;
      const previewAsset = masterFirst ?? variantFirst;

      return {
        id: row.id,
        title: row.title,
        masterCaption: row.masterCaption,
        status: row.status,
        currentRevision: row.currentRevision,
        platforms: row.variants.map((v) => v.platform),
        approvedPlatforms: row.variants
          .filter(
            (v) => v.approvalStatus === 'APPROVED' && v.approvedRevision === v.currentRevision,
          )
          .map((v) => v.platform),
        variantSummaries: row.variants.map((v) => ({
          platform: v.platform,
          approvalStatus: v.approvalStatus,
          currentRevision: v.currentRevision,
          approvedRevision: v.approvedRevision,
          attachmentCount: v.attachments.length,
        })),
        attachmentCount: row.attachments.length,
        primaryThumbnailUrl: previewAsset ? `/api/v1/media/${previewAsset.id}/preview` : null,
        primaryMediaCategory: previewAsset ? previewAsset.category : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    });

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
      summary: {
        totalCount,
        ideaCount: statusCounts.get('IDEA') ?? 0,
        draftCount: statusCounts.get('DRAFT') ?? 0,
        inReviewCount: statusCounts.get('IN_REVIEW') ?? 0,
        readyCount: statusCounts.get('READY') ?? 0,
      },
    };
  }

  async getById(id: string): Promise<ContentPostDto> {
    const post = await this.prisma.contentPost.findUnique({
      where: { id },
      include: POST_FULL_INCLUDE,
    });

    if (!post) {
      throw new NotFoundException('Content post not found.');
    }

    return toPostDto(post);
  }

  async create(
    input: CreateContentPostInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentPostDto> {
    const requestedVariantMap = new Map(
      (input.variants ?? []).map((variant) => [variant.platform, variant]),
    );
    const platforms: Platform[] = Array.from(
      new Set([...input.platforms, ...requestedVariantMap.keys()]),
    );

    const allMediaIds = new Set<string>(input.mediaAssetIds);
    for (const v of requestedVariantMap.values()) {
      for (const mediaId of v.mediaAssetIds) {
        allMediaIds.add(mediaId);
      }
    }

    const mediaMap = await this.loadAndVerifyMediaAssets(Array.from(allMediaIds));

    // Validate every requested platform variant strictly against platform rules (no truncation).
    for (const platform of platforms) {
      const override = requestedVariantMap.get(platform);
      const caption = override?.caption ?? input.masterCaption;
      const title = override
        ? normalizeVariantTitle(platform, override.title)
        : PLATFORM_CONTENT_RULES[platform].titleSupported
          ? input.title
          : null;
      const mediaIds = override ? override.mediaAssetIds : [];
      const categories = mediaIds.map((mediaId) => mediaMap.get(mediaId)!.category);
      const issues = validateVariantContent(platform, {
        title,
        caption,
        mediaCategories: categories,
      });
      if (issues.length > 0 && override) {
        throw new BadRequestException({
          message: issues[0]!.message,
          details: issues,
        });
      }
    }

    const createdId = await this.prisma.$transaction(async (tx) => {
      const post = await tx.contentPost.create({
        data: {
          title: input.title,
          masterCaption: input.masterCaption,
          status: input.status,
          currentRevision: 1,
          createdByUserId: actorUserId,
        },
      });

      if (input.mediaAssetIds.length > 0) {
        await tx.contentMediaAttachment.createMany({
          data: input.mediaAssetIds.map((mediaAssetId, index) => ({
            contentPostId: post.id,
            contentVariantId: null,
            mediaAssetId,
            sortOrder: index,
          })),
        });
      }

      await tx.contentRevision.create({
        data: {
          contentPostId: post.id,
          revisionNumber: 1,
          title: post.title,
          masterCaption: post.masterCaption,
          status: post.status,
          platforms,
          mediaAssetIds: input.mediaAssetIds,
          changeSummary: input.changeSummary ?? 'Initial draft created',
          createdByUserId: actorUserId,
        },
      });

      for (const platform of platforms) {
        const override = requestedVariantMap.get(platform);
        const rule = PLATFORM_CONTENT_RULES[platform];
        // If no explicit override was provided, seed the variant cleanly from master content
        // only when it fits within platform constraints; otherwise start blank so we never truncate.
        const candidateCaption = override ? override.caption : input.masterCaption;
        const caption =
          override || candidateCaption.length <= rule.captionMaxLength ? candidateCaption : '';
        const candidateTitle = override
          ? normalizeVariantTitle(platform, override.title)
          : rule.titleSupported
            ? input.title
            : null;
        const title =
          override || !candidateTitle || candidateTitle.length <= rule.titleMaxLength
            ? candidateTitle
            : null;
        const mediaIds = override ? override.mediaAssetIds : [];

        const variant = await tx.contentVariant.create({
          data: {
            contentPostId: post.id,
            platform,
            title,
            caption,
            currentRevision: 1,
            approvalStatus: 'UNAPPROVED',
          },
        });

        if (mediaIds.length > 0) {
          await tx.contentMediaAttachment.createMany({
            data: mediaIds.map((mediaAssetId, index) => ({
              contentPostId: post.id,
              contentVariantId: variant.id,
              mediaAssetId,
              sortOrder: index,
            })),
          });
        }

        await tx.contentVariantRevision.create({
          data: {
            contentVariantId: variant.id,
            revisionNumber: 1,
            title: variant.title,
            caption: variant.caption,
            mediaAssetIds: mediaIds,
            changeSummary: override ? 'Initial variant created' : 'Initialized from master content',
            createdByUserId: actorUserId,
          },
        });
      }

      return post.id;
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_CREATED',
      entityType: 'ContentPost',
      entityId: createdId,
      status: 'SUCCESS',
      metadata: {
        title: input.title,
        status: input.status,
        platforms,
        mediaCount: input.mediaAssetIds.length,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getById(createdId);
  }

  async update(
    id: string,
    input: UpdateContentPostInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentMutationResponse> {
    const existing = await this.prisma.contentPost.findUnique({
      where: { id },
      include: POST_FULL_INCLUDE,
    });

    if (!existing) {
      throw new NotFoundException('Content post not found.');
    }

    const nextTitle = input.title ?? existing.title;
    const nextCaption = input.masterCaption ?? existing.masterCaption;
    const nextStatus = input.status ?? existing.status;
    const currentMediaIds = existing.attachments.map((att) => att.mediaAssetId);
    const nextMediaIds = input.mediaAssetIds ?? currentMediaIds;
    const currentPlatforms = existing.variants.map((v) => v.platform);
    const nextPlatforms = input.platforms ?? currentPlatforms;

    if (input.mediaAssetIds !== undefined) {
      await this.loadAndVerifyMediaAssets(nextMediaIds);
    }

    const changed =
      nextTitle !== existing.title ||
      nextCaption !== existing.masterCaption ||
      nextStatus !== existing.status ||
      !arraysEqual(nextMediaIds, currentMediaIds) ||
      !setsEqual(nextPlatforms, currentPlatforms);

    if (!changed) {
      return {
        changed: false,
        post: toPostDto(existing),
      };
    }

    const existingVariantMap = new Map(existing.variants.map((v) => [v.platform, v]));
    const platformsToAdd = nextPlatforms.filter((p) => !existingVariantMap.has(p));
    const platformsToRemove = currentPlatforms.filter((p) => !nextPlatforms.includes(p));

    await this.prisma.$transaction(async (tx) => {
      const nextRevision = existing.currentRevision + 1;

      await tx.contentPost.update({
        where: { id },
        data: {
          title: nextTitle,
          masterCaption: nextCaption,
          status: nextStatus,
          currentRevision: nextRevision,
        },
      });

      if (input.mediaAssetIds !== undefined && !arraysEqual(nextMediaIds, currentMediaIds)) {
        await tx.contentMediaAttachment.deleteMany({
          where: { contentPostId: id, contentVariantId: null },
        });
        if (nextMediaIds.length > 0) {
          await tx.contentMediaAttachment.createMany({
            data: nextMediaIds.map((mediaAssetId, index) => ({
              contentPostId: id,
              contentVariantId: null,
              mediaAssetId,
              sortOrder: index,
            })),
          });
        }
      }

      if (platformsToRemove.length > 0) {
        await tx.contentVariant.deleteMany({
          where: {
            contentPostId: id,
            platform: { in: platformsToRemove },
          },
        });
      }

      for (const platform of platformsToAdd) {
        const rule = PLATFORM_CONTENT_RULES[platform];
        // Never silently truncate when seeding a newly enabled platform variant.
        const initialCaption = nextCaption.length <= rule.captionMaxLength ? nextCaption : '';
        const initialTitle =
          rule.titleSupported && nextTitle.length <= rule.titleMaxLength ? nextTitle : null;

        const createdVariant = await tx.contentVariant.create({
          data: {
            contentPostId: id,
            platform,
            title: initialTitle,
            caption: initialCaption,
            currentRevision: 1,
            approvalStatus: 'UNAPPROVED',
          },
        });

        await tx.contentVariantRevision.create({
          data: {
            contentVariantId: createdVariant.id,
            revisionNumber: 1,
            title: createdVariant.title,
            caption: createdVariant.caption,
            mediaAssetIds: [],
            changeSummary: 'Platform variant added',
            createdByUserId: actorUserId,
          },
        });
      }

      await tx.contentRevision.create({
        data: {
          contentPostId: id,
          revisionNumber: nextRevision,
          title: nextTitle,
          masterCaption: nextCaption,
          status: nextStatus,
          platforms: nextPlatforms,
          mediaAssetIds: nextMediaIds,
          changeSummary: input.changeSummary ?? 'Updated content post',
          createdByUserId: actorUserId,
        },
      });
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_UPDATED',
      entityType: 'ContentPost',
      entityId: id,
      status: 'SUCCESS',
      metadata: {
        revision: existing.currentRevision + 1,
        status: nextStatus,
        platforms: nextPlatforms,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      changed: true,
      post: await this.getById(id),
    };
  }

  async delete(
    id: string,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.contentPost.findUnique({
      where: { id },
      select: { id: true, title: true },
    });

    if (!existing) {
      throw new NotFoundException('Content post not found.');
    }

    await this.prisma.contentPost.delete({ where: { id } });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_DELETED',
      entityType: 'ContentPost',
      entityId: id,
      status: 'SUCCESS',
      metadata: { title: existing.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true, id };
  }

  async duplicate(
    id: string,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentPostDto> {
    const source = await this.prisma.contentPost.findUnique({
      where: { id },
      include: POST_FULL_INCLUDE,
    });

    if (!source) {
      throw new NotFoundException('Content post not found.');
    }

    const copyTitle = `Copy of ${source.title}`.slice(0, 200);
    const platforms = source.variants.map((v) => v.platform);
    const masterMediaIds = source.attachments.map((att) => att.mediaAssetId);

    const newPostId = await this.prisma.$transaction(async (tx) => {
      const created = await tx.contentPost.create({
        data: {
          title: copyTitle,
          masterCaption: source.masterCaption,
          status: 'DRAFT',
          currentRevision: 1,
          createdByUserId: actorUserId,
        },
      });

      if (masterMediaIds.length > 0) {
        await tx.contentMediaAttachment.createMany({
          data: masterMediaIds.map((mediaAssetId, index) => ({
            contentPostId: created.id,
            contentVariantId: null,
            mediaAssetId,
            sortOrder: index,
          })),
        });
      }

      await tx.contentRevision.create({
        data: {
          contentPostId: created.id,
          revisionNumber: 1,
          title: copyTitle,
          masterCaption: source.masterCaption,
          status: 'DRAFT',
          platforms,
          mediaAssetIds: masterMediaIds,
          changeSummary: `Duplicated from "${source.title}"`,
          createdByUserId: actorUserId,
        },
      });

      for (const variant of source.variants) {
        const variantMediaIds = variant.attachments.map((att) => att.mediaAssetId);
        const createdVariant = await tx.contentVariant.create({
          data: {
            contentPostId: created.id,
            platform: variant.platform,
            title: variant.title,
            caption: variant.caption,
            currentRevision: 1,
            // Duplicated content must always start unapproved.
            approvalStatus: 'UNAPPROVED',
          },
        });

        if (variantMediaIds.length > 0) {
          await tx.contentMediaAttachment.createMany({
            data: variantMediaIds.map((mediaAssetId, index) => ({
              contentPostId: created.id,
              contentVariantId: createdVariant.id,
              mediaAssetId,
              sortOrder: index,
            })),
          });
        }

        await tx.contentVariantRevision.create({
          data: {
            contentVariantId: createdVariant.id,
            revisionNumber: 1,
            title: variant.title,
            caption: variant.caption,
            mediaAssetIds: variantMediaIds,
            changeSummary: 'Duplicated from existing draft',
            createdByUserId: actorUserId,
          },
        });
      }

      return created.id;
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_DUPLICATED',
      entityType: 'ContentPost',
      entityId: newPostId,
      status: 'SUCCESS',
      metadata: { sourcePostId: source.id, title: copyTitle },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getById(newPostId);
  }

  async upsertVariant(
    postId: string,
    platform: Platform,
    input: UpsertContentVariantInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentVariantMutationResponse> {
    const post = await this.prisma.contentPost.findUnique({
      where: { id: postId },
      select: { id: true, currentRevision: true, title: true, masterCaption: true, status: true },
    });

    if (!post) {
      throw new NotFoundException('Content post not found.');
    }

    const mediaMap = await this.loadAndVerifyMediaAssets(input.mediaAssetIds);
    const normalizedTitle = normalizeVariantTitle(platform, input.title);
    const mediaCategories = input.mediaAssetIds.map((mediaId) => mediaMap.get(mediaId)!.category);
    const issues = validateVariantContent(platform, {
      title: normalizedTitle,
      caption: input.caption,
      mediaCategories,
    });

    if (issues.length > 0) {
      throw new BadRequestException({
        message: issues[0]!.message,
        details: issues,
      });
    }

    const existingVariant = await this.prisma.contentVariant.findUnique({
      where: { contentPostId_platform: { contentPostId: postId, platform } },
      include: {
        approvedBy: { select: ACTOR_SELECT },
        attachments: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: ATTACHMENT_INCLUDE,
        },
        _count: { select: { revisions: true } },
      },
    });

    if (!existingVariant) {
      const createdVariantId = await this.prisma.$transaction(async (tx) => {
        const created = await tx.contentVariant.create({
          data: {
            contentPostId: postId,
            platform,
            title: normalizedTitle,
            caption: input.caption,
            currentRevision: 1,
            approvalStatus: 'UNAPPROVED',
          },
        });

        if (input.mediaAssetIds.length > 0) {
          await tx.contentMediaAttachment.createMany({
            data: input.mediaAssetIds.map((mediaAssetId, index) => ({
              contentPostId: postId,
              contentVariantId: created.id,
              mediaAssetId,
              sortOrder: index,
            })),
          });
        }

        await tx.contentVariantRevision.create({
          data: {
            contentVariantId: created.id,
            revisionNumber: 1,
            title: normalizedTitle,
            caption: input.caption,
            mediaAssetIds: input.mediaAssetIds,
            changeSummary: input.changeSummary ?? 'Platform variant created',
            createdByUserId: actorUserId,
          },
        });

        await tx.contentPost.update({
          where: { id: postId },
          data: { updatedAt: new Date() },
        });

        return created.id;
      });

      const variant = await this.loadVariantById(createdVariantId);
      await this.auditService.record({
        actorUserId,
        action: 'CONTENT_VARIANT_UPDATED',
        entityType: 'ContentVariant',
        entityId: variant.id,
        status: 'SUCCESS',
        metadata: { contentPostId: postId, platform, revision: 1, created: true },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return { changed: true, approvalInvalidated: false, variant };
    }

    const currentMediaIds = existingVariant.attachments.map((att) => att.mediaAssetId);
    const changed =
      normalizedTitle !== existingVariant.title ||
      input.caption !== existingVariant.caption ||
      !arraysEqual(input.mediaAssetIds, currentMediaIds);

    if (!changed) {
      return {
        changed: false,
        approvalInvalidated: false,
        variant: toVariantDto(existingVariant),
      };
    }

    const approvalInvalidated = existingVariant.approvalStatus === 'APPROVED';
    const nextRevision = existingVariant.currentRevision + 1;

    await this.prisma.$transaction(async (tx) => {
      await tx.contentVariant.update({
        where: { id: existingVariant.id },
        data: {
          title: normalizedTitle,
          caption: input.caption,
          currentRevision: nextRevision,
          ...(approvalInvalidated
            ? {
                approvalStatus: 'UNAPPROVED',
                approvedRevision: null,
                approvedAt: null,
                approvedByUserId: null,
              }
            : {}),
        },
      });

      if (!arraysEqual(input.mediaAssetIds, currentMediaIds)) {
        await tx.contentMediaAttachment.deleteMany({
          where: { contentVariantId: existingVariant.id },
        });
        if (input.mediaAssetIds.length > 0) {
          await tx.contentMediaAttachment.createMany({
            data: input.mediaAssetIds.map((mediaAssetId, index) => ({
              contentPostId: postId,
              contentVariantId: existingVariant.id,
              mediaAssetId,
              sortOrder: index,
            })),
          });
        }
      }

      await tx.contentVariantRevision.create({
        data: {
          contentVariantId: existingVariant.id,
          revisionNumber: nextRevision,
          title: normalizedTitle,
          caption: input.caption,
          mediaAssetIds: input.mediaAssetIds,
          changeSummary: input.changeSummary ?? 'Updated platform variant',
          createdByUserId: actorUserId,
        },
      });

      if (approvalInvalidated) {
        await tx.contentVariantApproval.create({
          data: {
            contentVariantId: existingVariant.id,
            revisionNumber: existingVariant.approvedRevision ?? existingVariant.currentRevision,
            action: 'REVOKED',
            note: `Approval invalidated automatically after edit to revision v${nextRevision}.`,
            actorUserId,
          },
        });
      }

      await tx.contentPost.update({
        where: { id: postId },
        data: { updatedAt: new Date() },
      });
    });

    await this.auditService.record({
      actorUserId,
      action: approvalInvalidated
        ? 'CONTENT_VARIANT_APPROVAL_INVALIDATED'
        : 'CONTENT_VARIANT_UPDATED',
      entityType: 'ContentVariant',
      entityId: existingVariant.id,
      status: 'SUCCESS',
      metadata: {
        contentPostId: postId,
        platform,
        revision: nextRevision,
        previousApprovedRevision: approvalInvalidated ? existingVariant.approvedRevision : null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const updated = await this.loadVariantById(existingVariant.id);
    return {
      changed: true,
      approvalInvalidated,
      variant: updated,
    };
  }

  async deleteVariant(
    postId: string,
    platform: Platform,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentPostDto> {
    const existing = await this.prisma.contentVariant.findUnique({
      where: { contentPostId_platform: { contentPostId: postId, platform } },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(`${PLATFORM_CONTENT_RULES[platform].label} variant not found.`);
    }

    await this.prisma.contentVariant.delete({ where: { id: existing.id } });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_VARIANT_DELETED',
      entityType: 'ContentVariant',
      entityId: existing.id,
      status: 'SUCCESS',
      metadata: { contentPostId: postId, platform },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getById(postId);
  }

  async attachMedia(
    postId: string,
    input: AttachMediaInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentPostDto> {
    const post = await this.prisma.contentPost.findUnique({
      where: { id: postId },
      include: POST_FULL_INCLUDE,
    });

    if (!post) {
      throw new NotFoundException('Content post not found.');
    }

    const mediaMap = await this.loadAndVerifyMediaAssets([input.mediaAssetId]);
    const mediaAsset = mediaMap.get(input.mediaAssetId)!;

    if (!input.platform) {
      const currentMasterIds = post.attachments.map((att) => att.mediaAssetId);
      if (currentMasterIds.includes(input.mediaAssetId)) {
        throw new ConflictException('Media asset is already attached to this content post.');
      }

      await this.prisma.$transaction(async (tx) => {
        const nextRevision = post.currentRevision + 1;
        await tx.contentMediaAttachment.create({
          data: {
            contentPostId: postId,
            contentVariantId: null,
            mediaAssetId: input.mediaAssetId,
            sortOrder: currentMasterIds.length,
            altText: input.altText ?? null,
          },
        });
        await tx.contentPost.update({
          where: { id: postId },
          data: { currentRevision: nextRevision },
        });
        await tx.contentRevision.create({
          data: {
            contentPostId: postId,
            revisionNumber: nextRevision,
            title: post.title,
            masterCaption: post.masterCaption,
            status: post.status,
            platforms: post.variants.map((v) => v.platform),
            mediaAssetIds: [...currentMasterIds, input.mediaAssetId],
            changeSummary: `Attached media "${mediaAsset.originalFilename}"`,
            createdByUserId: actorUserId,
          },
        });
      });

      return this.getById(postId);
    }

    const variant = post.variants.find((v) => v.platform === input.platform);
    if (!variant) {
      throw new NotFoundException(
        `${PLATFORM_CONTENT_RULES[input.platform].label} variant is not enabled on this post.`,
      );
    }

    const currentMediaIds = variant.attachments.map((att) => att.mediaAssetId);
    if (currentMediaIds.includes(input.mediaAssetId)) {
      throw new ConflictException('Media asset is already attached to this platform variant.');
    }

    const nextMediaIds = [...currentMediaIds, input.mediaAssetId];
    await this.upsertVariant(
      postId,
      input.platform,
      {
        title: variant.title,
        caption: variant.caption,
        mediaAssetIds: nextMediaIds,
        changeSummary: `Attached media "${mediaAsset.originalFilename}"`,
      },
      actorUserId,
      meta,
    );

    return this.getById(postId);
  }

  async detachMedia(
    postId: string,
    attachmentId: string,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentPostDto> {
    const attachment = await this.prisma.contentMediaAttachment.findFirst({
      where: { id: attachmentId, contentPostId: postId },
      include: {
        contentVariant: {
          include: {
            attachments: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
          },
        },
        mediaAsset: { select: { originalFilename: true } },
      },
    });

    if (!attachment) {
      throw new NotFoundException('Media attachment not found on this content post.');
    }

    if (attachment.contentVariant) {
      const remainingIds = attachment.contentVariant.attachments
        .filter((att) => att.id !== attachmentId)
        .map((att) => att.mediaAssetId);

      await this.upsertVariant(
        postId,
        attachment.contentVariant.platform,
        {
          title: attachment.contentVariant.title,
          caption: attachment.contentVariant.caption,
          mediaAssetIds: remainingIds,
          changeSummary: `Removed media "${attachment.mediaAsset.originalFilename}"`,
        },
        actorUserId,
        meta,
      );

      return this.getById(postId);
    }

    const post = await this.prisma.contentPost.findUnique({
      where: { id: postId },
      include: POST_FULL_INCLUDE,
    });
    if (!post) {
      throw new NotFoundException('Content post not found.');
    }

    const remainingIds = post.attachments
      .filter((att) => att.id !== attachmentId)
      .map((att) => att.mediaAssetId);

    await this.prisma.$transaction(async (tx) => {
      const nextRevision = post.currentRevision + 1;
      await tx.contentMediaAttachment.delete({ where: { id: attachmentId } });
      await tx.contentPost.update({
        where: { id: postId },
        data: { currentRevision: nextRevision },
      });
      await tx.contentRevision.create({
        data: {
          contentPostId: postId,
          revisionNumber: nextRevision,
          title: post.title,
          masterCaption: post.masterCaption,
          status: post.status,
          platforms: post.variants.map((v) => v.platform),
          mediaAssetIds: remainingIds,
          changeSummary: `Removed media "${attachment.mediaAsset.originalFilename}"`,
          createdByUserId: actorUserId,
        },
      });
    });

    return this.getById(postId);
  }

  async getPostRevisions(postId: string): Promise<ContentRevisionDto[]> {
    const exists = await this.prisma.contentPost.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException('Content post not found.');
    }

    const revisions = await this.prisma.contentRevision.findMany({
      where: { contentPostId: postId },
      orderBy: { revisionNumber: 'desc' },
      include: { createdBy: { select: ACTOR_SELECT } },
    });

    return revisions.map((rev) => ({
      id: rev.id,
      contentPostId: rev.contentPostId,
      revisionNumber: rev.revisionNumber,
      title: rev.title,
      masterCaption: rev.masterCaption,
      status: rev.status,
      platforms: rev.platforms,
      mediaAssetIds: rev.mediaAssetIds,
      changeSummary: rev.changeSummary,
      restoredFromRevision: rev.restoredFromRevision,
      createdBy: toActorDto(rev.createdBy),
      createdAt: rev.createdAt.toISOString(),
    }));
  }

  async restorePostRevision(
    postId: string,
    revisionNumber: number,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentMutationResponse> {
    const post = await this.prisma.contentPost.findUnique({
      where: { id: postId },
      include: POST_FULL_INCLUDE,
    });
    if (!post) {
      throw new NotFoundException('Content post not found.');
    }

    const target = await this.prisma.contentRevision.findUnique({
      where: {
        contentPostId_revisionNumber: {
          contentPostId: postId,
          revisionNumber,
        },
      },
    });
    if (!target) {
      throw new NotFoundException(`Revision v${revisionNumber} not found.`);
    }

    const validMediaRows =
      target.mediaAssetIds.length > 0
        ? await this.prisma.mediaAsset.findMany({
            where: { id: { in: target.mediaAssetIds } },
            select: { id: true },
          })
        : [];
    const validMediaSet = new Set(validMediaRows.map((m) => m.id));
    const survivingMediaIds = target.mediaAssetIds.filter((id) => validMediaSet.has(id));
    const missingCount = target.mediaAssetIds.length - survivingMediaIds.length;
    const warnings =
      missingCount > 0
        ? [`${missingCount} previously attached media asset(s) no longer exist and were skipped.`]
        : undefined;

    await this.prisma.$transaction(async (tx) => {
      const nextRevision = post.currentRevision + 1;

      await tx.contentPost.update({
        where: { id: postId },
        data: {
          title: target.title,
          masterCaption: target.masterCaption,
          status: target.status,
          currentRevision: nextRevision,
        },
      });

      await tx.contentMediaAttachment.deleteMany({
        where: { contentPostId: postId, contentVariantId: null },
      });
      if (survivingMediaIds.length > 0) {
        await tx.contentMediaAttachment.createMany({
          data: survivingMediaIds.map((mediaAssetId, index) => ({
            contentPostId: postId,
            contentVariantId: null,
            mediaAssetId,
            sortOrder: index,
          })),
        });
      }

      // Restoring a post revision ALWAYS appends a brand-new revision; never deletes history.
      await tx.contentRevision.create({
        data: {
          contentPostId: postId,
          revisionNumber: nextRevision,
          title: target.title,
          masterCaption: target.masterCaption,
          status: target.status,
          platforms: post.variants.map((v) => v.platform),
          mediaAssetIds: survivingMediaIds,
          changeSummary: `Restored from revision v${revisionNumber}`,
          restoredFromRevision: revisionNumber,
          createdByUserId: actorUserId,
        },
      });
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_REVISION_RESTORED',
      entityType: 'ContentPost',
      entityId: postId,
      status: 'SUCCESS',
      metadata: {
        restoredFromRevision: revisionNumber,
        newRevision: post.currentRevision + 1,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      changed: true,
      warnings,
      post: await this.getById(postId),
    };
  }

  async getVariantHistory(
    postId: string,
    platform: Platform,
  ): Promise<ContentVariantHistoryResponse> {
    const variant = await this.prisma.contentVariant.findUnique({
      where: { contentPostId_platform: { contentPostId: postId, platform } },
      include: {
        revisions: {
          orderBy: { revisionNumber: 'desc' },
          include: { createdBy: { select: ACTOR_SELECT } },
        },
        approvals: {
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: ACTOR_SELECT } },
        },
      },
    });

    if (!variant) {
      throw new NotFoundException(`${PLATFORM_CONTENT_RULES[platform].label} variant not found.`);
    }

    return {
      platform: variant.platform,
      currentRevision: variant.currentRevision,
      approvalStatus: variant.approvalStatus,
      approvedRevision: variant.approvedRevision,
      revisions: variant.revisions.map((rev) => ({
        id: rev.id,
        contentVariantId: rev.contentVariantId,
        revisionNumber: rev.revisionNumber,
        title: rev.title,
        caption: rev.caption,
        mediaAssetIds: rev.mediaAssetIds,
        changeSummary: rev.changeSummary,
        restoredFromRevision: rev.restoredFromRevision,
        createdBy: toActorDto(rev.createdBy),
        createdAt: rev.createdAt.toISOString(),
      })),
      approvals: variant.approvals.map((entry) => ({
        id: entry.id,
        contentVariantId: entry.contentVariantId,
        revisionNumber: entry.revisionNumber,
        action: entry.action,
        note: entry.note,
        actor: toActorDto(entry.actor),
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }

  async restoreVariantRevision(
    postId: string,
    platform: Platform,
    revisionNumber: number,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentVariantMutationResponse> {
    const variant = await this.prisma.contentVariant.findUnique({
      where: { contentPostId_platform: { contentPostId: postId, platform } },
    });
    if (!variant) {
      throw new NotFoundException(`${PLATFORM_CONTENT_RULES[platform].label} variant not found.`);
    }

    const target = await this.prisma.contentVariantRevision.findUnique({
      where: {
        contentVariantId_revisionNumber: {
          contentVariantId: variant.id,
          revisionNumber,
        },
      },
    });
    if (!target) {
      throw new NotFoundException(`Variant revision v${revisionNumber} not found.`);
    }

    const validMediaRows =
      target.mediaAssetIds.length > 0
        ? await this.prisma.mediaAsset.findMany({
            where: { id: { in: target.mediaAssetIds } },
            select: { id: true, category: true },
          })
        : [];
    const validMediaMap = new Map(validMediaRows.map((m) => [m.id, m.category]));
    const survivingMediaIds = target.mediaAssetIds.filter((id) => validMediaMap.has(id));
    const missingCount = target.mediaAssetIds.length - survivingMediaIds.length;
    const warnings =
      missingCount > 0
        ? [`${missingCount} previously attached media asset(s) no longer exist and were skipped.`]
        : undefined;

    const approvalInvalidated = variant.approvalStatus === 'APPROVED';
    const nextRevision = variant.currentRevision + 1;

    await this.prisma.$transaction(async (tx) => {
      await tx.contentVariant.update({
        where: { id: variant.id },
        data: {
          title: target.title,
          caption: target.caption,
          currentRevision: nextRevision,
          ...(approvalInvalidated
            ? {
                approvalStatus: 'UNAPPROVED',
                approvedRevision: null,
                approvedAt: null,
                approvedByUserId: null,
              }
            : {}),
        },
      });

      await tx.contentMediaAttachment.deleteMany({
        where: { contentVariantId: variant.id },
      });
      if (survivingMediaIds.length > 0) {
        await tx.contentMediaAttachment.createMany({
          data: survivingMediaIds.map((mediaAssetId, index) => ({
            contentPostId: postId,
            contentVariantId: variant.id,
            mediaAssetId,
            sortOrder: index,
          })),
        });
      }

      // Restoring ALWAYS creates a brand-new revision; prior history is preserved intact.
      await tx.contentVariantRevision.create({
        data: {
          contentVariantId: variant.id,
          revisionNumber: nextRevision,
          title: target.title,
          caption: target.caption,
          mediaAssetIds: survivingMediaIds,
          changeSummary: `Restored from revision v${revisionNumber}`,
          restoredFromRevision: revisionNumber,
          createdByUserId: actorUserId,
        },
      });

      if (approvalInvalidated) {
        await tx.contentVariantApproval.create({
          data: {
            contentVariantId: variant.id,
            revisionNumber: variant.approvedRevision ?? variant.currentRevision,
            action: 'REVOKED',
            note: `Approval invalidated automatically after restoring revision v${revisionNumber} as v${nextRevision}.`,
            actorUserId,
          },
        });
      }

      await tx.contentPost.update({
        where: { id: postId },
        data: { updatedAt: new Date() },
      });
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_VARIANT_REVISION_RESTORED',
      entityType: 'ContentVariant',
      entityId: variant.id,
      status: 'SUCCESS',
      metadata: {
        contentPostId: postId,
        platform,
        restoredFromRevision: revisionNumber,
        newRevision: nextRevision,
        approvalInvalidated,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      changed: true,
      approvalInvalidated,
      warnings,
      variant: await this.loadVariantById(variant.id),
    };
  }

  async approveVariant(
    postId: string,
    platform: Platform,
    input: ApproveVariantInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentVariantDto> {
    const variant = await this.prisma.contentVariant.findUnique({
      where: { contentPostId_platform: { contentPostId: postId, platform } },
      include: {
        attachments: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: ATTACHMENT_INCLUDE,
        },
      },
    });

    if (!variant) {
      throw new NotFoundException(`${PLATFORM_CONTENT_RULES[platform].label} variant not found.`);
    }

    if (input.revisionNumber !== variant.currentRevision) {
      throw new ConflictException(
        `Approval revision mismatch: requested v${input.revisionNumber}, but current revision is v${variant.currentRevision}. Reload and review the latest revision before approving.`,
      );
    }

    const issues = validateVariantContent(platform, {
      title: variant.title,
      caption: variant.caption,
      mediaCategories: variant.attachments.map((att) => att.mediaAsset.category),
    });

    if (issues.length > 0) {
      throw new BadRequestException({
        message: `Cannot approve invalid ${PLATFORM_CONTENT_RULES[platform].label} variant: ${issues[0]!.message}`,
        details: issues,
      });
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.contentVariant.update({
        where: { id: variant.id },
        data: {
          approvalStatus: 'APPROVED',
          approvedRevision: variant.currentRevision,
          approvedAt: now,
          approvedByUserId: actorUserId,
        },
      });

      await tx.contentVariantApproval.create({
        data: {
          contentVariantId: variant.id,
          revisionNumber: variant.currentRevision,
          action: 'APPROVED',
          note: input.note ?? null,
          actorUserId,
        },
      });
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_VARIANT_APPROVED',
      entityType: 'ContentVariant',
      entityId: variant.id,
      status: 'SUCCESS',
      metadata: {
        contentPostId: postId,
        platform,
        approvedRevision: variant.currentRevision,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.loadVariantById(variant.id);
  }

  async revokeVariantApproval(
    postId: string,
    platform: Platform,
    input: RevokeVariantApprovalInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<ContentVariantDto> {
    const variant = await this.prisma.contentVariant.findUnique({
      where: { contentPostId_platform: { contentPostId: postId, platform } },
    });

    if (!variant) {
      throw new NotFoundException(`${PLATFORM_CONTENT_RULES[platform].label} variant not found.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.contentVariant.update({
        where: { id: variant.id },
        data: {
          approvalStatus: 'REVOKED',
          approvedRevision: null,
          approvedAt: null,
          approvedByUserId: null,
        },
      });

      await tx.contentVariantApproval.create({
        data: {
          contentVariantId: variant.id,
          revisionNumber: variant.approvedRevision ?? variant.currentRevision,
          action: 'REVOKED',
          note: input.note ?? 'Approval explicitly revoked by administrator.',
          actorUserId,
        },
      });
    });

    await this.auditService.record({
      actorUserId,
      action: 'CONTENT_VARIANT_REVOKED',
      entityType: 'ContentVariant',
      entityId: variant.id,
      status: 'SUCCESS',
      metadata: {
        contentPostId: postId,
        platform,
        revokedFromRevision: variant.approvedRevision,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.loadVariantById(variant.id);
  }

  private async loadVariantById(variantId: string): Promise<ContentVariantDto> {
    const variant = await this.prisma.contentVariant.findUnique({
      where: { id: variantId },
      include: {
        approvedBy: { select: ACTOR_SELECT },
        attachments: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: ATTACHMENT_INCLUDE,
        },
        _count: { select: { revisions: true } },
      },
    });
    if (!variant) {
      throw new NotFoundException('Content variant not found.');
    }
    return toVariantDto(variant);
  }

  private async loadAndVerifyMediaAssets(
    mediaAssetIds: readonly string[],
  ): Promise<
    Map<string, { id: string; category: MediaAsset['category']; originalFilename: string }>
  > {
    if (mediaAssetIds.length === 0) {
      return new Map();
    }

    const rows = await this.prisma.mediaAsset.findMany({
      where: { id: { in: [...mediaAssetIds] } },
      select: { id: true, category: true, originalFilename: true },
    });

    const found = new Map(rows.map((r) => [r.id, r]));
    const missing = mediaAssetIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new BadRequestException({
        message: `Referenced media asset not found: ${missing[0]}`,
        details: missing.map((id) => ({
          field: 'mediaAssetIds',
          message: `Media asset ${id} does not exist.`,
        })),
      });
    }

    return found;
  }
}
