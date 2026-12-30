import type { AuditStatus, ConnectionStatus, Platform } from './platforms';
import type { BrandColors } from './schemas';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  database: 'connected' | 'disconnected';
}

export interface AuthUserDto {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthMeResponse {
  user: AuthUserDto;
  session: {
    id: string;
    expiresAt: string;
    createdAt: string;
  };
}

export interface BrandProfileDto {
  id: string;
  brandName: string;
  tagline: string | null;
  description: string | null;
  primaryWebsiteUrl: string | null;
  defaultTone: string | null;
  primaryLanguage: string;
  timezone: string;
  contentGuidelines: string | null;
  brandColors: BrandColors | null;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccountDto {
  id: string;
  platform: Platform;
  displayLabel: string;
  description: string;
  integrationNote: string;
  status: ConnectionStatus;
  externalHandle: string | null;
  externalAccountName: string | null;
  scopes: string[];
  tokenExpiresAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  updatedAt: string;
}

export interface AccountsListResponse {
  accounts: SocialAccountDto[];
  summary: {
    totalPlatforms: number;
    connectedCount: number;
    notConnectedCount: number;
  };
}

export interface AuditLogDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  status: AuditStatus;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  actor: {
    id: string;
    email: string;
    displayName: string;
  } | null;
  createdAt: string;
}

export interface AuditListResponse {
  items: AuditLogDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
  timestamp: string;
  path: string;
}

export interface MediaMetadataDto {
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  detectedFormat: string | null;
}

export interface MediaAssetDto {
  id: string;
  originalFilename: string;
  mimeType: string;
  category: 'IMAGE' | 'VIDEO' | 'AUDIO';
  fileSize: number;
  sha256Hash: string;
  processingStatus: 'READY' | 'PENDING' | 'PROCESSING' | 'FAILED';
  previewUrl: string;
  metadata: MediaMetadataDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface MediaSummaryDto {
  totalCount: number;
  imageCount: number;
  videoCount: number;
  audioCount: number;
  totalBytes: number;
}

export interface MediaListResponse {
  items: MediaAssetDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: MediaSummaryDto;
}

export interface MediaDuplicateErrorResponse extends ApiErrorResponse {
  duplicateAsset?: MediaAssetDto;
}

export interface ContentMediaAttachmentDto {
  id: string;
  contentPostId: string;
  contentVariantId: string | null;
  mediaAssetId: string;
  sortOrder: number;
  altText: string | null;
  mediaAsset: MediaAssetDto;
  createdAt: string;
}

export interface ContentActorDto {
  id: string;
  email: string;
  displayName: string;
}

export interface ContentVariantDto {
  id: string;
  contentPostId: string;
  platform: Platform;
  title: string | null;
  caption: string;
  currentRevision: number;
  approvalStatus: 'UNAPPROVED' | 'APPROVED' | 'REVOKED';
  approvedRevision: number | null;
  approvedAt: string | null;
  approvedBy: ContentActorDto | null;
  attachments: ContentMediaAttachmentDto[];
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPostSummaryDto {
  id: string;
  title: string;
  masterCaption: string;
  status: 'IDEA' | 'DRAFT' | 'IN_REVIEW' | 'READY';
  currentRevision: number;
  platforms: Platform[];
  approvedPlatforms: Platform[];
  variantSummaries: Array<{
    platform: Platform;
    approvalStatus: 'UNAPPROVED' | 'APPROVED' | 'REVOKED';
    currentRevision: number;
    approvedRevision: number | null;
    attachmentCount: number;
  }>;
  attachmentCount: number;
  primaryThumbnailUrl: string | null;
  primaryMediaCategory: 'IMAGE' | 'VIDEO' | 'AUDIO' | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPostDto {
  id: string;
  title: string;
  masterCaption: string;
  status: 'IDEA' | 'DRAFT' | 'IN_REVIEW' | 'READY';
  currentRevision: number;
  createdBy: ContentActorDto | null;
  attachments: ContentMediaAttachmentDto[];
  variants: ContentVariantDto[];
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContentListResponse {
  items: ContentPostSummaryDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalCount: number;
    ideaCount: number;
    draftCount: number;
    inReviewCount: number;
    readyCount: number;
  };
}

export interface ContentRevisionDto {
  id: string;
  contentPostId: string;
  revisionNumber: number;
  title: string;
  masterCaption: string;
  status: 'IDEA' | 'DRAFT' | 'IN_REVIEW' | 'READY';
  platforms: Platform[];
  mediaAssetIds: string[];
  changeSummary: string | null;
  restoredFromRevision: number | null;
  createdBy: ContentActorDto | null;
  createdAt: string;
}

export interface ContentVariantRevisionDto {
  id: string;
  contentVariantId: string;
  revisionNumber: number;
  title: string | null;
  caption: string;
  mediaAssetIds: string[];
  changeSummary: string | null;
  restoredFromRevision: number | null;
  createdBy: ContentActorDto | null;
  createdAt: string;
}

export interface ContentVariantApprovalDto {
  id: string;
  contentVariantId: string;
  revisionNumber: number;
  action: 'UNAPPROVED' | 'APPROVED' | 'REVOKED';
  note: string | null;
  actor: ContentActorDto | null;
  createdAt: string;
}

export interface ContentVariantHistoryResponse {
  platform: Platform;
  currentRevision: number;
  approvalStatus: 'UNAPPROVED' | 'APPROVED' | 'REVOKED';
  approvedRevision: number | null;
  revisions: ContentVariantRevisionDto[];
  approvals: ContentVariantApprovalDto[];
}

export interface ContentMutationResponse {
  changed: boolean;
  approvalInvalidated?: boolean;
  warnings?: string[];
  post: ContentPostDto;
}

export interface ContentVariantMutationResponse {
  changed: boolean;
  approvalInvalidated: boolean;
  warnings?: string[];
  variant: ContentVariantDto;
}
