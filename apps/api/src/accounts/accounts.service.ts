import { Injectable } from '@nestjs/common';
import {
  PLATFORM_METADATA,
  SUPPORTED_PLATFORMS,
  type AccountsListResponse,
  type SocialAccountDto,
} from '@dxr/shared';
import { ConnectionStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns exactly the four supported platform accounts in deterministic order.
   * Never selects or exposes encrypted token fields.
   */
  async listAccounts(): Promise<AccountsListResponse> {
    // Ensure all four platform rows exist (idempotent safeguard for fresh databases).
    await Promise.all(
      SUPPORTED_PLATFORMS.map((platform) =>
        this.prisma.socialConnection.upsert({
          where: { platform },
          update: {},
          create: {
            platform,
            status: ConnectionStatus.NOT_CONNECTED,
            scopes: [],
          },
        }),
      ),
    );

    const rows = await this.prisma.socialConnection.findMany({
      where: {
        platform: { in: [...SUPPORTED_PLATFORMS] },
      },
      select: {
        id: true,
        platform: true,
        status: true,
        externalHandle: true,
        externalAccountName: true,
        scopes: true,
        tokenExpiresAt: true,
        lastSyncedAt: true,
        lastError: true,
        updatedAt: true,
      },
    });

    const rowMap = new Map(rows.map((row) => [row.platform, row]));

    const accounts: SocialAccountDto[] = SUPPORTED_PLATFORMS.map((platform) => {
      const row = rowMap.get(platform);
      if (!row) {
        throw new Error(`Missing SocialConnection record for platform ${platform}.`);
      }
      const meta = PLATFORM_METADATA[platform];
      return {
        id: row.id,
        platform: row.platform,
        displayLabel: meta.name,
        description: meta.description,
        integrationNote: meta.integrationNote,
        status: row.status,
        externalHandle: row.externalHandle,
        externalAccountName: row.externalAccountName,
        scopes: row.scopes,
        tokenExpiresAt: row.tokenExpiresAt ? row.tokenExpiresAt.toISOString() : null,
        lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
        lastError: row.lastError,
        updatedAt: row.updatedAt.toISOString(),
      };
    });

    const connectedCount = accounts.filter((account) => account.status === 'CONNECTED').length;

    return {
      accounts,
      summary: {
        totalPlatforms: accounts.length,
        connectedCount,
        notConnectedCount: accounts.length - connectedCount,
      },
    };
  }
}
