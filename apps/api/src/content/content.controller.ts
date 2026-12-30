import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  ApproveVariantSchema,
  AttachMediaSchema,
  ContentQuerySchema,
  CreateContentPostSchema,
  PlatformSchema,
  RevokeVariantApprovalSchema,
  UpdateContentPostSchema,
  UpsertContentVariantSchema,
  type ApproveVariantInput,
  type AttachMediaInput,
  type ContentListResponse,
  type ContentMutationResponse,
  type ContentPostDto,
  type ContentQueryInput,
  type ContentRevisionDto,
  type ContentVariantDto,
  type ContentVariantHistoryResponse,
  type ContentVariantMutationResponse,
  type CreateContentPostInput,
  type Platform,
  type RevokeVariantApprovalInput,
  type UpdateContentPostInput,
  type UpsertContentVariantInput,
} from '@dxr/shared';
import { type AuthContext, extractRequestClientMeta } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SessionGuard } from '../auth/session.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ContentService } from './content.service';

function parsePlatformParam(raw: string): Platform {
  const result = PlatformSchema.safeParse(raw);
  if (!result.success) {
    throw new BadRequestException(
      `Unsupported platform "${raw}". Allowed: INSTAGRAM, FACEBOOK, YOUTUBE, WHATSAPP_CHANNEL.`,
    );
  }
  return result.data;
}

@ApiTags('content')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('content')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get()
  @ApiOperation({ summary: 'List paginated content posts with search, filters, and sorting' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['IDEA', 'DRAFT', 'IN_REVIEW', 'READY'] })
  @ApiQuery({
    name: 'platform',
    required: false,
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiQuery({ name: 'sortBy', required: false, enum: ['updatedAt', 'createdAt', 'title'] })
  @ApiQuery({ name: 'sortDir', required: false, enum: ['asc', 'desc'] })
  async list(
    @Query(new ZodValidationPipe(ContentQuerySchema)) query: ContentQueryInput,
  ): Promise<ContentListResponse> {
    return this.contentService.list(query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new content post draft with optional platform variants' })
  async create(
    @Body(new ZodValidationPipe(CreateContentPostSchema)) body: CreateContentPostInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentPostDto> {
    return this.contentService.create(body, auth.user.id, extractRequestClientMeta(request));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Fetch a content post with master media and all platform variants' })
  async getById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<ContentPostDto> {
    return this.contentService.getById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update master content post, status, platforms, or master media' })
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(UpdateContentPostSchema)) body: UpdateContentPostInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentMutationResponse> {
    return this.contentService.update(id, body, auth.user.id, extractRequestClientMeta(request));
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a content post and its variants, revisions, and attachments' })
  async remove(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<{ deleted: true; id: string }> {
    return this.contentService.delete(id, auth.user.id, extractRequestClientMeta(request));
  }

  @Post(':id/duplicate')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Duplicate a content post as a new unapproved draft at revision 1' })
  async duplicate(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentPostDto> {
    return this.contentService.duplicate(id, auth.user.id, extractRequestClientMeta(request));
  }

  @Put(':id/variants/:platform')
  @ApiParam({
    name: 'platform',
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiOperation({
    summary: 'Create or update a platform-specific content variant (invalidates prior approval)',
  })
  async upsertVariant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('platform') platformParam: string,
    @Body(new ZodValidationPipe(UpsertContentVariantSchema)) body: UpsertContentVariantInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentVariantMutationResponse> {
    const platform = parsePlatformParam(platformParam);
    return this.contentService.upsertVariant(
      id,
      platform,
      body,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Delete(':id/variants/:platform')
  @ApiParam({
    name: 'platform',
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiOperation({ summary: 'Remove a platform variant from a content post' })
  async removeVariant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('platform') platformParam: string,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentPostDto> {
    const platform = parsePlatformParam(platformParam);
    return this.contentService.deleteVariant(
      id,
      platform,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Post(':id/attachments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Attach an uploaded MediaAsset to a post or platform variant' })
  async attachMedia(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(AttachMediaSchema)) body: AttachMediaInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentPostDto> {
    return this.contentService.attachMedia(
      id,
      body,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Delete(':id/attachments/:attachmentId')
  @ApiOperation({ summary: 'Detach a media attachment from a post or platform variant' })
  async detachMedia(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('attachmentId', new ParseUUIDPipe({ version: '4' })) attachmentId: string,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentPostDto> {
    return this.contentService.detachMedia(
      id,
      attachmentId,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Get(':id/revisions')
  @ApiOperation({ summary: 'List revision history for a content post (newest first)' })
  async getPostRevisions(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<ContentRevisionDto[]> {
    return this.contentService.getPostRevisions(id);
  }

  @Post(':id/revisions/:revisionNumber/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Restore a previous post revision by creating a new revision (history preserved)',
  })
  async restorePostRevision(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('revisionNumber', ParseIntPipe) revisionNumber: number,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentMutationResponse> {
    return this.contentService.restorePostRevision(
      id,
      revisionNumber,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Get(':id/variants/:platform/revisions')
  @ApiParam({
    name: 'platform',
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiOperation({ summary: 'List revision and approval history for a platform variant' })
  async getVariantHistory(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('platform') platformParam: string,
  ): Promise<ContentVariantHistoryResponse> {
    const platform = parsePlatformParam(platformParam);
    return this.contentService.getVariantHistory(id, platform);
  }

  @Post(':id/variants/:platform/revisions/:revisionNumber/restore')
  @HttpCode(HttpStatus.OK)
  @ApiParam({
    name: 'platform',
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiOperation({
    summary:
      'Restore a previous variant revision as a new revision (invalidates any existing approval)',
  })
  async restoreVariantRevision(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('platform') platformParam: string,
    @Param('revisionNumber', ParseIntPipe) revisionNumber: number,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentVariantMutationResponse> {
    const platform = parsePlatformParam(platformParam);
    return this.contentService.restoreVariantRevision(
      id,
      platform,
      revisionNumber,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Post(':id/variants/:platform/approve')
  @HttpCode(HttpStatus.OK)
  @ApiParam({
    name: 'platform',
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiOperation({
    summary: 'Explicitly approve an exact revision of a platform variant (no publishing)',
  })
  async approveVariant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('platform') platformParam: string,
    @Body(new ZodValidationPipe(ApproveVariantSchema)) body: ApproveVariantInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentVariantDto> {
    const platform = parsePlatformParam(platformParam);
    return this.contentService.approveVariant(
      id,
      platform,
      body,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Post(':id/variants/:platform/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiParam({
    name: 'platform',
    enum: ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
  })
  @ApiOperation({ summary: 'Explicitly revoke approval on a platform variant' })
  async revokeVariant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('platform') platformParam: string,
    @Body(new ZodValidationPipe(RevokeVariantApprovalSchema)) body: RevokeVariantApprovalInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<ContentVariantDto> {
    const platform = parsePlatformParam(platformParam);
    return this.contentService.revokeVariantApproval(
      id,
      platform,
      body,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }
}
