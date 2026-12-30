import { Injectable, Logger } from '@nestjs/common';
import type { AuditListResponse, AuditLogDto, AuditQueryInput, AuditStatus } from '@dxr/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordAuditInput {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  status?: AuditStatus;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordAuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: input.actorUserId ?? null,
          action: input.action.slice(0, 80),
          entityType: input.entityType.slice(0, 64),
          entityId: input.entityId ? input.entityId.slice(0, 128) : null,
          status: input.status ?? 'SUCCESS',
          metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
          ipAddress: input.ipAddress ? input.ipAddress.slice(0, 64) : null,
          userAgent: input.userAgent ? input.userAgent.slice(0, 512) : null,
        },
      });
    } catch (error) {
      // Never break primary operations (e.g., login failure handling) if audit write fails,
      // while logging loudly so operators catch persistence issues immediately.
      this.logger.error(
        `Failed to record audit log (${input.action}): ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  async list(query: AuditQueryInput): Promise<AuditListResponse> {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.action) {
      where.action = query.action;
    }
    if (query.status) {
      where.status = query.status;
    }

    const skip = (query.page - 1) * query.limit;

    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          actor: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
        },
      }),
    ]);

    const items: AuditLogDto[] = rows.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      status: row.status,
      metadata:
        row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : null,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      actor: row.actor
        ? {
            id: row.actor.id,
            email: row.actor.email,
            displayName: row.actor.displayName,
          }
        : null,
      createdAt: row.createdAt.toISOString(),
    }));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}
