import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SUPPORTED_PLATFORMS } from '@dxr/shared';
import { AppModule } from '../../src/app.module';
import { AuthService } from '../../src/auth/auth.service';
import { hashPassword } from '../../src/common/password';
import { hashSessionToken } from '../../src/common/session-token';
import { PrismaService } from '../../src/prisma/prisma.service';

const TEST_EMAIL = 'dxr-integration-admin@dxr.local';
const TEST_PASSWORD = `DxrTest!${randomBytes(12).toString('hex')}`;

describe('DXR SocialFlow AI API (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cookieName: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.COOKIE_SECURE = 'false';
    process.env.COOKIE_SAME_SITE = 'lax';
    process.env.SESSION_COOKIE_NAME = 'dxr_test_session';
    process.env.LOGIN_THROTTLE_LIMIT = '10';
    process.env.LOGIN_THROTTLE_TTL_MS = '60000';
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = app.get(PrismaService);
    cookieName = app.get(AuthService).getCookieName();

    await prisma.auditLog.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

    await prisma.user.create({
      data: {
        email: TEST_EMAIL,
        displayName: 'Integration Admin',
        passwordHash: await hashPassword(TEST_PASSWORD),
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.auditLog.deleteMany({});
      await prisma.session.deleteMany({});
      await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
    }
    if (app) {
      await app.close();
    }
  });

  it('reports healthy database connectivity on GET /api/v1/health', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.body.service).toBe('dxr-socialflow-api');
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/brand').expect(401);
    await request(app.getHttpServer()).get('/api/v1/accounts').expect(401);
    await request(app.getHttpServer()).get('/api/v1/audit').expect(401);
  });

  it('rejects invalid credentials and records AUTH_LOGIN_FAILED audit entry', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: TEST_EMAIL, password: 'wrong-password' })
      .expect(401);

    const failure = await prisma.auditLog.findFirst({
      where: { action: 'AUTH_LOGIN_FAILED', status: 'FAILURE' },
    });
    expect(failure).not.toBeNull();
  });

  it('authenticates with HttpOnly cookie, hashes session token in DB, serves APIs, and revokes on logout', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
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

    // /auth/me
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(meRes.body.user.email).toBe(TEST_EMAIL);

    // /brand GET and PATCH
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/brand')
      .set('Cookie', cookiePair)
      .send({
        brandName: 'DXR Studios',
        tagline: 'Verified in Integration Test',
        primaryLanguage: 'en',
        timezone: 'Asia/Kolkata',
        brandColors: { primary: '#0F766E' },
      })
      .expect(200);
    expect(patchRes.body.tagline).toBe('Verified in Integration Test');
    expect(patchRes.body.timezone).toBe('Asia/Kolkata');

    const brandRes = await request(app.getHttpServer())
      .get('/api/v1/brand')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(brandRes.body.brandName).toBe('DXR Studios');

    // /accounts returns exactly the four supported platforms as NOT_CONNECTED with no secret fields
    const accountsRes = await request(app.getHttpServer())
      .get('/api/v1/accounts')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(accountsRes.body.accounts).toHaveLength(4);
    expect(accountsRes.body.accounts.map((a: { platform: string }) => a.platform)).toEqual([
      ...SUPPORTED_PLATFORMS,
    ]);
    expect(accountsRes.body.summary).toEqual({
      totalPlatforms: 4,
      connectedCount: 0,
      notConnectedCount: 4,
    });
    for (const account of accountsRes.body.accounts) {
      expect(account.status).toBe('NOT_CONNECTED');
      expect(account.encryptedAccessToken).toBeUndefined();
      expect(account.encryptedRefreshToken).toBeUndefined();
    }

    // /audit contains login & brand update events
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/audit?page=1&limit=10')
      .set('Cookie', cookiePair)
      .expect(200);
    const actions = auditRes.body.items.map((item: { action: string }) => item.action);
    expect(actions).toContain('AUTH_LOGIN_SUCCESS');
    expect(actions).toContain('BRAND_PROFILE_UPDATED');

    // /auth/logout revokes session in database
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookiePair)
      .expect(200);

    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', cookiePair).expect(401);
  });
});
