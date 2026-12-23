import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  createSlug,
  normalizeEmail,
  normalizeSearchText,
  sanitizeRichText,
} from '../src/utils/strings.js';

const app = createApp();

describe('ShabdBan API & Utilities', () => {
  it('GET /api/v1/health returns ok status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('shabdban-api');
  });

  it('GET /robots.txt disallows private dashboard and search routes and lists sitemaps', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Disallow: /admin');
    expect(res.text).toContain('Disallow: /editorial');
    expect(res.text).toContain('Disallow: /reporter');
    expect(res.text).toContain('Disallow: /search');
    expect(res.text).toContain('sitemap.xml');
    expect(res.text).toContain('news-sitemap.xml');
  });

  it('Protected routes reject unauthenticated access with 401', async () => {
    const [reporterRes, editorialRes, adminRes, adminReelsRes, reelConfigRes, meRes, articleRes, readerThoughtsRes, reviewThoughtsRes] = await Promise.all([
      request(app).get('/api/v1/reporter/dashboard'),
      request(app).get('/api/v1/editorial/dashboard'),
      request(app).get('/api/v1/admin/dashboard'),
      request(app).get('/api/v1/admin/reels'),
      request(app).get('/api/v1/admin/reels/upload-config'),
      request(app).get('/api/v1/auth/me'),
      request(app).get('/api/v1/news/private-article'),
      request(app).get('/api/v1/reader/ek-vichaar'),
      request(app).get('/api/v1/editorial/ek-vichaar'),
    ]);
    expect(reporterRes.status).toBe(401);
    expect(editorialRes.status).toBe(401);
    expect(adminRes.status).toBe(401);
    expect(meRes.status).toBe(401);
    expect(adminReelsRes.status).toBe(401);
    expect(reelConfigRes.status).toBe(401);
    expect(articleRes.status).toBe(401);
    expect(readerThoughtsRes.status).toBe(401);
    expect(reviewThoughtsRes.status).toBe(401);
  });

  it('POST /api/v1/auth/register rejects weak password and invalid email', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'A',
      email: 'not-an-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('Unknown API route returns structured 404 with requestId', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.requestId).toBeTruthy();
  });

  it('Rich text sanitizer removes script tags and javascript: links', () => {
    const dirty =
      '<p>समाचार</p><script>alert(1)</script><a href="javascript:alert(2)">Click</a>';
    const clean = sanitizeRichText(dirty);
    expect(clean).toContain('<p>समाचार</p>');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('javascript:');
  });

  it('Slug and search normalization preserve Devanagari text safely', () => {
    const slug = createSlug('लखनऊ में नई मेट्रो परियोजना!');
    expect(slug).toContain('लखनऊ');
    expect(normalizeSearchText('लखनऊ, उत्तर प्रदेश!')).toBe('लखनऊ उत्तर प्रदेश');
    expect(normalizeEmail('  Admin@ShabdBan.LOCAL ')).toBe('admin@shabdban.local');
  });

  it('CMS endpoints reject unauthenticated access with 401', async () => {
    const [dashRes, mediaRes, tagsRes, trashRes, myRes] = await Promise.all([
      request(app).get('/api/v1/newsroom/dashboard'),
      request(app).get('/api/v1/media'),
      request(app).get('/api/v1/tags'),
      request(app).get('/api/v1/articles/trash'),
      request(app).get('/api/v1/articles/my'),
    ]);
    expect(dashRes.status).toBe(401);
    expect(mediaRes.status).toBe(401);
    expect(tagsRes.status).toBe(401);
    expect(trashRes.status).toBe(401);
    expect(myRes.status).toBe(401);
  });

  it('Reader engagement protected routes reject unauthenticated access with 401', async () => {
    const fakeId = '507f1f77bcf86cd799439011';
    const [reactPut, reactDel, reelLike, reelUnlike, unread, notifs, prefs, history, historyPut] =
      await Promise.all([
        request(app).put(`/api/v1/articles/${fakeId}/reactions`).send({ reaction: 'LIKE' }),
        request(app).delete(`/api/v1/articles/${fakeId}/reactions`),
        request(app).put(`/api/v1/reels/${fakeId}/like`),
        request(app).delete(`/api/v1/reels/${fakeId}/like`),
        request(app).get('/api/v1/reader/notifications/unread-count'),
        request(app).get('/api/v1/reader/notifications'),
        request(app).get('/api/v1/reader/engagement-preferences'),
        request(app).get('/api/v1/reader/history'),
        request(app).put(`/api/v1/reader/history/${fakeId}`).send({ progressPercent: 50 }),
      ]);
    expect(reactPut.status).toBe(401);
    expect(reactDel.status).toBe(401);
    expect(reelLike.status).toBe(401);
    expect(reelUnlike.status).toBe(401);
    expect(unread.status).toBe(401);
    expect(notifs.status).toBe(401);
    expect(prefs.status).toBe(401);
    expect(history.status).toBe(401);
    expect(historyPut.status).toBe(401);
  });

  it('New Admin management routes reject unauthenticated access with 401', async () => {
    const [reportersRes, analyticsRes, exportRes, settingsRes] = await Promise.all([
      request(app).get('/api/v1/admin/reporters'),
      request(app).get('/api/v1/admin/analytics'),
      request(app).get('/api/v1/admin/analytics/export?type=articles'),
      request(app).get('/api/v1/admin/settings'),
    ]);
    expect(reportersRes.status).toBe(401);
    expect(analyticsRes.status).toBe(401);
    expect(exportRes.status).toBe(401);
    expect(settingsRes.status).toBe(401);
  });

  it('Monetization & financial routes reject unauthenticated access with 401', async () => {
    const [adminFin, adminPay, repFin, repPay] = await Promise.all([
      request(app).get('/api/v1/admin/finance/overview'),
      request(app).post('/api/v1/admin/finance/payments').send({ payerName: 'Test', amountReceivedPaise: 1000, method: 'UPI' }),
      request(app).get('/api/v1/reporter/finance/overview'),
      request(app).post('/api/v1/reporter/finance/payouts').send({ requestedPaise: 50000 }),
    ]);
    expect(adminFin.status).toBe(401);
    expect(adminPay.status).toBe(401);
    expect(repFin.status).toBe(401);
    expect(repPay.status).toBe(401);
  });
});
