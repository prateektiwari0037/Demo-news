import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { CO_ADMIN_PERMISSION_LIST, ROLES } from '../src/constants/index.js';
import { User, ReporterProfile, Category, Tag, Complaint, Article, Notification, Reel, ReelLike, SiteSetting } from '../src/models/index.js';
import { articleService } from '../src/services/articleService.js';
import { reporterService } from '../src/services/reporterService.js';
import { recordAuditLog } from '../src/services/auditService.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { env } from '../src/config/env.js';
import { requirePermission } from '../src/middleware/permissions.js';
import adminRoutes from '../src/routes/adminRoutes.js';
import editorialRoutes from '../src/routes/editorialRoutes.js';
import cmsRoutes from '../src/routes/cmsRoutes.js';
import publicRoutes from '../src/routes/publicRoutes.js';
import engagementRoutes from '../src/routes/engagementRoutes.js';
import financeRoutes from '../src/routes/monetizationAdminRoutes.js';

// Exercise real route middleware and handlers, with authentication and persistence isolated.
const session = vi.hoisted(() => ({ user: null }));
vi.mock('../src/middleware/auth.js', async (importOriginal) => ({
  ...(await importOriginal()),
  authenticate: (req, _res, next) => { req.user = session.user; next(); },
}));
vi.mock('../src/services/auditService.js', () => ({ recordAuditLog: vi.fn() }));

const app = express();
app.use(express.json());
app.use('/admin/finance', financeRoutes);
app.use('/admin', adminRoutes);
app.use('/editorial', editorialRoutes);
app.use('/', cmsRoutes);
app.use('/', publicRoutes);
app.use('/', engagementRoutes);
app.use(errorHandler);
const id = '507f1f77bcf86cd799439011';
const chain = (value) => {
  const query = {};
  for (const method of ['sort', 'select', 'populate', 'limit', 'skip']) query[method] = vi.fn(() => query);
  query.lean = vi.fn().mockResolvedValue(value);
  query.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return query;
};

