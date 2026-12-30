import {
  PLATFORM_CONTENT_RULES,
  PLATFORM_METADATA,
  SUPPORTED_PLATFORMS,
  validateVariantContent,
  type AccountsListResponse,
  type ApproveVariantInput,
  type AttachMediaInput,
  type AuditListResponse,
  type AuditLogDto,
  type AuthMeResponse,
  type BrandProfileDto,
  type ContentListResponse,
  type ContentMediaAttachmentDto,
  type ContentMutationResponse,
  type ContentPostDto,
  type ContentPostSummaryDto,
  type ContentRevisionDto,
  type ContentSortDir,
  type ContentSortField,
  type ContentStatus,
  type ContentVariantApprovalDto,
  type ContentVariantDto,
  type ContentVariantHistoryResponse,
  type ContentVariantMutationResponse,
  type ContentVariantRevisionDto,
  type CreateContentPostInput,
  type HealthResponse,
  type MediaAssetDto,
  type MediaCategory,
  type MediaListResponse,
  type Platform,
  type RevokeVariantApprovalInput,
  type UpdateBrandProfileInput,
  type UpdateContentPostInput,
  type UpsertContentVariantInput,
} from '@dxr/shared';

function makeDemoSvgDataUri(
  title: string,
  subtitle: string,
  startHex: string,
  endHex: string,
): string {
  const safeTitle = title.replace(/[<>&"']/g, '');
  const safeSubtitle = subtitle.replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${startHex}"/>
        <stop offset="100%" stop-color="${endHex}"/>
      </linearGradient>
    </defs>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="820" cy="110" r="160" fill="rgba(255,255,255,0.08)"/>
    <circle cx="150" cy="460" r="190" fill="rgba(16,185,129,0.12)"/>
    <rect x="370" y="96" width="220" height="36" rx="18" fill="rgba(0,0,0,0.35)"/>
    <text x="480" y="119" text-anchor="middle" font-family="ui-sans-serif,system-ui,sans-serif" font-size="13" font-weight="600" fill="#a7f3d0">DEMO PREVIEW ASSET</text>
    <text x="480" y="275" text-anchor="middle" font-family="ui-sans-serif,system-ui,sans-serif" font-size="44" font-weight="700" fill="#ffffff">${safeTitle}</text>
    <text x="480" y="325" text-anchor="middle" font-family="ui-sans-serif,system-ui,sans-serif" font-size="22" fill="rgba(255,255,255,0.82)">${safeSubtitle}</text>
    <text x="480" y="440" text-anchor="middle" font-family="ui-monospace,monospace" font-size="15" fill="rgba(255,255,255,0.6)">DXR SocialFlow AI · Static Preview</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const NOW = new Date().toISOString();
const HOURS_AGO = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();

const DEMO_ACTOR = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'demo@dxr.preview',
  displayName: 'DXR Demo Visitor',
};

export function createDemoAuthSession(): AuthMeResponse {
  return {
    user: {
      ...DEMO_ACTOR,
      isActive: true,
      lastLoginAt: NOW,
      createdAt: HOURS_AGO(720),
    },
    session: {
      id: '00000000-0000-4000-8000-000000000002',
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
      createdAt: NOW,
    },
  };
}

const DEMO_MEDIA: MediaAssetDto[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    originalFilename: 'demo-studio-session-cover.png',
    mimeType: 'image/png',
    category: 'IMAGE',
    fileSize: 1_248_620,
    sha256Hash: 'demo000000000000000000000000000000000000000000000000000000000101',
    processingStatus: 'READY',
    previewUrl: makeDemoSvgDataUri(
      'Winter Studio Session',
      'DXR Analog Synth & Drum Rig',
      '#0f766e',
      '#0f172a',
    ),
    metadata: { width: 1920, height: 1080, durationSeconds: null, detectedFormat: 'PNG' },
    createdAt: HOURS_AGO(36),
    updatedAt: HOURS_AGO(36),
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    originalFilename: 'demo-launch-poster-4x5.jpg',
    mimeType: 'image/jpeg',
    category: 'IMAGE',
    fileSize: 842_110,
    sha256Hash: 'demo000000000000000000000000000000000000000000000000000000000102',
    processingStatus: 'READY',
    previewUrl: makeDemoSvgDataUri(
      'Creator Playbook 2027',
      'Multi-platform Content Workflow',
      '#1e293b',
      '#0d9488',
    ),
    metadata: { width: 1080, height: 1350, durationSeconds: null, detectedFormat: 'JPEG' },
    createdAt: HOURS_AGO(18),
    updatedAt: HOURS_AGO(18),
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    originalFilename: 'demo-behind-the-scenes.mp4',
    mimeType: 'video/mp4',
    category: 'VIDEO',
    fileSize: 18_432_000,
    sha256Hash: 'demo000000000000000000000000000000000000000000000000000000000103',
    processingStatus: 'READY',
    previewUrl: makeDemoSvgDataUri(
      'Video Asset (Demo)',
      'Real streaming requires backend API',
      '#134e4a',
      '#020617',
    ),
    metadata: { width: 1920, height: 1080, durationSeconds: null, detectedFormat: 'MP4' },
    createdAt: HOURS_AGO(10),
    updatedAt: HOURS_AGO(10),
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    originalFilename: 'demo-voice-broadcast.wav',
    mimeType: 'audio/wav',
    category: 'AUDIO',
    fileSize: 2_048_512,
    sha256Hash: 'demo000000000000000000000000000000000000000000000000000000000104',
    processingStatus: 'READY',
    previewUrl: makeDemoSvgDataUri(
      'Audio Asset (Demo)',
      'Real audio playback requires backend API',
      '#0f172a',
      '#115e59',
    ),
    metadata: { width: null, height: null, durationSeconds: null, detectedFormat: 'WAV' },
    createdAt: HOURS_AGO(4),
    updatedAt: HOURS_AGO(4),
  },
];

let demoBrand: BrandProfileDto = {
  id: '22222222-2222-4222-8222-222222222201',
  brandName: 'DXR Studios (Demo)',
  tagline: 'Independent creator workflow preview — edits stay in browser memory.',
  description:
    'Sample brand profile rendered in the public Cloudflare Pages static preview. Real profiles persist in PostgreSQL.',
  primaryWebsiteUrl: 'https://dxr-content-automation.pages.dev',
  defaultTone: 'Crisp, practical, creator-first',
  primaryLanguage: 'en',
  timezone: 'Asia/Kolkata',
  contentGuidelines:
    'Lead with one sharp insight. Keep Instagram hooks under 125 characters. No fabricated metrics.',
  brandColors: { primary: '#0F766E', secondary: '#0F172A', accent: '#10B981' },
  createdAt: HOURS_AGO(240),
  updatedAt: HOURS_AGO(3),
};

const demoAudit: AuditLogDto[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    action: 'CONTENT_VARIANT_APPROVED',
    entityType: 'ContentVariant',
    entityId: 'demo-post-1',
    status: 'SUCCESS',
    metadata: { demo: true, platform: 'INSTAGRAM', approvedRevision: 2 },
    ipAddress: null,
    userAgent: 'Demo Preview',
    actor: DEMO_ACTOR,
    createdAt: HOURS_AGO(2),
  },
  {
    id: '33333333-3333-4333-8333-333333333302',
    action: 'CONTENT_CREATED',
    entityType: 'ContentPost',
    entityId: 'demo-post-1',
    status: 'SUCCESS',
    metadata: { demo: true, title: 'DXR Winter Studio Session [Demo]' },
    ipAddress: null,
    userAgent: 'Demo Preview',
    actor: DEMO_ACTOR,
    createdAt: HOURS_AGO(6),
  },
  {
    id: '33333333-3333-4333-8333-333333333303',
    action: 'BRAND_PROFILE_UPDATED',
    entityType: 'BrandProfile',
    entityId: demoBrand.id,
    status: 'SUCCESS',
    metadata: { demo: true },
    ipAddress: null,
    userAgent: 'Demo Preview',
    actor: DEMO_ACTOR,
    createdAt: HOURS_AGO(12),
  },
];

