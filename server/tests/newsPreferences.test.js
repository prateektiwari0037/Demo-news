import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import readerRoutes from '../src/routes/readerRoutes.js';
import publicRoutes from '../src/routes/publicRoutes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { Article, ArticleRevision, Category, Location, User } from '../src/models/index.js';
import { articleService } from '../src/services/articleService.js';
import { newsPreferencesSchema } from '../src/validators/schemas.js';
import { articleLanguageFilter, localizePublishedArticle } from '../src/services/articleLanguage.js';

const session = vi.hoisted(() => ({ user: null }));
vi.mock('../src/middleware/auth.js', async (original) => ({
  ...(await original()),
  optionalAuth: (req, _res, next) => { req.user = session.user; next(); },
  authenticate: (req, res, next) => {
    if (!session.user) return res.status(401).json({ success: false });
    req.user = session.user;
    next();
  },
}));
const app = express();
app.use(express.json(), readerRoutes, publicRoutes, errorHandler);
const ids = Array.from({ length: 8 }, (_, index) => `507f1f77bcf86cd7994390${String(index).padStart(2, '0')}`);
const preferences = { language: 'en', stateId: ids[0], districtId: ids[1], categoryIds: ids.slice(2, 7) };
const chain = (value) => {
  const query = {};
  for (const method of ['select', 'sort', 'skip', 'limit', 'populate', 'lean']) query[method] = vi.fn(() => query);
  query.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return query;
};
beforeEach(() => { session.user = { _id: ids[7], role: 'READER', newsPreferences: { ...preferences, completedAt: new Date() } }; });
afterEach(() => vi.restoreAllMocks());