beforeEach(() => {
  session.user = { _id: id, role: ROLES.CO_ADMIN, permissions: [] };
});
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('Co-admin access boundaries', () => {
  const endpoints = [
    ['get', '/editorial/dashboard'], ['get', '/editorial/submissions'],
    ['get', `/editorial/articles/${id}`], ['post', `/editorial/articles/${id}/verify`],
    ['post', `/editorial/articles/${id}/start-review`], ['post', `/editorial/articles/${id}/reject`],
    ['post', `/editorial/articles/${id}/request-changes`], ['get', '/editorial/reporter-applications'],
    ['post', `/editorial/reporter-applications/${id}/approve`], ['post', `/editorial/reporter-applications/${id}/reject`],
    ['get', '/editorial/verified-reporters'], ['get', `/editorial/private-documents/${id}`],
    ['get', '/admin/categories'], ['post', '/admin/categories'], ['patch', `/admin/categories/${id}`],
    ['get', '/tags'], ['post', '/tags'], ['delete', `/tags/${id}`], ['post', `/tags/${id}/merge`],
    ['get', '/admin/complaints'], ['patch', `/admin/complaints/${id}`],
    ['get', '/admin/analytics'], ['get', '/admin/analytics/export'],
    ['get', '/admin/live-news'], ['patch', '/admin/live-news'],
    ['get', '/admin/reporters'], ['patch', `/admin/reporters/${id}`],
    ['get', '/admin/reporter-applications'], ['get', `/admin/private-documents/${id}`],
    ['get', '/admin/finance/overview'], ['get', '/admin/finance/reporters'], ['post', '/admin/finance/payments'],
    ['get', '/newsroom/dashboard'], ['get', '/newsroom/recent-activity'],
    ['get', '/media'], ['post', '/media/upload/image'], ['get', `/media/${id}/file`],
    ['get', '/articles'], ['get', `/articles/${id}/preview`], ['get', `/articles/${id}/sources`],
    ['get', `/articles/${id}/revisions`], ['patch', `/articles/${id}/autosave`],
  ];
  it.each(endpoints)('denies an ungranted feature: %s %s', async (method, path) => {
    const res = await request(app)[method](path).send({});
    expect(res.status).toBe(403);
  });

  it.each([
    ['get', '/admin/users'], ['get', '/admin/dashboard'], ['post', '/admin/co-admins'],
    ['get', '/admin/reels'], ['get', '/admin/reels/upload-config'],
    ['post', '/admin/reels'], ['delete', `/admin/reels/${id}`],
    ['patch', `/admin/users/${id}/permissions`], ['patch', `/admin/users/${id}/role`],
    ['patch', `/admin/users/${id}/status`], ['delete', `/admin/users/${id}`],
    ['post', `/admin/articles/${id}/publish`], ['patch', '/admin/settings'], ['get', '/admin/audit-logs'],
  ])('keeps %s %s admin-only even with every feature', async (method, path) => {
    session.user.permissions = [...CO_ADMIN_PERMISSION_LIST];
    expect((await request(app)[method](path).send({})).status).toBe(403);
  });

  it('allows article review, blocks unrelated features and honors revocation on the next request', async () => {
    vi.spyOn(articleService, 'getEditorialDashboard').mockResolvedValue({ statusCounts: {} });
    session.user.permissions = ['REVIEW_ARTICLES'];
    expect((await request(app).get('/editorial/dashboard')).status).toBe(200);
    expect((await request(app).get('/editorial/reporter-applications')).status).toBe(403);
    expect((await request(app).post('/tags').send({ name: 'News' })).status).toBe(403);
    session.user.permissions = [];
    expect((await request(app).get('/editorial/dashboard')).status).toBe(403);
    expect(articleService.getEditorialDashboard).toHaveBeenCalledTimes(1);
  });

  it('allows reporter management independently from article review', async () => {
    vi.spyOn(reporterService, 'listApplications').mockResolvedValue({ items: [], total: 0 });
    session.user.permissions = ['MANAGE_REPORTERS'];
    expect((await request(app).get('/editorial/reporter-applications')).status).toBe(200);
    expect((await request(app).get('/admin/reporter-applications')).status).toBe(200);
    expect((await request(app).get('/editorial/submissions')).status).toBe(403);
  });

  it('allows reporters to preview their own article when the author is populated', async () => {
    const article = {
      _id: id,
      authorId: { _id: id, fullName: 'Reporter' },
      deletedAt: null,
      currentRevisionId: { headline: 'Preview headline', content: '<p>Preview body</p>' },
    };
    vi.spyOn(Article, 'findById').mockReturnValue(chain(article));
    session.user = { _id: id, role: ROLES.REPORTER };

    const res = await request(app).get(`/articles/${id}/preview`);

    expect(res.status).toBe(200);
    expect(res.body.data.article.currentRevisionId.headline).toBe('Preview headline');
  });

  it('allows categories and tags with their own permission', async () => {
    vi.spyOn(Category, 'find').mockReturnValue(chain([]));
    const category = {
      _id: id,
      name: 'News',
      nameHindi: 'समाचार',
      slug: 'news',
      isActive: true,
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(Category, 'create').mockResolvedValue(category);
    vi.spyOn(Tag, 'find').mockReturnValue(chain([]));
    session.user.permissions = ['MANAGE_CATEGORIES_TAGS'];
    expect((await request(app).get('/admin/categories')).status).toBe(200);
    expect((await request(app).post('/admin/categories').send({
      name: category.name,
      nameHindi: category.nameHindi,
    })).status).toBe(201);
    vi.spyOn(Category, 'findById').mockResolvedValue(category);
    const deleteOne = vi.spyOn(Category, 'deleteOne');
    const deletion = await request(app).delete(`/admin/categories/${id}`);
    expect(deletion.status).toBe(200);
    expect(deletion.body.data).toEqual({ isActive: false, dataPreserved: true });
    expect(category.isActive).toBe(false);
    expect(category.save).toHaveBeenCalledTimes(1);
    expect(deleteOne).not.toHaveBeenCalled();
    expect((await request(app).get('/tags')).status).toBe(200);
  });

  it('hides categories without deleting their referenced article data', async () => {
    session.user.permissions = ['MANAGE_CATEGORIES_TAGS'];
    const category = {
      _id: id,
      name: 'News',
      slug: 'news',
      isActive: true,
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(Category, 'findById').mockResolvedValue(category);
    const deleteOne = vi.spyOn(Category, 'deleteOne');

    const res = await request(app).delete(`/admin/categories/${id}`);

    expect(res.status).toBe(200);
    expect(category.isActive).toBe(false);
    expect(category.save).toHaveBeenCalledTimes(1);
    expect(deleteOne).not.toHaveBeenCalled();
  });

  it('allows complaints with their own permission', async () => {
    vi.spyOn(Complaint, 'find').mockReturnValue(chain([]));
    vi.spyOn(Complaint, 'countDocuments').mockResolvedValue(0);
    session.user.permissions = ['MANAGE_COMPLAINTS'];
    expect((await request(app).get('/admin/complaints')).status).toBe(200);
  });

  it('allows analytics exports independently', async () => {
    vi.spyOn(Article, 'find').mockReturnValue(chain([]));
    session.user.permissions = ['VIEW_ANALYTICS'];
    expect((await request(app).get('/admin/analytics/export?type=articles')).status).toBe(200);
  });

  it('allows finance reporter selection without granting reporter management or private files', async () => {
    const query = chain([{ _id: id, displayName: 'Reporter', userId: { _id: id, fullName: 'Reporter' } }]);
    vi.spyOn(ReporterProfile, 'find').mockReturnValue(query);
    session.user.permissions = ['MANAGE_ADS_FINANCE'];
    expect((await request(app).get('/admin/finance/reporters')).status).toBe(200);
    expect(query.select).toHaveBeenCalledWith('userId displayName');
    expect((await request(app).get('/admin/reporters')).status).toBe(403);
    expect((await request(app).get(`/editorial/private-documents/${id}`)).status).toBe(403);
    // The upload handler is reached and reports the missing file, not a permission denial.
    expect((await request(app).post('/media/upload/image')).status).toBe(400);
  });

  it('allows live news changes only with the dedicated co-admin permission', async () => {
    const url = 'https://www.youtube.com/live/dQw4w9WgXcQ';
    vi.spyOn(SiteSetting, 'findOne').mockResolvedValue({ youtubeLiveUrl: url });
    vi.spyOn(SiteSetting, 'findOneAndUpdate').mockResolvedValue({ _id: id, youtubeLiveUrl: url });
    session.user.permissions = ['MANAGE_LIVE_NEWS'];

    const read = await request(app).get('/admin/live-news');
    expect(read.status).toBe(200);
    expect(read.body.data.youtubeLiveUrl).toBe(url);

    const update = await request(app).patch('/admin/live-news').send({ youtubeLiveUrl: url });
    expect(update.status).toBe(200);
    expect(update.body.data.youtubeLiveUrl).toBe(url);
    expect(recordAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: 'LIVE_NEWS_SETTINGS_UPDATED' }));
  });

  it('serves public reels without exposing stored media paths', async () => {
    const reels = [{ _id: id, title: 'News reel', caption: 'A short update' }];
    const query = chain(reels);
    vi.spyOn(Reel, 'find').mockReturnValue(query);
    vi.spyOn(ReelLike, 'aggregate').mockResolvedValue([
      { _id: id, likeCount: 3, likedByUser: 0 },
    ]);

    const res = await request(app).get('/reels?limit=999');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { ...reels[0], likeCount: 3, likedByUser: false },
    ]);
    expect(Reel.find).toHaveBeenCalledWith({ deletedAt: null });
    expect(query.limit).toHaveBeenCalledWith(30);
    expect(query.select).toHaveBeenCalledWith('title caption createdAt');
  });

  it('lets signed-in users like a reel and returns the updated count', async () => {
    vi.spyOn(Reel, 'exists').mockResolvedValue({ _id: id });
    vi.spyOn(ReelLike, 'updateOne').mockResolvedValue({ acknowledged: true });
    vi.spyOn(ReelLike, 'countDocuments').mockResolvedValue(4);
    vi.spyOn(ReelLike, 'exists').mockResolvedValue({ _id: id });

    const res = await request(app).put(`/reels/${id}/like`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ likeCount: 4, likedByUser: true });
    expect(ReelLike.updateOne).toHaveBeenCalledWith(
      { reelId: expect.anything(), userId: id },
      { $setOnInsert: { reelId: expect.anything(), userId: id } },
      { upsert: true }
    );
  });

  it('includes published article thumbnails in notification results', async () => {
    const thumbnailUrl = '/media/news-thumbnail.webp';
    const items = [{
      _id: id,
      title: 'समाचार प्रकाशित',
      articleId: {
        publishedRevisionId: {
          headline: 'प्रकाशित समाचार शीर्षक',
          featuredImageId: { thumbnailUrl, publicUrl: '/media/news.webp' },
        },
      },
    }];
    const query = chain(items);
    vi.spyOn(Notification, 'find').mockReturnValue(query);
    vi.spyOn(Notification, 'countDocuments').mockResolvedValue(0);

    const res = await request(app).get('/reader/notifications');

    expect(res.status).toBe(200);
    expect(res.body.data[0].articleId.publishedRevisionId.featuredImageId.thumbnailUrl)
      .toBe(thumbnailUrl);
    expect(query.populate).toHaveBeenCalledWith(expect.objectContaining({ path: 'articleId' }));
  });

  it('returns the configured reel upload limit to admins', async () => {
    session.user = { _id: id, role: ROLES.ADMIN };

    const res = await request(app).get('/admin/reels/upload-config');

    expect(res.status).toBe(200);
    expect(res.body.data.maxFileSizeMb).toBe(env.maxReelVideoSizeMb);
  });

  it('does not let reporter management change an admin account through a former reporter profile', async () => {
    session.user.permissions = ['MANAGE_REPORTERS'];
    vi.spyOn(ReporterProfile, 'findById').mockResolvedValue({ userId: id });
    vi.spyOn(User, 'findById').mockResolvedValue({ role: ROLES.ADMIN });
    expect((await request(app).patch(`/admin/reporters/${id}`).send({ designation: 'Editor' })).status).toBe(403);
  });

  it('retains admin access without explicit permissions and reporter CMS access', async () => {
    vi.spyOn(articleService, 'getEditorialDashboard').mockResolvedValue({});
    session.user = { role: ROLES.ADMIN, permissions: [] };
    expect((await request(app).get('/editorial/dashboard')).status).toBe(200);
    vi.spyOn(Tag, 'find').mockReturnValue(chain([]));
    session.user = { role: ROLES.REPORTER, permissions: [] };
    expect((await request(app).get('/tags')).status).toBe(200);
    session.user = { role: ROLES.READER, permissions: [...CO_ADMIN_PERMISSION_LIST] };
    expect((await request(app).get('/admin/categories')).status).toBe(403);
  });

  it('rejects missing authentication and missing permission fields', () => {
    const next = vi.fn();
    requirePermission('REVIEW_ARTICLES')({}, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
    requirePermission('REVIEW_ARTICLES')({ user: { role: ROLES.CO_ADMIN } }, {}, next);
    expect(next.mock.calls[1][0].statusCode).toBe(403);
  });
});

