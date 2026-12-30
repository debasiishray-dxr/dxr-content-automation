import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { SUPPORTED_PLATFORMS } from '@dxr/shared';
import { hashPassword } from '../src/common/password';
import { ConnectionStatus, PrismaClient } from '../src/generated/prisma/client';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run the seed script.');
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    // 1. Seed the four supported platform rows as NOT_CONNECTED (idempotent).
    for (const platform of SUPPORTED_PLATFORMS) {
      await prisma.socialConnection.upsert({
        where: { platform },
        update: {},
        create: {
          platform,
          status: ConnectionStatus.NOT_CONNECTED,
          scopes: [],
        },
      });
    }

    // 2. Seed singleton BrandProfile (idempotent).
    await prisma.brandProfile.upsert({
      where: { singletonKey: 'default' },
      update: {},
      create: {
        singletonKey: 'default',
        brandName: 'DXR Studios',
        tagline: 'Independent Music, Creative Technology & Digital Projects',
        description:
          'Primary brand workspace for DXR SocialFlow AI. Configure voice, language, and guidelines before connecting social channels in Phase 2.',
        defaultTone: 'Clear, creative, grounded, and technically sharp',
        primaryLanguage: 'en',
        timezone: 'UTC',
      },
    });

    // 3. Seed the single administrator account when ADMIN_PASSWORD is provided.
    // No default password is ever hardcoded.
    const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@dxr.local').trim().toLowerCase();
    const adminDisplayName = (process.env.ADMIN_DISPLAY_NAME ?? 'DXR Administrator').trim();
    const adminPassword = process.env.ADMIN_PASSWORD;

    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (existingAdmin) {
      console.log(`Admin user already exists (${adminEmail}); preserving existing credentials.`);
    } else if (!adminPassword || adminPassword.length < 12) {
      console.warn(
        `Skipping admin user creation for ${adminEmail}: set ADMIN_PASSWORD (min 12 chars) to provision the administrator.`,
      );
    } else {
      const passwordHash = await hashPassword(adminPassword);
      const created = await prisma.user.create({
        data: {
          email: adminEmail,
          displayName: adminDisplayName,
          passwordHash,
          isActive: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorUserId: created.id,
          action: 'SYSTEM_ADMIN_SEEDED',
          entityType: 'User',
          entityId: created.id,
          status: 'SUCCESS',
          metadata: { email: created.email },
        },
      });

      console.log(`Provisioned administrator account: ${created.email}`);
    }

    console.log('Seed complete: BrandProfile and 4 SocialConnection slots are ready.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