function makeAttachment(
  postId: string,
  variantId: string | null,
  asset: MediaAssetDto,
  sortOrder: number,
): ContentMediaAttachmentDto {
  return {
    id: `att-${Math.random().toString(36).slice(2, 10)}`,
    contentPostId: postId,
    contentVariantId: variantId,
    mediaAssetId: asset.id,
    sortOrder,
    altText: null,
    mediaAsset: asset,
    createdAt: HOURS_AGO(6),
  };
}

function buildSeedPosts(): {
  posts: ContentPostDto[];
  postRevs: Record<string, ContentRevisionDto[]>;
  variantRevs: Record<string, ContentVariantRevisionDto[]>;
  variantApprovals: Record<string, ContentVariantApprovalDto[]>;
} {
  const post1Id = '44444444-4444-4444-8444-444444444401';
  const cover = DEMO_MEDIA[0]!;
  const poster = DEMO_MEDIA[1]!;

  const post1: ContentPostDto = {
    id: post1Id,
    title: 'DXR Winter Studio Session [Demo]',
    masterCaption:
      'Behind the scenes from our late-night analog synth and drum session. Full breakdown drops Friday.',
    status: 'IN_REVIEW',
    currentRevision: 2,
    createdBy: DEMO_ACTOR,
    attachments: [
      makeAttachment(post1Id, null, cover, 0),
      makeAttachment(post1Id, null, poster, 1),
    ],
    variants: [
      {
        id: 'var-1-ig',
        contentPostId: post1Id,
        platform: 'INSTAGRAM',
        title: null,
        caption:
          'Late-night analog synth session at DXR Studios.\n\nSwipe for rig notes, signal chain, and mic placement. #dxr #studio #demo',
        currentRevision: 2,
        approvalStatus: 'APPROVED',
        approvedRevision: 2,
        approvedAt: HOURS_AGO(2),
        approvedBy: DEMO_ACTOR,
        attachments: [
          makeAttachment(post1Id, 'var-1-ig', cover, 0),
          makeAttachment(post1Id, 'var-1-ig', poster, 1),
        ],
        revisionCount: 2,
        createdAt: HOURS_AGO(6),
        updatedAt: HOURS_AGO(2),
      },
      {
        id: 'var-1-fb',
        contentPostId: post1Id,
        platform: 'FACEBOOK',
        title: null,
        caption:
          'We spent the night tracking warm analog pads and live drums for the next DXR release. Preview the full breakdown this Friday.',
        currentRevision: 1,
        approvalStatus: 'UNAPPROVED',
        approvedRevision: null,
        approvedAt: null,
        approvedBy: null,
        attachments: [makeAttachment(post1Id, 'var-1-fb', cover, 0)],
        revisionCount: 1,
        createdAt: HOURS_AGO(6),
        updatedAt: HOURS_AGO(5),
      },
      {
        id: 'var-1-yt',
        contentPostId: post1Id,
        platform: 'YOUTUBE',
        title: 'Inside Our Late-Night Synth Recording Session | DXR',
        caption:
          'Full studio walkthrough covering synth routing, drum overhead placement, and mix prep.\n\nDemo preview only — publishing is disabled.',
        currentRevision: 1,
        approvalStatus: 'UNAPPROVED',
        approvedRevision: null,
        approvedAt: null,
        approvedBy: null,
        attachments: [makeAttachment(post1Id, 'var-1-yt', cover, 0)],
        revisionCount: 1,
        createdAt: HOURS_AGO(6),
        updatedAt: HOURS_AGO(4),
      },
      {
        id: 'var-1-wa',
        contentPostId: post1Id,
        platform: 'WHATSAPP_CHANNEL',
        title: null,
        caption:
          'Quick update from the studio! Full Winter Session breakdown drops Friday. React if you want the synth patch notes first.',
        currentRevision: 1,
        approvalStatus: 'UNAPPROVED',
        approvedRevision: null,
        approvedAt: null,
        approvedBy: null,
        attachments: [makeAttachment(post1Id, 'var-1-wa', poster, 0)],
        revisionCount: 1,
        createdAt: HOURS_AGO(6),
        updatedAt: HOURS_AGO(3),
      },
    ],
    revisionCount: 2,
    createdAt: HOURS_AGO(6),
    updatedAt: HOURS_AGO(2),
  };

  const post2Id = '44444444-4444-4444-8444-444444444402';
  const post2: ContentPostDto = {
    id: post2Id,
    title: 'Creator Workflow Checklist [Demo]',
    masterCaption:
      'One master draft, tailored cleanly for Instagram, Facebook, YouTube, and WhatsApp Channel — zero silent truncation.',
    status: 'DRAFT',
    currentRevision: 1,
    createdBy: DEMO_ACTOR,
    attachments: [makeAttachment(post2Id, null, poster, 0)],
    variants: [
      {
        id: 'var-2-ig',
        contentPostId: post2Id,
        platform: 'INSTAGRAM',
        title: null,
        caption:
          'One master draft, four native outputs. Never lose nuance to silent truncation. #creatorworkflow #demo',
        currentRevision: 1,
        approvalStatus: 'UNAPPROVED',
        approvedRevision: null,
        approvedAt: null,
        approvedBy: null,
        attachments: [makeAttachment(post2Id, 'var-2-ig', poster, 0)],
        revisionCount: 1,
        createdAt: HOURS_AGO(14),
        updatedAt: HOURS_AGO(14),
      },
    ],
    revisionCount: 1,
    createdAt: HOURS_AGO(14),
    updatedAt: HOURS_AGO(14),
  };

  return {
    posts: [post1, post2],
    postRevs: {
      [post1Id]: [
        {
          id: 'rev-1-2',
          contentPostId: post1Id,
          revisionNumber: 2,
          title: post1.title,
          masterCaption: post1.masterCaption,
          status: 'IN_REVIEW',
          platforms: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
          mediaAssetIds: [cover.id, poster.id],
          changeSummary: 'Moved draft to In Review (demo)',
          restoredFromRevision: null,
          createdBy: DEMO_ACTOR,
          createdAt: HOURS_AGO(2),
        },
        {
          id: 'rev-1-1',
          contentPostId: post1Id,
          revisionNumber: 1,
          title: post1.title,
          masterCaption: 'Initial draft notes from the winter synth session.',
          status: 'DRAFT',
          platforms: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
          mediaAssetIds: [cover.id],
          changeSummary: 'Initial demo draft created',
          restoredFromRevision: null,
          createdBy: DEMO_ACTOR,
          createdAt: HOURS_AGO(6),
        },
      ],
      [post2Id]: [
        {
          id: 'rev-2-1',
          contentPostId: post2Id,
          revisionNumber: 1,
          title: post2.title,
          masterCaption: post2.masterCaption,
          status: 'DRAFT',
          platforms: ['INSTAGRAM'],
          mediaAssetIds: [poster.id],
          changeSummary: 'Initial demo draft created',
          restoredFromRevision: null,
          createdBy: DEMO_ACTOR,
          createdAt: HOURS_AGO(14),
        },
      ],
    },
    variantRevs: {
      'var-1-ig': [
        {
          id: 'vrev-1-ig-2',
          contentVariantId: 'var-1-ig',
          revisionNumber: 2,
          title: null,
          caption: post1.variants[0]!.caption,
          mediaAssetIds: [cover.id, poster.id],
          changeSummary: 'Added hashtags and rig notes slide (demo)',
          restoredFromRevision: null,
          createdBy: DEMO_ACTOR,
          createdAt: HOURS_AGO(2),
        },
        {
          id: 'vrev-1-ig-1',
          contentVariantId: 'var-1-ig',
          revisionNumber: 1,
          title: null,
          caption: 'Late-night analog synth session at DXR Studios.',
          mediaAssetIds: [cover.id],
          changeSummary: 'Initial Instagram variant (demo)',
          restoredFromRevision: null,
          createdBy: DEMO_ACTOR,
          createdAt: HOURS_AGO(6),
        },
      ],
    },
    variantApprovals: {
      'var-1-ig': [
        {
          id: 'vapp-1-ig-1',
          contentVariantId: 'var-1-ig',
          revisionNumber: 2,
          action: 'APPROVED',
          note: 'Demo approval locked to exact revision v2.',
          actor: DEMO_ACTOR,
          createdAt: HOURS_AGO(2),
        },
      ],
    },
  };
}

