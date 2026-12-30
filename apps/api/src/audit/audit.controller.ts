import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuditQuerySchema, type AuditListResponse, type AuditQueryInput } from '@dxr/shared';
import { SessionGuard } from '../auth/session.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AuditService } from './audit.service';

@ApiTags('audit')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'List paginated activity and security audit log entries' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'action', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ['SUCCESS', 'FAILURE'] })
  async list(
    @Query(new ZodValidationPipe(AuditQuerySchema)) query: AuditQueryInput,
  ): Promise<AuditListResponse> {
    return this.auditService.list(query);
  }
}
