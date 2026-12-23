import { Router } from 'express';
import fs from 'fs';
import { Category, Location, Reel, ReelLike, SiteSetting } from '../models/index.js';
import { articleService } from '../services/articleService.js';
import { storageService } from '../services/storageService.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { parsePagination } from '../utils/strings.js';
import { notFound } from '../utils/errors.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get(
  '/reels',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
    const items = await Reel.find({ deletedAt: null })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('title caption createdAt')
      .lean();
    res.setHeader('Cache-Control', 'private, no-store');
    const summaries = items.length
      ? await ReelLike.aggregate([
          { $match: { reelId: { $in: items.map((item) => item._id) } } },
          {
            $group: {
              _id: '$reelId',
              likeCount: { $sum: 1 },
              likedByUser: {
                $sum: {
                  $cond: [{ $eq: ['$userId', req.user?._id || null] }, 1, 0],
                },
              },
            },
          },
        ])
      : [];
    const summaryByReelId = new Map(
      summaries.map((summary) => [String(summary._id), summary])
    );
    return sendSuccess(
      res,
      items.map((item) => {
        const summary = summaryByReelId.get(String(item._id));
        return {
          ...item,
          likeCount: summary?.likeCount || 0,
          likedByUser: Boolean(summary?.likedByUser),
        };
      })
    );
  })
);

router.get(
  '/reels/:id/video',
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
      throw notFound('रील नहीं मिली।');
    }
    const reel = await Reel.findOne({ _id: req.params.id, deletedAt: null })
      .select('storedFilename mimeType')
      .lean();
    if (!reel) throw notFound('रील नहीं मिली।');

    const filePath = storageService.resolvePublicMediaPath(reel.storedFilename);
    if (!fs.existsSync(filePath)) throw notFound('रील वीडियो उपलब्ध नहीं है।');
    res.setHeader('Content-Type', reel.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(filePath);
  })
);

router.get('/news/landing', optionalAuth, asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const { page, limit } = parsePagination(req.query, 12, 40);
  const preferences = req.user?.newsPreferences;
  const { items, total } = await articleService.listPublished({
    page, limit,
    language: req.query.language || preferences?.language,
    preferences: preferences?.completedAt ? preferences : undefined,
  });
  return sendPaginated(res, items, { page, limit, total });
}));

router.get(
  '/settings/public',
  asyncHandler(async (_req, res) => {
    const setting = await SiteSetting.findOne({ key: 'main' }).lean();
    return sendSuccess(
      res,
      setting || {
        publicationName: 'शब्दबाण',
        publicationNameEn: 'ShabdBan',
        tagline: 'सच की पैनी धार — निष्पक्ष हिंदी समाचार',
        contactEmail: 'editor@shabdban.local',
        contactPhone: '+91-00000-00000',
        officeAddress: 'लखनऊ, उत्तर प्रदेश, भारत',
        grievanceOfficerName: 'संपादकीय शिकायत अधिकारी',
        grievanceOfficerEmail: 'grievance@shabdban.local',
        socialLinks: {},
        showDemoBanner: true,
      }
    );
  })
);

router.get(
  '/news',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 50);
    const { items, total } = await articleService.listPublished({ language: req.query.language,
      page,
      limit,
      categorySlug: req.query.category,
      locationId: req.query.locationId,
      stateId: req.query.stateId,
      q: req.query.q,
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
    });
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/news/latest',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const { items, total } = await articleService.listPublished({ language: req.query.language, page, limit });
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/news/breaking',
  asyncHandler(async (req, res) => {
    const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 5));
    const items = await articleService.getBreakingNews(limit, req.query.language);
    return sendSuccess(res, items);
  })
);

router.get(
  '/news/featured',
  asyncHandler(async (req, res) => {
    const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 5));
    const items = await articleService.getFeaturedNews(limit, req.query.language);
    return sendSuccess(res, items);
  })
);

router.get(
  '/news/:slug',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await articleService.getPublishedBySlug(req.params.slug, req.query.language);
    return sendSuccess(res, result);
  })
);

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const items = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, nameHindi: 1 })
      .lean();
    return sendSuccess(res, items);
  })
);

router.get(
  '/categories/:slug/news',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const category = await Category.findOne({
      slug: req.params.slug.toLowerCase(),
      isActive: true,
    }).lean();
    const { items, total } = await articleService.listPublished({ language: req.query.language,
      page,
      limit,
      categorySlug: req.params.slug,
    });
    return sendSuccess(
      res,
      { category, articles: items },
      'OK',
      200,
      {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      }
    );
  })
);

router.get(
  '/locations',
  asyncHandler(async (req, res) => {
    const filter = { isActive: true };
    if (req.query.type) filter.type = req.query.type;
    if (req.query.parentId) filter.parentId = req.query.parentId;
    const items = await Location.find(filter)
      .sort({ type: -1, displayOrder: 1, nameHindi: 1 })
      .lean();
    return sendSuccess(res, items);
  })
);

