import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  UpdateBrandProfileSchema,
  type BrandProfileDto,
  type UpdateBrandProfileInput,
} from '@dxr/shared';
import { type AuthContext, extractRequestClientMeta } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SessionGuard } from '../auth/session.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BrandService } from './brand.service';

@ApiTags('brand')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('brand')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  @Get()
  @ApiOperation({ summary: 'Fetch the DXR singleton brand profile' })
  async getBrand(): Promise<BrandProfileDto> {
    return this.brandService.getOrCreateProfile();
  }

  @Patch()
  @ApiOperation({ summary: 'Update the DXR singleton brand profile' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        brandName: { type: 'string' },
        tagline: { type: 'string', nullable: true },
        description: { type: 'string', nullable: true },
        primaryWebsiteUrl: { type: 'string', nullable: true },
        defaultTone: { type: 'string', nullable: true },
        primaryLanguage: { type: 'string' },
        timezone: { type: 'string' },
        contentGuidelines: { type: 'string', nullable: true },
        brandColors: {
          type: 'object',
          nullable: true,
          properties: {
            primary: { type: 'string' },
            secondary: { type: 'string' },
            accent: { type: 'string' },
          },
        },
      },
    },
  })
  async updateBrand(
    @Body(new ZodValidationPipe(UpdateBrandProfileSchema)) body: UpdateBrandProfileInput,
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
  ): Promise<BrandProfileDto> {
    return this.brandService.updateProfile(body, auth.user.id, extractRequestClientMeta(request));
  }
}