const seed = buildSeedPosts();
let demoPosts: ContentPostDto[] = seed.posts;
const demoPostRevs = seed.postRevs;
const demoVariantRevs = seed.variantRevs;
const demoVariantApprovals = seed.variantApprovals;

function uid(): string {
  return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function logDemoAudit(action: string, entityType: string, entityId: string | null) {
  demoAudit.unshift({
    id: uid(),
    action,
    entityType,
    entityId,
    status: 'SUCCESS',
    metadata: { demo: true, ephemeral: true },
    ipAddress: null,
    userAgent: 'Demo Preview',
    actor: DEMO_ACTOR,
    createdAt: new Date().toISOString(),
  });
}

function findMedia(id: string): MediaAssetDto | undefined {
  return DEMO_MEDIA.find((m) => m.id === id);
}

function toSummary(post: ContentPostDto): ContentPostSummaryDto {
  const firstMaster = post.attachments[0]?.mediaAsset ?? null;
  const firstVariant = post.variants.flatMap((v) => v.attachments)[0]?.mediaAsset ?? null;
  const primary = firstMaster ?? firstVariant;

  return {
    id: post.id,
    title: post.title,
    masterCaption: post.masterCaption,
    status: post.status,
    currentRevision: post.currentRevision,
    platforms: post.variants.map((v) => v.platform),
    approvedPlatforms: post.variants
      .filter((v) => v.approvalStatus === 'APPROVED' && v.approvedRevision === v.currentRevision)
      .map((v) => v.platform),
    variantSummaries: post.variants.map((v) => ({
      platform: v.platform,
      approvalStatus: v.approvalStatus,
      currentRevision: v.currentRevision,
      approvedRevision: v.approvedRevision,
      attachmentCount: v.attachments.length,
    })),
    attachmentCount: post.attachments.length,
    primaryThumbnailUrl: primary?.previewUrl ?? null,
    primaryMediaCategory: primary?.category ?? null,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createDemoApi(makeError: (message: string, status: number) => Error) {
  return {
    health: async (): Promise<HealthResponse> => ({
      status: 'ok',
      service: 'dxr-socialflow-demo-preview',
      version: 'demo',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
    }),

    login: async () => createDemoAuthSession(),
    logout: async (): Promise<{ loggedOut: true }> => ({ loggedOut: true }),
    me: async () => createDemoAuthSession(),

    getBrand: async (): Promise<BrandProfileDto> => clone(demoBrand),

    updateBrand: async (body: UpdateBrandProfileInput): Promise<BrandProfileDto> => {
      demoBrand = {
        ...demoBrand,
        ...body,
        brandColors: body.brandColors === undefined ? demoBrand.brandColors : body.brandColors,
        updatedAt: new Date().toISOString(),
      };
      logDemoAudit('BRAND_PROFILE_UPDATED', 'BrandProfile', demoBrand.id);
      return clone(demoBrand);
    },

    getAccounts: async (): Promise<AccountsListResponse> => ({
      accounts: SUPPORTED_PLATFORMS.map((platform) => {
        const meta = PLATFORM_METADATA[platform];
        return {
          id: `demo-account-${platform}`,
          platform,
          displayLabel: meta.name,
          description: meta.description,
          integrationNote:
            'Account OAuth connections are disabled in the public static demo preview.',
          status: 'NOT_CONNECTED',
          externalHandle: null,
          externalAccountName: null,
          scopes: [],
          tokenExpiresAt: null,
          lastSyncedAt: null,
          lastError: null,
          updatedAt: demoBrand.updatedAt,
        };
      }),
      summary: {
        totalPlatforms: SUPPORTED_PLATFORMS.length,
        connectedCount: 0,
        notConnectedCount: SUPPORTED_PLATFORMS.length,
      },
    }),

    getAudit: async (params: {
      page?: number;
      limit?: number;
      action?: string;
      status?: string;
    }): Promise<AuditListResponse> => {
      const page = params.page ?? 1;
      const limit = params.limit ?? 20;
      const filtered = demoAudit.filter((entry) => {
        if (params.action && !entry.action.toLowerCase().includes(params.action.toLowerCase())) {
          return false;
        }
        if (params.status && entry.status !== params.status) return false;
        return true;
      });
      const start = (page - 1) * limit;
      return {
        items: clone(filtered.slice(start, start + limit)),
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        },
      };
    },

    listMedia: async (params: {
      page?: number;
      limit?: number;
      category?: MediaCategory;
      search?: string;
    }): Promise<MediaListResponse> => {
      const page = params.page ?? 1;
      const limit = params.limit ?? 24;
      const q = (params.search ?? '').trim().toLowerCase();
      const filtered = DEMO_MEDIA.filter((asset) => {
        if (params.category && asset.category !== params.category) return false;
        if (q && !asset.originalFilename.toLowerCase().includes(q)) return false;
        return true;
      });
      const start = (page - 1) * limit;
      return {
        items: clone(filtered.slice(start, start + limit)),
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        },
        summary: {
          totalCount: DEMO_MEDIA.length,
          imageCount: DEMO_MEDIA.filter((m) => m.category === 'IMAGE').length,
          videoCount: DEMO_MEDIA.filter((m) => m.category === 'VIDEO').length,
          audioCount: DEMO_MEDIA.filter((m) => m.category === 'AUDIO').length,
          totalBytes: DEMO_MEDIA.reduce((acc, m) => acc + m.fileSize, 0),
        },
      };
    },

    getMedia: async (id: string): Promise<MediaAssetDto> => {
      const asset = findMedia(id);
      if (!asset) throw makeError('Demo media asset not found.', 404);
      return clone(asset);
    },

    deleteMedia: async (): Promise<{ deleted: true; id: string }> => {
      throw makeError('Deleting media assets is disabled in the public static demo preview.', 403);
    },

    listContent: async (params: {
      page?: number;
      limit?: number;
      search?: string;
      status?: ContentStatus;
      platform?: Platform;
      sortBy?: ContentSortField;
      sortDir?: ContentSortDir;
    }): Promise<ContentListResponse> => {
      const page = params.page ?? 1;
      const limit = params.limit ?? 20;
      const q = (params.search ?? '').trim().toLowerCase();
      const filtered = demoPosts.filter((post) => {
        if (params.status && post.status !== params.status) return false;
        if (params.platform && !post.variants.some((v) => v.platform === params.platform)) {
          return false;
        }
        if (
          q &&
          !post.title.toLowerCase().includes(q) &&
          !post.masterCaption.toLowerCase().includes(q) &&
          !post.variants.some((v) => v.caption.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      });

      const sortBy = params.sortBy ?? 'updatedAt';
      const dir = params.sortDir === 'asc' ? 1 : -1;
      filtered.sort((a, b) => a[sortBy].localeCompare(b[sortBy]) * dir);

      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit).map(toSummary),
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        },
        summary: {
          totalCount: demoPosts.length,
          ideaCount: demoPosts.filter((p) => p.status === 'IDEA').length,
          draftCount: demoPosts.filter((p) => p.status === 'DRAFT').length,
          inReviewCount: demoPosts.filter((p) => p.status === 'IN_REVIEW').length,
          readyCount: demoPosts.filter((p) => p.status === 'READY').length,
        },
      };
    },

    getContent: async (id: string): Promise<ContentPostDto> => {
      const post = demoPosts.find((p) => p.id === id);
      if (!post) throw makeError('Demo content draft not found.', 404);
      return clone(post);
    },

    createContent: async (body: CreateContentPostInput): Promise<ContentPostDto> => {
      const id = uid();
      const ts = new Date().toISOString();
      const attachments = body.mediaAssetIds
        .map((mediaId, i) => {
          const asset = findMedia(mediaId);
          return asset ? makeAttachment(id, null, asset, i) : null;
        })
        .filter((x): x is ContentMediaAttachmentDto => Boolean(x));

      const variants: ContentVariantDto[] = body.platforms.map((platform) => {
        const vid = uid();
        const rule = PLATFORM_CONTENT_RULES[platform];
        const caption =
          body.masterCaption.length <= rule.captionMaxLength ? body.masterCaption : '';
        const title =
          rule.titleSupported && body.title.length <= rule.titleMaxLength ? body.title : null;
        demoVariantRevs[vid] = [
          {
            id: uid(),
            contentVariantId: vid,
            revisionNumber: 1,
            title,
            caption,
            mediaAssetIds: [],
            changeSummary: 'Initialized from master content (demo)',
            restoredFromRevision: null,
            createdBy: DEMO_ACTOR,
            createdAt: ts,
          },
        ];
        demoVariantApprovals[vid] = [];
        return {
          id: vid,
          contentPostId: id,
          platform,
          title,
          caption,
          currentRevision: 1,
          approvalStatus: 'UNAPPROVED',
          approvedRevision: null,
          approvedAt: null,
          approvedBy: null,
          attachments: [],
          revisionCount: 1,
          createdAt: ts,
          updatedAt: ts,
        };
      });

      const created: ContentPostDto = {
        id,
        title: body.title,
        masterCaption: body.masterCaption,
        status: body.status,
        currentRevision: 1,
        createdBy: DEMO_ACTOR,
        attachments,
        variants,
        revisionCount: 1,
        createdAt: ts,
        updatedAt: ts,
      };
      demoPosts.unshift(created);
      demoPostRevs[id] = [
        {
          id: uid(),
          contentPostId: id,
          revisionNumber: 1,
          title: created.title,
          masterCaption: created.masterCaption,
          status: created.status,
          platforms: body.platforms,
          mediaAssetIds: body.mediaAssetIds,
          changeSummary: 'Created in browser demo session',
          restoredFromRevision: null,
          createdBy: DEMO_ACTOR,
          createdAt: ts,
        },
      ];
      logDemoAudit('CONTENT_CREATED', 'ContentPost', id);
      return clone(created);
    },

    updateContent: async (
      id: string,
      body: UpdateContentPostInput,
    ): Promise<ContentMutationResponse> => {
      const post = demoPosts.find((p) => p.id === id);
      if (!post) throw makeError('Demo content draft not found.', 404);

      const ts = new Date().toISOString();
      if (body.title !== undefined) post.title = body.title;
      if (body.masterCaption !== undefined) post.masterCaption = body.masterCaption;
      if (body.status !== undefined) post.status = body.status;
      if (body.mediaAssetIds !== undefined) {
        post.attachments = body.mediaAssetIds
          .map((mid, i) => {
            const asset = findMedia(mid);
            return asset ? makeAttachment(id, null, asset, i) : null;
          })
          .filter((x): x is ContentMediaAttachmentDto => Boolean(x));
      }
      if (body.platforms !== undefined) {
        const keep = new Set(body.platforms);
        post.variants = post.variants.filter((v) => keep.has(v.platform));
        for (const p of body.platforms) {
          if (!post.variants.some((v) => v.platform === p)) {
            const vid = uid();
            const rule = PLATFORM_CONTENT_RULES[p];
            const caption =
              post.masterCaption.length <= rule.captionMaxLength ? post.masterCaption : '';
            const title =
              rule.titleSupported && post.title.length <= rule.titleMaxLength ? post.title : null;
            post.variants.push({
              id: vid,
              contentPostId: id,
              platform: p,
              title,
              caption,
              currentRevision: 1,
              approvalStatus: 'UNAPPROVED',
              approvedRevision: null,
              approvedAt: null,
              approvedBy: null,
              attachments: [],
              revisionCount: 1,
              createdAt: ts,
              updatedAt: ts,
            });
            demoVariantRevs[vid] = [
              {
                id: uid(),
                contentVariantId: vid,
                revisionNumber: 1,
                title,
                caption,
                mediaAssetIds: [],
                changeSummary: 'Platform variant added (demo)',
                restoredFromRevision: null,
                createdBy: DEMO_ACTOR,
                createdAt: ts,
              },
            ];
            demoVariantApprovals[vid] = [];
          }
        }
      }

      post.currentRevision += 1;
      post.updatedAt = ts;
      const revs = (demoPostRevs[id] ??= []);
      revs.unshift({
        id: uid(),
        contentPostId: id,
        revisionNumber: post.currentRevision,
        title: post.title,
        masterCaption: post.masterCaption,
        status: post.status,
        platforms: post.variants.map((v) => v.platform),
        mediaAssetIds: post.attachments.map((a) => a.mediaAssetId),
        changeSummary: body.changeSummary ?? 'Updated in demo session',
        restoredFromRevision: null,
        createdBy: DEMO_ACTOR,
        createdAt: ts,
      });
      post.revisionCount = revs.length;
      return { changed: true, post: clone(post) };
    },

    deleteContent: async (id: string): Promise<{ deleted: true; id: string }> => {
      demoPosts = demoPosts.filter((p) => p.id !== id);
      logDemoAudit('CONTENT_DELETED', 'ContentPost', id);
      return { deleted: true, id };
    },

    duplicateContent: async (id: string): Promise<ContentPostDto> => {
      const source = demoPosts.find((p) => p.id === id);
      if (!source) throw makeError('Demo content draft not found.', 404);
      const copy = await createDemoApi(makeError).createContent({
        title: `Copy of ${source.title}`.slice(0, 200),
        masterCaption: source.masterCaption,
        status: 'DRAFT',
        platforms: source.variants.map((v) => v.platform),
        mediaAssetIds: source.attachments.map((a) => a.mediaAssetId),
      });
      return copy;
    },

    upsertVariant: async (
      postId: string,
      platform: Platform,
      body: UpsertContentVariantInput,
    ): Promise<ContentVariantMutationResponse> => {
      const post = demoPosts.find((p) => p.id === postId);
      if (!post) throw makeError('Demo content draft not found.', 404);

      const mediaCategories = body.mediaAssetIds
        .map((mid) => findMedia(mid)?.category)
        .filter((c): c is MediaCategory => Boolean(c));
      const issues = validateVariantContent(platform, {
        title: body.title ?? null,
        caption: body.caption,
        mediaCategories,
      });
      if (issues.length > 0) {
        throw makeError(issues[0]!.message, 400);
      }

      const ts = new Date().toISOString();
      let variant = post.variants.find((v) => v.platform === platform);
      const approvalInvalidated = variant?.approvalStatus === 'APPROVED';

      if (!variant) {
        const vid = uid();
        variant = {
          id: vid,
          contentPostId: postId,
          platform,
          title: PLATFORM_CONTENT_RULES[platform].titleSupported ? (body.title ?? null) : null,
          caption: body.caption,
          currentRevision: 1,
          approvalStatus: 'UNAPPROVED',
          approvedRevision: null,
          approvedAt: null,
          approvedBy: null,
          attachments: body.mediaAssetIds
            .map((mid, i) => {
              const asset = findMedia(mid);
              return asset ? makeAttachment(postId, vid, asset, i) : null;
            })
            .filter((x): x is ContentMediaAttachmentDto => Boolean(x)),
          revisionCount: 1,
          createdAt: ts,
          updatedAt: ts,
        };
        post.variants.push(variant);
      } else {
        variant.title = PLATFORM_CONTENT_RULES[platform].titleSupported
          ? (body.title ?? null)
          : null;
        variant.caption = body.caption;
        variant.attachments = body.mediaAssetIds
          .map((mid, i) => {
            const asset = findMedia(mid);
            return asset ? makeAttachment(postId, variant!.id, asset, i) : null;
          })
          .filter((x): x is ContentMediaAttachmentDto => Boolean(x));
        variant.currentRevision += 1;
        variant.updatedAt = ts;
        if (approvalInvalidated) {
          const prevApproved = variant.approvedRevision ?? variant.currentRevision - 1;
          variant.approvalStatus = 'UNAPPROVED';
          variant.approvedRevision = null;
          variant.approvedAt = null;
          variant.approvedBy = null;
          (demoVariantApprovals[variant.id] ??= []).unshift({
            id: uid(),
            contentVariantId: variant.id,
            revisionNumber: prevApproved,
            action: 'REVOKED',
            note: `Approval invalidated automatically after edit to v${variant.currentRevision}.`,
            actor: DEMO_ACTOR,
            createdAt: ts,
          });
        }
      }

      const revs = (demoVariantRevs[variant.id] ??= []);
      revs.unshift({
        id: uid(),
        contentVariantId: variant.id,
        revisionNumber: variant.currentRevision,
        title: variant.title,
        caption: variant.caption,
        mediaAssetIds: body.mediaAssetIds,
        changeSummary: body.changeSummary ?? 'Updated platform variant (demo)',
        restoredFromRevision: null,
        createdBy: DEMO_ACTOR,
        createdAt: ts,
      });
      variant.revisionCount = revs.length;
      post.updatedAt = ts;
      return { changed: true, approvalInvalidated, variant: clone(variant) };
    },

    deleteVariant: async (postId: string, platform: Platform): Promise<ContentPostDto> => {
      const post = demoPosts.find((p) => p.id === postId);
      if (!post) throw makeError('Demo content draft not found.', 404);
      post.variants = post.variants.filter((v) => v.platform !== platform);
      return clone(post);
    },

    attachMedia: async (postId: string, body: AttachMediaInput): Promise<ContentPostDto> => {
      const post = demoPosts.find((p) => p.id === postId);
      if (!post) throw makeError('Demo content draft not found.', 404);
      const asset = findMedia(body.mediaAssetId);
      if (!asset) throw makeError('Demo media asset not found.', 404);
      if (!body.platform) {
        post.attachments.push(makeAttachment(postId, null, asset, post.attachments.length));
      }
      return clone(post);
    },

    detachMedia: async (postId: string, attachmentId: string): Promise<ContentPostDto> => {
      const post = demoPosts.find((p) => p.id === postId);
      if (!post) throw makeError('Demo content draft not found.', 404);
      post.attachments = post.attachments.filter((a) => a.id !== attachmentId);
      return clone(post);
    },

    getContentRevisions: async (postId: string): Promise<ContentRevisionDto[]> =>
      clone(demoPostRevs[postId] ?? []),

    restoreContentRevision: async (
      postId: string,
      revisionNumber: number,
    ): Promise<ContentMutationResponse> => {
      const post = demoPosts.find((p) => p.id === postId);
      const rev = (demoPostRevs[postId] ?? []).find((r) => r.revisionNumber === revisionNumber);
      if (!post || !rev) throw makeError('Revision not found.', 404);
      const ts = new Date().toISOString();
      post.title = rev.title;
      post.masterCaption = rev.masterCaption;
      post.status = rev.status;
      post.currentRevision += 1;
      post.updatedAt = ts;
      (demoPostRevs[postId] ??= []).unshift({
        id: uid(),
        contentPostId: postId,
        revisionNumber: post.currentRevision,
        title: rev.title,
        masterCaption: rev.masterCaption,
        status: rev.status,
        platforms: post.variants.map((v) => v.platform),
        mediaAssetIds: rev.mediaAssetIds,
        changeSummary: `Restored from revision v${revisionNumber} (demo)`,
        restoredFromRevision: revisionNumber,
        createdBy: DEMO_ACTOR,
        createdAt: ts,
      });
      post.revisionCount = demoPostRevs[postId]!.length;
      return { changed: true, post: clone(post) };
    },

    getVariantHistory: async (
      postId: string,
      platform: Platform,
    ): Promise<ContentVariantHistoryResponse> => {
      const post = demoPosts.find((p) => p.id === postId);
      const variant = post?.variants.find((v) => v.platform === platform);
      if (!variant) throw makeError('Variant not found.', 404);
      return {
        platform,
        currentRevision: variant.currentRevision,
        approvalStatus: variant.approvalStatus,
        approvedRevision: variant.approvedRevision,
        revisions: clone(demoVariantRevs[variant.id] ?? []),
        approvals: clone(demoVariantApprovals[variant.id] ?? []),
      };
    },

    restoreVariantRevision: async (
      postId: string,
      platform: Platform,
      revisionNumber: number,
    ): Promise<ContentVariantMutationResponse> => {
      const post = demoPosts.find((p) => p.id === postId);
      const variant = post?.variants.find((v) => v.platform === platform);
      if (!post || !variant) throw makeError('Variant not found.', 404);
      const rev = (demoVariantRevs[variant.id] ?? []).find(
        (r) => r.revisionNumber === revisionNumber,
      );
      if (!rev) throw makeError('Variant revision not found.', 404);
      const ts = new Date().toISOString();
      const approvalInvalidated = variant.approvalStatus === 'APPROVED';
      variant.title = rev.title;
      variant.caption = rev.caption;
      variant.attachments = rev.mediaAssetIds
        .map((mid, i) => {
          const asset = findMedia(mid);
          return asset ? makeAttachment(postId, variant.id, asset, i) : null;
        })
        .filter((x): x is ContentMediaAttachmentDto => Boolean(x));
      variant.currentRevision += 1;
      variant.updatedAt = ts;
      if (approvalInvalidated) {
        variant.approvalStatus = 'UNAPPROVED';
        variant.approvedRevision = null;
        variant.approvedAt = null;
        variant.approvedBy = null;
      }
      (demoVariantRevs[variant.id] ??= []).unshift({
        id: uid(),
        contentVariantId: variant.id,
        revisionNumber: variant.currentRevision,
        title: rev.title,
        caption: rev.caption,
        mediaAssetIds: rev.mediaAssetIds,
        changeSummary: `Restored from revision v${revisionNumber} (demo)`,
        restoredFromRevision: revisionNumber,
        createdBy: DEMO_ACTOR,
        createdAt: ts,
      });
      variant.revisionCount = demoVariantRevs[variant.id]!.length;
      return { changed: true, approvalInvalidated, variant: clone(variant) };
    },

    approveVariant: async (
      postId: string,
      platform: Platform,
      body: ApproveVariantInput,
    ): Promise<ContentVariantDto> => {
      const post = demoPosts.find((p) => p.id === postId);
      const variant = post?.variants.find((v) => v.platform === platform);
      if (!variant) throw makeError('Variant not found.', 404);
      if (body.revisionNumber !== variant.currentRevision) {
        throw makeError('Revision mismatch. Reload and approve the latest revision.', 409);
      }
      const ts = new Date().toISOString();
      variant.approvalStatus = 'APPROVED';
      variant.approvedRevision = variant.currentRevision;
      variant.approvedAt = ts;
      variant.approvedBy = DEMO_ACTOR;
      (demoVariantApprovals[variant.id] ??= []).unshift({
        id: uid(),
        contentVariantId: variant.id,
        revisionNumber: variant.currentRevision,
        action: 'APPROVED',
        note: body.note ?? null,
        actor: DEMO_ACTOR,
        createdAt: ts,
      });
      logDemoAudit('CONTENT_VARIANT_APPROVED', 'ContentVariant', variant.id);
      return clone(variant);
    },

    revokeVariantApproval: async (
      postId: string,
      platform: Platform,
      body: RevokeVariantApprovalInput,
    ): Promise<ContentVariantDto> => {
      const post = demoPosts.find((p) => p.id === postId);
      const variant = post?.variants.find((v) => v.platform === platform);
      if (!variant) throw makeError('Variant not found.', 404);
      const ts = new Date().toISOString();
      const prev = variant.approvedRevision ?? variant.currentRevision;
      variant.approvalStatus = 'REVOKED';
      variant.approvedRevision = null;
      variant.approvedAt = null;
      variant.approvedBy = null;
      (demoVariantApprovals[variant.id] ??= []).unshift({
        id: uid(),
        contentVariantId: variant.id,
        revisionNumber: prev,
        action: 'REVOKED',
        note: body.note ?? 'Approval revoked in demo session.',
        actor: DEMO_ACTOR,
        createdAt: ts,
      });
      logDemoAudit('CONTENT_VARIANT_REVOKED', 'ContentVariant', variant.id);
      return clone(variant);
    },
  };
}
