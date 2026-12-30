import { Injectable } from '@nestjs/common';
import type { BrandColors, BrandProfileDto, UpdateBrandProfileInput } from '@dxr/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestClientMeta } from '../auth/auth.types';
import { Prisma, type BrandProfile } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const SINGLETON_KEY = 'default';

function toBrandProfileDto(profile: BrandProfile): BrandProfileDto {
  return {
    id: profile.id,
    brandName: profile.brandName,
    tagline: profile.tagline,
    description: profile.description,
    primaryWebsiteUrl: profile.primaryWebsiteUrl,
    defaultTone: profile.defaultTone,
    primaryLanguage: profile.primaryLanguage,
    timezone: profile.timezone,
    contentGuidelines: profile.contentGuidelines,
    brandColors:
      profile.brandColors &&
      typeof profile.brandColors === 'object' &&
      !Array.isArray(profile.brandColors)
        ? (profile.brandColors as BrandColors)
        : null,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

@Injectable()
export class BrandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getOrCreateProfile(): Promise<BrandProfileDto> {
    const profile = await this.prisma.brandProfile.upsert({
      where: { singletonKey: SINGLETON_KEY },
      update: {},
      create: {
        singletonKey: SINGLETON_KEY,
        brandName: 'DXR Studios',
        tagline: 'Independent Music, Creative Technology & Digital Projects',
        primaryLanguage: 'en',
        timezone: 'UTC',
      },
    });
    return toBrandProfileDto(profile);
  }

  async updateProfile(
    input: UpdateBrandProfileInput,
    actorUserId: string,
    meta: RequestClientMeta,
  ): Promise<BrandProfileDto> {
    const data: Prisma.BrandProfileUpdateInput = {
      updatedBy: { connect: { id: actorUserId } },
    };

    if (input.brandName !== undefined) data.brandName = input.brandName;
    if (input.tagline !== undefined) data.tagline = input.tagline;
    if (input.description !== undefined) data.description = input.description;
    if (input.primaryWebsiteUrl !== undefined) data.primaryWebsiteUrl = input.primaryWebsiteUrl;
    if (input.defaultTone !== undefined) data.defaultTone = input.defaultTone;
    if (input.primaryLanguage !== undefined) data.primaryLanguage = input.primaryLanguage;
    if (input.timezone !== undefined) data.timezone = input.timezone;
    if (input.contentGuidelines !== undefined) data.contentGuidelines = input.contentGuidelines;
    if (input.brandColors !== undefined) {
      data.brandColors =
        input.brandColors === null ? Prisma.DbNull : (input.brandColors as Prisma.InputJsonValue);
    }

    const profile = await this.prisma.brandProfile.upsert({
      where: { singletonKey: SINGLETON_KEY },
      update: data,
      create: {
        singletonKey: SINGLETON_KEY,
        brandName: input.brandName ?? 'DXR Studios',
        tagline: input.tagline ?? null,
        description: input.description ?? null,
        primaryWebsiteUrl: input.primaryWebsiteUrl ?? null,
        defaultTone: input.defaultTone ?? null,
        primaryLanguage: input.primaryLanguage ?? 'en',
        timezone: input.timezone ?? 'UTC',
        contentGuidelines: input.contentGuidelines ?? null,
        brandColors:
          input.brandColors === undefined || input.brandColors === null
            ? undefined
            : (input.brandColors as Prisma.InputJsonValue),
        updatedBy: { connect: { id: actorUserId } },
      },
    });

    await this.auditService.record({
      actorUserId,
      action: 'BRAND_PROFILE_UPDATED',
      entityType: 'BrandProfile',
      entityId: profile.id,
      status: 'SUCCESS',
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toBrandProfileDto(profile);
  }
}
