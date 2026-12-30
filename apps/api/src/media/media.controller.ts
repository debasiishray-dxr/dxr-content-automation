import { randomUUID } from 'node:crypto';
import * as path from 'node:path';
import { mkdirSync } from 'node:fs';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { diskStorage } from 'multer';
import {
  MEDIA_GLOBAL_MAX_UPLOAD_BYTES,
  MediaQuerySchema,
  type MediaAssetDto,
  type MediaListResponse,
  type MediaQueryInput,
} from '@dxr/shared';
import { type AuthContext, extractRequestClientMeta } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SessionGuard } from '../auth/session.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { buildContentDispositionFilename, parseByteRange } from './media-validation';
import { MediaService } from './media.service';

function resolveStagingDir(): string {
  const dir = path.resolve(process.env.MEDIA_STORAGE_DIR ?? './var/media-storage', '.tmp');
  mkdirSync(dir, { recursive: true, mode: 0o750 });
  return dir;
}

@ApiTags('media')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get()
  @ApiOperation({
    summary: 'List paginated uploaded media assets with search and category filters',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'category', required: false, enum: ['IMAGE', 'VIDEO', 'AUDIO'] })
  @ApiQuery({ name: 'search', required: false, type: String })
  async list(
    @Query(new ZodValidationPipe(MediaQuerySchema)) query: MediaQueryInput,
  ): Promise<MediaListResponse> {
    return this.mediaService.list(query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          cb(null, resolveStagingDir());
        },
        filename: (_req, _file, cb) => {
          cb(null, `${randomUUID()}.upload`);
        },
      }),
      limits: {
        fileSize: MEDIA_GLOBAL_MAX_UPLOAD_BYTES,
        files: 1,
        fields: 8,
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload a single validated image, video, or audio asset' })
  @ApiResponse({ status: 201, description: 'Media asset uploaded and validated.' })
  @ApiResponse({
    status: 400,
    description: 'Unsupported format, dangerous extension, or invalid file signature.',
  })
  @ApiResponse({ status: 409, description: 'Duplicate file detected via SHA-256 hash.' })
  @ApiResponse({ status: 413, description: 'File exceeds allowed category/global size limit.' })
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<MediaAssetDto> {
    return this.mediaService.uploadFromStagedFile(
      file,
      auth.user.id,
      extractRequestClientMeta(request),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get metadata for a single media asset' })
  async getOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<MediaAssetDto> {
    return this.mediaService.getById(id);
  }

  @Get(':id/preview')
  @ApiOperation({ summary: 'Stream an authenticated media preview (supports HTTP Range requests)' })
  async preview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const { asset, fileSize } = await this.mediaService.getPreviewTarget(id);

    response.setHeader('Content-Type', asset.mimeType);
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, max-age=300');
    response.setHeader(
      'Content-Disposition',
      buildContentDispositionFilename(asset.originalFilename),
    );

    const rangeHeader = request.headers.range;
    if (rangeHeader) {
      const parsedRange = parseByteRange(rangeHeader, fileSize);
      if (!parsedRange) {
        response.setHeader('Content-Range', `bytes */${fileSize}`);
        response.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE).end();
        return;
      }

      const chunkSize = parsedRange.end - parsedRange.start + 1;
      response.status(HttpStatus.PARTIAL_CONTENT);
      response.setHeader(
        'Content-Range',
        `bytes ${parsedRange.start}-${parsedRange.end}/${fileSize}`,
      );
      response.setHeader('Content-Length', String(chunkSize));

      const stream = await this.mediaService.openStream(asset.storageKey, parsedRange);
      stream.pipe(response);
      return;
    }

    response.status(HttpStatus.OK);
    response.setHeader('Content-Length', String(fileSize));
    const stream = await this.mediaService.openStream(asset.storageKey);
    stream.pipe(response);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a media asset record and its stored file' })
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<{ deleted: true; id: string }> {
    return this.mediaService.delete(id, auth.user.id, extractRequestClientMeta(request));
  }
}
