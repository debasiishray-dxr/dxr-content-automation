import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { HealthResponse } from '@dxr/shared';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @SkipThrottle()
  @ApiOperation({ summary: 'Check API and PostgreSQL database health' })
  @ApiResponse({ status: 200, description: 'API and database are healthy.' })
  @ApiResponse({ status: 503, description: 'Database is unreachable.' })
  async check(@Res({ passthrough: true }) response: Response): Promise<HealthResponse> {
    let database: 'connected' | 'disconnected' = 'connected';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'disconnected';
    }

    if (database === 'disconnected') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return {
      status: database === 'connected' ? 'ok' : 'degraded',
      service: 'dxr-socialflow-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      database,
    };
  }
}
