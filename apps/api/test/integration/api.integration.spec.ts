import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SUPPORTED_PLATFORMS } from '@dxr/shared';
import { AppModule } from '../../src/app.module';
import { AuthService } from '../../src/auth/auth.service';
import { createOriginCheckMiddleware } from '../../src/common/origin-check.middleware';
import { hashPassword } from '../../src/common/password';
import { hashSessionToken } from '../../src/common/session-token';
import { PrismaService } from '../../src/prisma/prisma.service';

const TEST_EMAIL = 'dxr-integration-admin@dxr.local';
const INACTIVE_EMAIL = 'dxr-inactive-admin@dxr.local';
const TEST_PASSWORD = `DxrTest!${randomBytes(12).toString('hex')}`;

async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.disable('x-powered-by');
  app.use(helmet());
  app.use(cookieParser());
  app.use(createOriginCheckMiddleware(['http://localhost:3000']));
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

describe('DXR SocialFlow AI API (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cookieName: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.COOKIE_SECURE = 'false';
    process.env.COOKIE_SAME_SITE = 'lax';
    process.env.CORS_ORIGIN = 'http://localhost:3000';
    process.env.LOGIN_THROTTLE_LIMIT = '20';
    process.env.LOGIN_THROTTLE_TTL_MS = '60000';
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');

    app = await createTestApp();
    prisma = app.get(PrismaService);
    cookieName = app.get(AuthService).getCookieName();

    await prisma.auditLog.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.user.deleteMany({
      where: { email: { in: [TEST_EMAIL, INACTIVE_EMAIL] } },
    });

    const passwordHash = await hashPassword(TEST_PASSWORD);
    await prisma.user.createMany({
      data: [
        {
          email: TEST_EMAIL,
          displayName: 'Integration Admin',
          passwordHash,
          isActive: true,
        },
        {
          email: INACTIVE_EMAIL,
          displayName: 'Disabled Admin',
          passwordHash,
          isActive: false,
        },
      ],
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.auditLog.deleteMany({});
      await prisma.session.deleteMany({});
      await prisma.user.deleteMany({
        where: { email: { in: [TEST_EMAIL, INACTIVE_EMAIL] } },
      });
    }
    if (app) {
      await app.close();
    }
  });

  it('reports healthy database connectivity and sets HTTP security headers on GET /api/v1/health', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.body.service).toBe('dxr-socialflow-api');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns 400 for malformed JSON bodies instead of 500', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{not-valid-json')
      .expect(400);
    expect(res.body.statusCode).toBe(400);
    expect(res.body.error).toBe('Bad Request');
    expect(typeof res.body.message).toBe('string');
  });

  it('rejects cross-origin state-changing requests with 403', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://attacker.example')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
      .expect(403);
  });

  it('rejects unauthenticated requests to all protected routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/brand').expect(401);
    await request(app.getHttpServer()).patch('/api/v1/brand').send({ brandName: 'X' }).expect(401);
    await request(app.getHttpServer()).get('/api/v1/accounts').expect(401);
    await request(app.getHttpServer()).get('/api/v1/audit').expect(401);
  });

  it('rejects unknown email, wrong password, and inactive accounts with 401 and audit records', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@dxr.local', password: TEST_PASSWORD })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: TEST_EMAIL, password: 'wrong-password' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: INACTIVE_EMAIL, password: TEST_PASSWORD })
      .expect(401);

    const failureCount = await prisma.auditLog.count({
      where: { action: 'AUTH_LOGIN_FAILED', status: 'FAILURE' },
    });
    expect(failureCount).toBeGreaterThanOrEqual(3);
  });

  it('authenticates with HttpOnly cookie, hashes token in DB, validates inputs, survives restart, and revokes on logout', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
      .expect(200);

    expect(loginRes.body.user.email).toBe(TEST_EMAIL);
    expect(loginRes.body.user.passwordHash).toBeUndefined();

    const rawSetCookie = loginRes.headers['set-cookie'];
    const setCookies = Array.isArray(rawSetCookie)
      ? rawSetCookie
      : rawSetCookie
        ? [rawSetCookie]
        : [];
    const cookieLine = setCookies.find((c) => c.startsWith(`${cookieName}=`));
    expect(cookieLine).toBeDefined();
    expect(cookieLine).toContain('HttpOnly');
    expect(cookieLine).toContain('SameSite=Lax');

    const rawToken = cookieLine!.split(';')[0]!.split('=')[1]!;
    const dbSession = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(rawToken) },
    });
    expect(dbSession).not.toBeNull();
    expect(dbSession!.tokenHash).not.toBe(rawToken);

    const cookiePair = `${cookieName}=${rawToken}`;

    // Validation errors on PATCH /brand
    await request(app.getHttpServer())
      .patch('/api/v1/brand')
      .set('Cookie', cookiePair)
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .patch('/api/v1/brand')
      .set('Cookie', cookiePair)
      .send({ timezone: 'Not/A_Timezone' })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/api/v1/brand')
      .set('Cookie', cookiePair)
      .send({ primaryWebsiteUrl: 'javascript:alert(1)' })
      .expect(400);

    // Valid PATCH /brand
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/brand')
      .set('Cookie', cookiePair)
      .set('Origin', 'http://localhost:3000')
      .send({
        brandName: 'DXR Studios',
        tagline: 'Persisted Across Restart',
        primaryLanguage: 'en',
        timezone: 'Asia/Kolkata',
        brandColors: { primary: '#0F766E' },
      })
      .expect(200);
    expect(patchRes.body.tagline).toBe('Persisted Across Restart');

    // /accounts returns exactly the four supported platforms as NOT_CONNECTED with no secret fields
    const accountsRes = await request(app.getHttpServer())
      .get('/api/v1/accounts')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(accountsRes.body.accounts).toHaveLength(4);
    expect(accountsRes.body.accounts.map((a: { platform: string }) => a.platform)).toEqual([
      ...SUPPORTED_PLATFORMS,
    ]);
    for (const account of accountsRes.body.accounts) {
      expect(account.status).toBe('NOT_CONNECTED');
      expect(account.encryptedAccessToken).toBeUndefined();
      expect(account.encryptedRefreshToken).toBeUndefined();
    }

    // Verify expired session is rejected
    const expiredRawToken = randomBytes(32).toString('base64url');
    await prisma.session.create({
      data: {
        userId: dbSession!.userId,
        tokenHash: hashSessionToken(expiredRawToken),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', `${cookieName}=${expiredRawToken}`)
      .expect(401);

    // Verify database-level unique constraints
    await expect(
      prisma.socialConnection.create({
        data: { platform: 'INSTAGRAM', status: 'NOT_CONNECTED', scopes: [] },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.brandProfile.create({
        data: { singletonKey: 'default', brandName: 'Duplicate' },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.user.create({
        data: { email: TEST_EMAIL, displayName: 'Dup', passwordHash: 'x' },
      }),
    ).rejects.toThrow();

    // Restart NestJS application and confirm session, brand, and audit data persist
    await app.close();
    app = await createTestApp();
    prisma = app.get(PrismaService);

    const meAfterRestart = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(meAfterRestart.body.user.email).toBe(TEST_EMAIL);

    const brandAfterRestart = await request(app.getHttpServer())
      .get('/api/v1/brand')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(brandAfterRestart.body.tagline).toBe('Persisted Across Restart');
    expect(brandAfterRestart.body.timezone).toBe('Asia/Kolkata');

    // Audit action filtering
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/audit?page=1&limit=10&action=BRAND_PROFILE_UPDATED&status=SUCCESS')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(auditRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(
      auditRes.body.items.every(
        (item: { action: string; status: string }) =>
          item.action === 'BRAND_PROFILE_UPDATED' && item.status === 'SUCCESS',
      ),
    ).toBe(true);

    // Logout revokes session in database
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookiePair)
      .expect(200);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', cookiePair).expect(401);
  });

  it('enforces login rate limiting with HTTP 429', async () => {
    const previousLimit = process.env.LOGIN_THROTTLE_LIMIT;
    process.env.LOGIN_THROTTLE_LIMIT = '2';

    const limitedApp = await createTestApp();
    try {
      await request(limitedApp.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'ratelimit@dxr.local', password: 'wrong' })
        .expect(401);
      await request(limitedApp.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'ratelimit@dxr.local', password: 'wrong' })
        .expect(401);
      await request(limitedApp.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'ratelimit@dxr.local', password: 'wrong' })
        .expect(429);
    } finally {
      process.env.LOGIN_THROTTLE_LIMIT = previousLimit;
      await limitedApp.close();
    }
  });
});
