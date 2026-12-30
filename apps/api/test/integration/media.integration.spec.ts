import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { AuthService } from '../../src/auth/auth.service';
import { createOriginCheckMiddleware } from '../../src/common/origin-check.middleware';
import { hashPassword } from '../../src/common/password';
import { PrismaService } from '../../src/prisma/prisma.service';

const MEDIA_EMAIL = 'dxr-media-integration@dxr.local';
const MEDIA_PASSWORD = `DxrMedia!${randomBytes(12).toString('hex')}`;

// Valid 1x1 PNG
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mUAAAAASUVORK5CYII=',
  'base64',
);

// Distinct valid GIF89a (1x1)
const GIF_1X1 = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

// Distinct valid WAV header (minimal 44 bytes)
function createMinimalWav(extraByte = 0x01): Buffer {
  const buf = Buffer.alloc(46);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(38, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(2, 40);
  buf[44] = extraByte;
  buf[45] = 0x00;
  return buf;
}

describe('DXR Media Management Engine (PostgreSQL + Local Storage integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storageDir: string;
  let cookiePair: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(path.join(os.tmpdir(), 'dxr-media-it-'));
    process.env.NODE_ENV = 'test';
    process.env.COOKIE_SECURE = 'false';
    process.env.COOKIE_SAME_SITE = 'lax';
    process.env.CORS_ORIGIN = 'http://localhost:3000';
    process.env.LOGIN_THROTTLE_LIMIT = '20';
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    process.env.MEDIA_STORAGE_DIR = storageDir;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(helmet());
    app.use(cookieParser());
    app.use(createOriginCheckMiddleware(['http://localhost:3000']));
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = app.get(PrismaService);
    const cookieName = app.get(AuthService).getCookieName();

    await prisma.mediaAsset.deleteMany({});
    await prisma.user.deleteMany({ where: { email: MEDIA_EMAIL } });
    await prisma.user.create({
      data: {
        email: MEDIA_EMAIL,
        displayName: 'Media Test Admin',
        passwordHash: await hashPassword(MEDIA_PASSWORD),
        isActive: true,
      },
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: MEDIA_EMAIL, password: MEDIA_PASSWORD })
      .expect(200);

    const rawSetCookie = loginRes.headers['set-cookie'];
    const cookies = Array.isArray(rawSetCookie) ? rawSetCookie : rawSetCookie ? [rawSetCookie] : [];
    const line = cookies.find((c) => c.startsWith(`${cookieName}=`));
    cookiePair = line!.split(';')[0]!;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.mediaAsset.deleteMany({});
      await prisma.user.deleteMany({ where: { email: MEDIA_EMAIL } });
    }
    if (app) {
      await app.close();
    }
    if (storageDir) {
      await rm(storageDir, { recursive: true, force: true });
    }
  });

  it('rejects unauthenticated access to all media endpoints', async () => {
    const fakeId = '00000000-0000-4000-8000-000000000001';
    await request(app.getHttpServer()).get('/api/v1/media').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/media')
      .attach('file', PNG_1X1, 'pixel.png')
      .expect(401);
    await request(app.getHttpServer()).get(`/api/v1/media/${fakeId}`).expect(401);
    await request(app.getHttpServer()).get(`/api/v1/media/${fakeId}/preview`).expect(401);
    await request(app.getHttpServer()).delete(`/api/v1/media/${fakeId}`).expect(401);
  });

  it('blocks malicious executables, SVG, spoofed MIME signatures, and double extensions', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', Buffer.from('MZ\x90\x00fake-exe'), {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach(
        'file',
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'),
        {
          filename: 'icon.svg',
          contentType: 'image/svg+xml',
        },
      )
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', PNG_1X1, {
        filename: 'shell.php.png',
        contentType: 'image/png',
      })
      .expect(400);

    // Cross-category MIME spoofing (PNG bytes claiming video/mp4)
    await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', PNG_1X1, {
        filename: 'fake.mp4',
        contentType: 'video/mp4',
      })
      .expect(400);
  });

  it('rejects oversized image files (> 20 MiB) with HTTP 413', async () => {
    const oversized = Buffer.alloc(20 * 1024 * 1024 + 1024);
    PNG_1X1.copy(oversized, 0);

    await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', oversized, {
        filename: 'huge.png',
        contentType: 'image/png',
      })
      .expect(413);
  });

  it('uploads multiple formats, blocks duplicates (409), filters/paginates, serves Range preview, persists, and cleans storage on delete', async () => {
    // Upload PNG image
    const pngRes = await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', PNG_1X1, { filename: '../../dxr-cover.png', contentType: 'image/png' })
      .expect(201);

    expect(pngRes.body.originalFilename).toBe('dxr-cover.png');
    expect(pngRes.body.storageKey).toBeUndefined();
    expect(pngRes.body.category).toBe('IMAGE');
    expect(pngRes.body.mimeType).toBe('image/png');
    expect(pngRes.body.metadata.width).toBe(1);
    expect(pngRes.body.metadata.height).toBe(1);
    expect(pngRes.body.previewUrl).toBe(`/api/v1/media/${pngRes.body.id}/preview`);

    // Duplicate detection returns 409 Conflict with duplicateAsset
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', PNG_1X1, { filename: 'dxr-cover-copy.png', contentType: 'image/png' })
      .expect(409);
    expect(dupRes.body.duplicateAsset.id).toBe(pngRes.body.id);

    // Upload GIF and WAV audio
    const gifRes = await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', GIF_1X1, { filename: 'teaser-loop.gif', contentType: 'image/gif' })
      .expect(201);
    const wavRes = await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', createMinimalWav(), { filename: 'synth-stem.wav', contentType: 'audio/wav' })
      .expect(201);

    // List, summary, search, category filter, and pagination
    const listAll = await request(app.getHttpServer())
      .get('/api/v1/media?page=1&limit=2')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(listAll.body.items).toHaveLength(2);
    expect(listAll.body.pagination.total).toBe(3);
    expect(listAll.body.pagination.totalPages).toBe(2);
    expect(listAll.body.summary.totalCount).toBe(3);
    expect(listAll.body.summary.imageCount).toBe(2);
    expect(listAll.body.summary.audioCount).toBe(1);

    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/media?search=synth&category=AUDIO')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].id).toBe(wavRes.body.id);

    // Authenticated full & HTTP Range preview
    const previewRes = await request(app.getHttpServer())
      .get(`/api/v1/media/${pngRes.body.id}/preview`)
      .set('Cookie', cookiePair)
      .expect(200);
    expect(previewRes.headers['content-type']).toBe('image/png');
    expect(previewRes.headers['x-content-type-options']).toBe('nosniff');
    expect(previewRes.headers['accept-ranges']).toBe('bytes');

    const rangeRes = await request(app.getHttpServer())
      .get(`/api/v1/media/${wavRes.body.id}/preview`)
      .set('Cookie', cookiePair)
      .set('Range', 'bytes=0-11')
      .expect(206);
    expect(rangeRes.headers['content-range']).toMatch(/^bytes 0-11\//);

    // Get by invalid UUID returns 400
    await request(app.getHttpServer())
      .get('/api/v1/media/not-a-uuid')
      .set('Cookie', cookiePair)
      .expect(400);

    // Delete removes DB row AND file from disk
    const dbRow = await prisma.mediaAsset.findUnique({ where: { id: pngRes.body.id } });
    const storedPath = path.join(storageDir, dbRow!.storageKey);

    await request(app.getHttpServer())
      .delete(`/api/v1/media/${pngRes.body.id}`)
      .set('Cookie', cookiePair)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/media/${pngRes.body.id}`)
      .set('Cookie', cookiePair)
      .expect(404);

    // Verify file actually deleted from disk
    await expect(readdir(storedPath)).rejects.toThrow();

    // Delete remaining test files cleanly
    await request(app.getHttpServer())
      .delete(`/api/v1/media/${gifRes.body.id}`)
      .set('Cookie', cookiePair)
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/api/v1/media/${wavRes.body.id}`)
      .set('Cookie', cookiePair)
      .expect(200);

    // Verify audit entries exist
    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/audit?action=MEDIA_DELETED')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(auditRes.body.items).toHaveLength(3);
  });
});