describe('News preference validation and persistence', () => {
  it.each([
    { categoryIds: Array(5).fill(ids[2]) }, { language: 'xx' },
    { stateId: 'invalid' }, { districtId: null },
  ])('rejects invalid selections: %j', (invalid) => {
    expect(newsPreferencesSchema.safeParse({ ...preferences, ...invalid }).success).toBe(false);
  });

  it.each(['READER', 'REPORTER', 'CO_ADMIN', 'ADMIN'])('saves selections for %s without changing role or permissions', async (role) => {
    session.user.role = role;
    vi.spyOn(Location, 'findOne').mockResolvedValue({ _id: ids[0] });
    vi.spyOn(Category, 'find').mockResolvedValue(preferences.categoryIds.map((_id) => ({ _id })));
    const update = vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue({ ...session.user, newsPreferences: preferences });
    const res = await request(app).put('/reader/news-preferences').send({ ...preferences, userId: 'someone-else', role: 'ADMIN', permissions: ['MANAGE_REPORTERS'] });
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith(ids[7], {
      $set: { newsPreferences: { ...preferences, completedAt: expect.any(Date) } },
    }, { new: true, runValidators: true });
    expect(Location.findOne).toHaveBeenCalledWith({ _id: ids[1], type: 'DISTRICT', parentId: ids[0], isActive: true });
  });

  it('rejects a district outside the selected state before saving', async () => {
    vi.spyOn(Location, 'findOne').mockResolvedValueOnce({ _id: ids[0] }).mockResolvedValueOnce(null);
    vi.spyOn(Category, 'find').mockResolvedValue(Array(5).fill({}));
    const update = vi.spyOn(User, 'findByIdAndUpdate');
    expect((await request(app).put('/reader/news-preferences').send(preferences)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects removed or inactive categories before saving', async () => {
    vi.spyOn(Location, 'findOne').mockResolvedValue({});
    vi.spyOn(Category, 'find').mockResolvedValue(Array(4).fill({}));
    const update = vi.spyOn(User, 'findByIdAndUpdate');
    expect((await request(app).put('/reader/news-preferences').send(preferences)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it('requires authentication for saving preferences', async () => {
    session.user = null;
    expect((await request(app).put('/reader/news-preferences').send(preferences)).status).toBe(401);
  });
});

describe('Landing news for every reader', () => {
  it('uses saved preferences as ranking hints and keeps all categories accessible', async () => {
    const list = vi.spyOn(articleService, 'listPublished').mockResolvedValue({ items: [], total: 30 });
    const res = await request(app).get('/news/landing?page=2&limit=9');
    expect(res.status).toBe(200);
    expect(list).toHaveBeenCalledWith({ page: 2, limit: 9, language: 'en', preferences: session.user.newsPreferences });
    expect(res.body.meta.total).toBe(30);
    expect(res.body.meta.hasNext).toBe(true);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });

  it('serves the same landing endpoint for anonymous readers', async () => {
    session.user = null;
    const list = vi.spyOn(articleService, 'listPublished').mockResolvedValue({ items: [], total: 0 });
    expect((await request(app).get('/news/landing?language=en')).status).toBe(200);
    expect(list).toHaveBeenCalledWith({ page: 1, limit: 12, language: 'en', preferences: undefined });
  });

  it.each([[], ids.slice(2, 6), ids.slice(2, 8)])('accepts any number of unique favourites: %j', (...categoryIds) => {
    expect(newsPreferencesSchema.safeParse({ ...preferences, categoryIds }).success).toBe(true);
  });

  it('orders favourites before pagination, preserves database order and retains non-favourites', async () => {
    const docs = ids.slice(0, 4).map((_id, i) => ({
      _id, categoryId: i < 2 ? ids[2] : ids[7], slug: 'story-' + i,
      publishedRevisionId: { headline: 'Story ' + i, language: i % 2 ? 'hi' : 'en' },
    }));
    const aggregate = vi.spyOn(Article, 'aggregate').mockImplementation(async (pipeline) => {
      const skip = pipeline.find((stage) => stage.$skip !== undefined).$skip;
      return docs.slice(skip, skip + 2).map(({ _id }) => ({ _id }));
    });
    const find = vi.spyOn(Article, 'find').mockImplementation((filter) => {
      const wanted = filter.$and[1]._id.$in;
      return chain(docs.filter((doc) => wanted.includes(doc._id)).reverse());
    });
    const count = vi.spyOn(Article, 'countDocuments').mockResolvedValue(4);
    const first = await articleService.listPublished({ language: 'en', preferences, page: 1, limit: 2 });
    const second = await articleService.listPublished({ language: 'en', preferences, page: 2, limit: 2 });
    expect([...first.items, ...second.items].map((item) => item._id)).toEqual(ids.slice(0, 4));
    expect(first.total).toBe(4);
    expect(second.items.map((item) => item.language)).toEqual(['en', 'hi']);
    const pipeline = aggregate.mock.calls[0][0];
    expect(pipeline[0].$match).toMatchObject({ status: 'PUBLISHED', deletedAt: null, publishedRevisionId: { $ne: null } });
    expect(pipeline[0].$match.categoryId).toBeUndefined();
    expect(pipeline[0].$match.stateId).toBeUndefined();
    expect(pipeline[0].$match.locationId).toBeUndefined();
    expect(pipeline[1].$addFields.favouriteRank.$cond[0].$in[1].map(String)).toEqual(preferences.categoryIds);
    expect(pipeline[2]).toEqual({ $sort: { favouriteRank: -1, locationRank: -1, publishedAt: -1, _id: -1 } });
    expect(pipeline[3]).toEqual({ $skip: 0 });
    expect(aggregate.mock.calls[1][0][3]).toEqual({ $skip: 2 });
    expect(count).toHaveBeenCalledWith(pipeline[0].$match);
    expect(find).toHaveBeenCalledTimes(2);
  });
});

describe('News language content', () => {
  const original = {
    language: 'hi', headline: 'मूल शीर्षक', content: '<p>मूल समाचार</p>', summary: 'मूल सारांश',
    translations: { en: { headline: 'Translated headline', content: '<p>English news content.</p>' } },
  };
  it('keeps both Hindi and English originals visible when English is selected', async () => {
    const revisions = vi.spyOn(ArticleRevision, 'distinct');
    expect(await articleLanguageFilter('en')).toEqual({});
    expect(revisions).not.toHaveBeenCalled();
    const hindi = localizePublishedArticle(original, 'en');
    expect(hindi.language).toBe('hi');
    expect(hindi.headline).toBe(original.headline);
    expect(hindi.requestedLanguageAvailable).toBe(true);
    expect(localizePublishedArticle({ ...original, language: 'en', headline: 'English story' }, 'en').headline).toBe('English story');
  });

  it('marks unavailable Hindi translations explicitly instead of claiming to translate', () => {
    const result = localizePublishedArticle({ ...original, language: 'en', translations: {} }, 'hi');
    expect(result.requestedLanguageAvailable).toBe(false);
    expect(result.headline).toBe(original.headline);
  });

  it('filters by revision language or a complete translation', async () => {
    const revisions = vi.spyOn(ArticleRevision, 'distinct').mockResolvedValue([ids[0]]);
    expect(await articleLanguageFilter('hi')).toEqual({ publishedRevisionId: { $in: [ids[0]] } });
    expect(revisions).toHaveBeenCalledWith('_id', {
      $or: [{ language: 'hi' }, { 'translations.hi.headline': /\S/, 'translations.hi.content': /\S/ }],
    });
  });

  it('combines language, categories and publication constraints before pagination/counting', async () => {
    vi.spyOn(ArticleRevision, 'distinct').mockResolvedValue([ids[0]]);
    const find = vi.spyOn(Article, 'find').mockReturnValue(chain([]));
    const count = vi.spyOn(Article, 'countDocuments').mockResolvedValue(0);
    await articleService.listPublished({ language: 'hi', categoryIds: preferences.categoryIds, limit: 9 });
    const filter = find.mock.calls[0][0];
    expect(filter).toMatchObject({ status: 'PUBLISHED', deletedAt: null, publishedRevisionId: { $in: [ids[0]] }, categoryId: { $in: preferences.categoryIds } });
    expect(filter.$or[1].publishedAt.$lte).toBeInstanceOf(Date);
    expect(count).toHaveBeenCalledWith(filter);
  });

  it('passes the language through public homepage and latest endpoints', async () => {
    const latest = vi.spyOn(articleService, 'listPublished').mockResolvedValue({ items: [], total: 0 });
    vi.spyOn(articleService, 'getBreakingNews').mockResolvedValue([]);
    vi.spyOn(articleService, 'getFeaturedNews').mockResolvedValue([]);
    vi.spyOn(Category, 'find').mockReturnValue(chain([]));
    vi.spyOn(Location, 'find').mockReturnValue(chain([]));
    expect((await request(app).get('/home?language=en')).status).toBe(200);
    expect((await request(app).get('/news/latest?language=en')).status).toBe(200);
    expect(latest).toHaveBeenCalledWith(expect.objectContaining({ language: 'en' }));
  });
});