router.get(
  '/locations/:id/news',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const loc = await Location.findById(req.params.id).lean();
    const query =
      loc && loc.type === 'STATE'
        ? { page, limit, stateId: loc._id }
        : { page, limit, locationId: req.params.id };
    const { items, total } = await articleService.listPublished({ ...query, language: req.query.language });
    return sendSuccess(
      res,
      { location: loc, articles: items },
      'OK',
      200,
      {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      }
    );
  })
);

router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const { items, total } = await articleService.listPublished({ language: req.query.language,
      page,
      limit,
      q: req.query.q || '',
      categorySlug: req.query.category,
      locationId: req.query.locationId,
      stateId: req.query.stateId,
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
    });
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/reporters/:id',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const result = await articleService.getReporterPublicProfile(req.params.id, {
      language: req.query.language,
      page,
      limit,
    });
    return sendSuccess(res, result, 'OK', 200, {
      page,
      limit,
      total: result.total,
      totalPages: Math.max(1, Math.ceil(result.total / limit)),
    });
  })
);

// Phase 5 consolidated homepage feed
router.get(
  '/home',
  optionalAuth,
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const [breaking, featured, latestRes, categories, locations] =
      await Promise.all([
        articleService.getBreakingNews(5, req.query.language),
        articleService.getFeaturedNews(4, req.query.language),
        articleService.listPublished({ language: req.query.language || req.user?.newsPreferences?.language, page: 1, limit: 12, preferences: req.user?.newsPreferences?.completedAt ? req.user.newsPreferences : undefined }),
        Category.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
        Location.find({ isActive: true }).sort({ type: -1, displayOrder: 1 }).lean(),
      ]);

    return sendSuccess(res, {
      breaking,
      featured,
      latest: latestRes.items,
      categories,
      states: locations.filter((l) => l.type === 'STATE'),
      districts: locations.filter((l) => l.type === 'DISTRICT'),
    });
  })
);

// Phase 5 slug-based geographic endpoints
router.get(
  '/states',
  asyncHandler(async (_req, res) => {
    const states = await Location.find({ type: 'STATE', isActive: true })
      .sort({ displayOrder: 1, nameHindi: 1 })
      .lean();
    return sendSuccess(res, states);
  })
);

router.get(
  '/states/:slug/news',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const state = await Location.findOne({
      slug: req.params.slug.toLowerCase(),
      type: 'STATE',
      isActive: true,
    }).lean();
    if (!state) {
      return sendSuccess(res, { state: null, districts: [], articles: [] }, 'OK', 200, {
        page,
        limit,
        total: 0,
        totalPages: 1,
      });
    }
    const [districts, { items, total }] = await Promise.all([
      Location.find({ type: 'DISTRICT', parentId: state._id, isActive: true })
        .sort({ displayOrder: 1, nameHindi: 1 })
        .lean(),
      articleService.listPublished({ language: req.query.language, page, limit, stateId: state._id }),
    ]);
    return sendSuccess(res, { state, districts, articles: items }, 'OK', 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

router.get(
  '/districts',
  asyncHandler(async (req, res) => {
    const filter = { type: 'DISTRICT', isActive: true };
    if (req.query.stateSlug) {
      const state = await Location.findOne({
        slug: String(req.query.stateSlug).toLowerCase(),
        type: 'STATE',
      }).lean();
      if (!state) return sendSuccess(res, []);
      filter.parentId = state._id;
    }
    const districts = await Location.find(filter)
      .sort({ displayOrder: 1, nameHindi: 1 })
      .populate('parentId', 'name nameHindi slug')
      .lean();
    return sendSuccess(res, districts);
  })
);

router.get(
  '/districts/:stateSlug/:districtSlug/news',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 40);
    const state = await Location.findOne({
      slug: req.params.stateSlug.toLowerCase(),
      type: 'STATE',
    }).lean();
    const district = state
      ? await Location.findOne({
          slug: req.params.districtSlug.toLowerCase(),
          type: 'DISTRICT',
          parentId: state._id,
        }).lean()
      : null;

    if (!state || !district) {
      return sendSuccess(
        res,
        { state, district, articles: [] },
        'OK',
        200,
        { page, limit, total: 0, totalPages: 1 }
      );
    }

    const { items, total } = await articleService.listPublished({ language: req.query.language,
      page,
      limit,
      locationId: district._id,
      categorySlug: req.query.category || undefined,
    });
    return sendSuccess(res, { state, district, articles: items }, 'OK', 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

router.get(
  '/news/:slug/related',
  asyncHandler(async (req, res) => {
    const { related } = await articleService.getPublishedBySlug(req.params.slug, req.query.language);
    return sendSuccess(res, related);
  })
);

export default router;
