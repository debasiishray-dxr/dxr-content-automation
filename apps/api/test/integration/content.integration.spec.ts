import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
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

const TEST_EMAIL = 'dxr-content-it@dxr.local';
const TEST_PASSWORD = `DxrContent!${randomBytes(12).toString('hex')}`;

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mUAAAAASUVORK5CYII=',
  'base64',
);

function createMinimalWav(extraByte = 0x05): Buffer {
  const buf = Buffer.alloc(46);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(38, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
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

describe('DXR Content Creation Studio (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storageDir: string;
  let cookiePair: string;
  let imageAssetId: string;
  let audioAssetId: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(path.join(os.tmpdir(), 'dxr-content-it-'));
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

    await prisma.contentPost.deleteMany({});
    await prisma.mediaAsset.deleteMany({});
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
    await prisma.user.create({
      data: {
        email: TEST_EMAIL,
        displayName: 'Content Test Admin',
        passwordHash: await hashPassword(TEST_PASSWORD),
        isActive: true,
      },
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
      .expect(200);

    const rawSetCookie = loginRes.headers['set-cookie'];
    const cookies = Array.isArray(rawSetCookie) ? rawSetCookie : rawSetCookie ? [rawSetCookie] : [];
    cookiePair = cookies.find((c) => c.startsWith(`${cookieName}=`))!.split(';')[0]!;

    const imgUpload = await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', PNG_1X1, { filename: 'studio-cover.png', contentType: 'image/png' })
      .expect(201);
    imageAssetId = imgUpload.body.id;

    const audUpload = await request(app.getHttpServer())
      .post('/api/v1/media')
      .set('Cookie', cookiePair)
      .attach('file', createMinimalWav(0x11), {
        filename: 'voice-update.wav',
        contentType: 'audio/wav',
      })
      .expect(201);
    audioAssetId = audUpload.body.id;
  });

  afterAll(async () => {
    await prisma.contentPost.deleteMany({});
    await prisma.mediaAsset.deleteMany({});
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
    await app.close();
    await rm(storageDir, { recursive: true, force: true });
  });

  it('rejects unauthenticated access across content endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/content').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/content')
      .send({ title: 'Blocked' })
      .expect(401);
  });

  it('rejects excluded platforms (TikTok/X) and invalid variant media/character limits', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/content')
      .set('Cookie', cookiePair)
      .send({ title: 'Invalid platform', platforms: ['TIKTOK'] })
      .expect(400);

    const created = await request(app.getHttpServer())
      .post('/api/v1/content')
      .set('Cookie', cookiePair)
      .send({
        title: 'Validation Target',
        masterCaption: 'Base caption',
        platforms: ['INSTAGRAM', 'YOUTUBE', 'WHATSAPP_CHANNEL'],
      })
      .expect(201);

    const postId = created.body.id as string;

    // Unsupported platform param
    await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/X`)
      .set('Cookie', cookiePair)
      .send({ caption: 'Nope', mediaAssetIds: [] })
      .expect(400);

    // Audio disallowed on Instagram
    await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/INSTAGRAM`)
      .set('Cookie', cookiePair)
      .send({ caption: 'Audio test', mediaAssetIds: [audioAssetId] })
      .expect(400);

    // Caption over IG 2,200 char limit (must reject, never truncate)
    await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/INSTAGRAM`)
      .set('Cookie', cookiePair)
      .send({ caption: 'x'.repeat(2201), mediaAssetIds: [] })
      .expect(400);

    // YouTube title over 100 char limit
    await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/YOUTUBE`)
      .set('Cookie', cookiePair)
      .send({ title: 'Y'.repeat(101), caption: 'ok', mediaAssetIds: [] })
      .expect(400);

    // Audio allowed on WhatsApp Channel
    await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/WHATSAPP_CHANNEL`)
      .set('Cookie', cookiePair)
      .send({ caption: 'Voice broadcast', mediaAssetIds: [audioAssetId] })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/content/${postId}`)
      .set('Cookie', cookiePair)
      .expect(200);
  });

  it('persists multi-platform drafts, tracks revisions, restores without deleting history, and invalidates approval on edit', async () => {
    // Create draft with master media and two platforms
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/content')
      .set('Cookie', cookiePair)
      .send({
        title: 'DXR Launch Drop',
        masterCaption: 'Initial launch caption',
        platforms: ['INSTAGRAM', 'YOUTUBE'],
        mediaAssetIds: [imageAssetId],
      })
      .expect(201);

    const postId = createRes.body.id as string;
    expect(createRes.body.status).toBe('DRAFT');
    expect(createRes.body.currentRevision).toBe(1);
    expect(createRes.body.attachments).toHaveLength(1);
    expect(createRes.body.variants).toHaveLength(2);
    for (const v of createRes.body.variants) {
      expect(v.approvalStatus).toBe('UNAPPROVED');
      expect(v.approvedRevision).toBeNull();
      expect(v.currentRevision).toBe(1);
    }

    // No-op PATCH must not increment revision
    const noopRes = await request(app.getHttpServer())
      .patch(`/api/v1/content/${postId}`)
      .set('Cookie', cookiePair)
      .send({ title: 'DXR Launch Drop' })
      .expect(200);
    expect(noopRes.body.changed).toBe(false);
    expect(noopRes.body.post.currentRevision).toBe(1);

    // Meaningful PATCH increments post revision to 2
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/content/${postId}`)
      .set('Cookie', cookiePair)
      .send({ masterCaption: 'Refined launch caption v2', status: 'IN_REVIEW' })
      .expect(200);
    expect(patchRes.body.changed).toBe(true);
    expect(patchRes.body.post.currentRevision).toBe(2);

    // Restore post revision v1 -> creates v3 (history preserved!)
    const restorePostRes = await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/revisions/1/restore`)
      .set('Cookie', cookiePair)
      .expect(200);
    expect(restorePostRes.body.post.currentRevision).toBe(3);
    expect(restorePostRes.body.post.masterCaption).toBe('Initial launch caption');

    const postRevisions = await request(app.getHttpServer())
      .get(`/api/v1/content/${postId}/revisions`)
      .set('Cookie', cookiePair)
      .expect(200);
    expect(postRevisions.body).toHaveLength(3);
    expect(postRevisions.body[0].restoredFromRevision).toBe(1);

    // Update IG variant -> v2
    const igUpdate = await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/INSTAGRAM`)
      .set('Cookie', cookiePair)
      .send({ caption: 'Instagram-tuned caption v2 #dxr', mediaAssetIds: [imageAssetId] })
      .expect(200);
    expect(igUpdate.body.changed).toBe(true);
    expect(igUpdate.body.variant.currentRevision).toBe(2);

    // Stale approval revision must fail with 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/variants/INSTAGRAM/approve`)
      .set('Cookie', cookiePair)
      .send({ revisionNumber: 1 })
      .expect(409);

    // Approve exact current revision v2
    const approved = await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/variants/INSTAGRAM/approve`)
      .set('Cookie', cookiePair)
      .send({ revisionNumber: 2, note: 'Approved copy and cover image' })
      .expect(200);
    expect(approved.body.approvalStatus).toBe('APPROVED');
    expect(approved.body.approvedRevision).toBe(2);

    // Editing approved variant MUST invalidate approval automatically
    const editAfterApprove = await request(app.getHttpServer())
      .put(`/api/v1/content/${postId}/variants/INSTAGRAM`)
      .set('Cookie', cookiePair)
      .send({ caption: 'Instagram caption v3 after edit', mediaAssetIds: [imageAssetId] })
      .expect(200);
    expect(editAfterApprove.body.approvalInvalidated).toBe(true);
    expect(editAfterApprove.body.variant.currentRevision).toBe(3);
    expect(editAfterApprove.body.variant.approvalStatus).toBe('UNAPPROVED');
    expect(editAfterApprove.body.variant.approvedRevision).toBeNull();

    // Restoring IG revision v2 creates v4 and preserves v1..v4
    const restoreVar = await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/variants/INSTAGRAM/revisions/2/restore`)
      .set('Cookie', cookiePair)
      .expect(200);
    expect(restoreVar.body.variant.currentRevision).toBe(4);
    expect(restoreVar.body.variant.caption).toBe('Instagram-tuned caption v2 #dxr');
    expect(restoreVar.body.variant.approvalStatus).toBe('UNAPPROVED');

    // Approve v4 then explicitly revoke
    await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/variants/INSTAGRAM/approve`)
      .set('Cookie', cookiePair)
      .send({ revisionNumber: 4 })
      .expect(200);
    const revoked = await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/variants/INSTAGRAM/revoke`)
      .set('Cookie', cookiePair)
      .send({ note: 'Hold for visual tweak' })
      .expect(200);
    expect(revoked.body.approvalStatus).toBe('REVOKED');
    expect(revoked.body.approvedRevision).toBeNull();

    const varHistory = await request(app.getHttpServer())
      .get(`/api/v1/content/${postId}/variants/INSTAGRAM/revisions`)
      .set('Cookie', cookiePair)
      .expect(200);
    expect(varHistory.body.revisions).toHaveLength(4);
    expect(varHistory.body.approvals.length).toBeGreaterThanOrEqual(4);

    // Duplicate creates fresh DRAFT at rev 1 with unapproved variants
    const dup = await request(app.getHttpServer())
      .post(`/api/v1/content/${postId}/duplicate`)
      .set('Cookie', cookiePair)
      .expect(201);
    expect(dup.body.title).toContain('Copy of DXR Launch Drop');
    expect(dup.body.status).toBe('DRAFT');
    expect(dup.body.currentRevision).toBe(1);
    expect(
      dup.body.variants.every((v: { approvalStatus: string }) => v.approvalStatus === 'UNAPPROVED'),
    ).toBe(true);

    // Explicit attach/detach media endpoints
    const attachRes = await request(app.getHttpServer())
      .post(`/api/v1/content/${dup.body.id}/attachments`)
      .set('Cookie', cookiePair)
      .send({ mediaAssetId: audioAssetId })
      .expect(201);
    expect(attachRes.body.attachments).toHaveLength(2);
    const audioAtt = attachRes.body.attachments.find(
      (a: { mediaAssetId: string }) => a.mediaAssetId === audioAssetId,
    );
    const detachRes = await request(app.getHttpServer())
      .delete(`/api/v1/content/${dup.body.id}/attachments/${audioAtt.id}`)
      .set('Cookie', cookiePair)
      .expect(200);
    expect(detachRes.body.attachments).toHaveLength(1);

    // List, search, filter, sort
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/content?search=Launch&platform=YOUTUBE&sortBy=updatedAt&sortDir=desc')
      .set('Cookie', cookiePair)
      .expect(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(2);
    expect(listRes.body.summary.totalCount).toBeGreaterThanOrEqual(2);

    // Delete both posts cleanly
    await request(app.getHttpServer())
      .delete(`/api/v1/content/${postId}`)
      .set('Cookie', cookiePair)
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/api/v1/content/${dup.body.id}`)
      .set('Cookie', cookiePair)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/content/${postId}`)
      .set('Cookie', cookiePair)
      .expect(404);
  });
});
