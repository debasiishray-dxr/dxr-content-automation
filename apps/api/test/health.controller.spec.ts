import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { HealthController } from '../src/health/health.controller';
import type { PrismaService } from '../src/prisma/prisma.service';

describe('HealthController', () => {
  it('returns 200 ok when database responds to SELECT 1', async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]) };
    const status = vi.fn();
    const controller = new HealthController(prisma as unknown as PrismaService);

    const body = await controller.check({ status } as unknown as Response);
    expect(body.status).toBe('ok');
    expect(body.database).toBe('connected');
    expect(status).not.toHaveBeenCalled();
  });

  it('returns 503 degraded when database query throws', async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error('connection refused')) };
    const status = vi.fn();
    const controller = new HealthController(prisma as unknown as PrismaService);

    const body = await controller.check({ status } as unknown as Response);
    expect(body.status).toBe('degraded');
    expect(body.database).toBe('disconnected');
    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });
});