describe('Admin permission assignment', () => {
  beforeEach(() => { session.user = { _id: '507f191e810c19729de860ea', role: ROLES.ADMIN }; });

  it.each([{ permissions: ['REVIEW_ARTICLES', 'MANAGE_REPORTERS'] }, { permissions: [] }])('persists the selected permissions on creation: $permissions', async ({ permissions }) => {
    vi.spyOn(User, 'findOne').mockResolvedValue(null);
    vi.spyOn(User, 'create').mockImplementation(async (payload) => ({
      ...payload, _id: id, toJSON: () => ({ _id: id, role: payload.role, permissions: payload.permissions }),
    }));
    const res = await request(app).post('/admin/co-admins').send({
      fullName: 'Test Editor', staffId: 'TEST-EDITOR', email: 'editor@example.com', password: 'ExamplePassword123!', permissions,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.permissions).toEqual(permissions);
    expect(User.create.mock.calls[0][0].permissions).toEqual(permissions);
    expect(recordAuditLog).toHaveBeenCalledWith(expect.objectContaining({ newState: expect.objectContaining({ permissions }) }));
  });

  it('rejects unknown permissions on create and update', async () => {
    expect((await request(app).post('/admin/co-admins').send({ fullName: 'Test Editor', permissions: ['PUBLISH_ARTICLES'] })).status).toBe(400);
    expect((await request(app).patch(`/admin/users/${id}/permissions`).send({ permissions: ['ADMIN'] })).status).toBe(400);
  });

  it('updates permissions, audits old/new grants, and supports revoking all access', async () => {
    const target = { _id: id, role: ROLES.CO_ADMIN, permissions: ['REVIEW_ARTICLES'], save: vi.fn() };
    vi.spyOn(User, 'findById').mockResolvedValue(target);
    const res = await request(app).patch(`/admin/users/${id}/permissions`).send({ permissions: ['MANAGE_REPORTERS', 'MANAGE_REPORTERS'] });
    expect(res.status).toBe(200);
    expect(target.permissions).toEqual(['MANAGE_REPORTERS']);
    expect(recordAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      previousState: { permissions: ['REVIEW_ARTICLES'] }, newState: { permissions: ['MANAGE_REPORTERS'] },
    }));
    expect((await request(app).patch(`/admin/users/${id}/permissions`).send({ permissions: [] })).status).toBe(200);
    expect(target.permissions).toEqual([]);
  });

  it('rejects assignments to non-co-admin accounts', async () => {
    vi.spyOn(User, 'findById').mockResolvedValue({ role: ROLES.ADMIN });
    expect((await request(app).patch(`/admin/users/${id}/permissions`).send({ permissions: [] })).status).toBe(400);
  });

  it('clears old grants when the account role changes', async () => {
    const target = { _id: id, role: ROLES.CO_ADMIN, permissions: ['MANAGE_REPORTERS'], save: vi.fn() };
    vi.spyOn(User, 'findById').mockResolvedValue(target);
    expect((await request(app).patch(`/admin/users/${id}/role`).send({ role: ROLES.READER })).status).toBe(200);
    expect(target.permissions).toEqual([]);
  });
});
