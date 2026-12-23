import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import {
  Article,
  ArticleReaction,
  Notification,
  ReadingHistory,
  Reel,
  ReelLike,
  User,
} from '../models/index.js';
import { REACTION_TYPES } from '../models/ArticleReaction.js';
import { ARTICLE_STATUS } from '../constants/index.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { badRequest, notFound } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { parsePagination } from '../utils/strings.js';

const router = Router();

const reactionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'बहुत अधिक प्रतिक्रिया अनुरोध। कृपया कुछ क्षण प्रतीक्षा करें।',
  },
});

const ensureValidObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw badRequest(`अमान्य ${label}।`);
  }
  return new mongoose.Types.ObjectId(id);
};

const buildReactionSummary = async (articleObjectId, userId = null) => {
  const rows = await ArticleReaction.aggregate([
    { $match: { articleId: articleObjectId } },
    { $group: { _id: '$reaction', count: { $sum: 1 } } },
  ]);

  const counts = REACTION_TYPES.reduce((acc, r) => {
    acc[r] = 0;
    return acc;
  }, {});
  let total = 0;
  for (const row of rows) {
    if (counts[row._id] !== undefined) {
      counts[row._id] = row.count;
      total += row.count;
    }
  }

  let userReaction = null;
  if (userId) {
    const mine = await ArticleReaction.findOne({
      articleId: articleObjectId,
      userId,
    })
      .select('reaction')
      .lean();
    userReaction = mine?.reaction || null;
  }

  return { counts, total, userReaction };
};

// =========================================================================
// 1. ARTICLE REACTIONS (Like, Love, Insightful, Sad)
// =========================================================================
router.get(
  '/articles/:articleId/reactions',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const articleId = ensureValidObjectId(req.params.articleId, 'समाचार ID');
    const summary = await buildReactionSummary(articleId, req.user?._id || null);
    return sendSuccess(res, summary);
  })
);

router.put(
  '/articles/:articleId/reactions',
  authenticate,
  reactionLimiter,
  asyncHandler(async (req, res) => {
    const articleId = ensureValidObjectId(req.params.articleId, 'समाचार ID');
    const reaction = String(req.body?.reaction || '').toUpperCase();
    if (!REACTION_TYPES.includes(reaction)) {
      throw badRequest('अमान्य प्रतिक्रिया। केवल LIKE, LOVE, INSIGHTFUL या SAD स्वीकार्य हैं।');
    }

    const article = await Article.findOne({
      _id: articleId,
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
    }).select('_id');
    if (!article) throw notFound('प्रकाशित समाचार नहीं मिला।');

    await ArticleReaction.findOneAndUpdate(
      { userId: req.user._id, articleId },
      { $set: { reaction } },
      { upsert: true, new: true, runValidators: true }
    );

    const summary = await buildReactionSummary(articleId, req.user._id);
    return sendSuccess(res, summary, 'प्रतिक्रिया सहेजी गई।');
  })
);

router.delete(
  '/articles/:articleId/reactions',
  authenticate,
  reactionLimiter,
  asyncHandler(async (req, res) => {
    const articleId = ensureValidObjectId(req.params.articleId, 'समाचार ID');
    await ArticleReaction.deleteOne({ userId: req.user._id, articleId });
    const summary = await buildReactionSummary(articleId, req.user._id);
    return sendSuccess(res, summary, 'प्रतिक्रिया हटाई गई।');
  })
);

const getReelLikeSummary = async (reelId, userId) => {
  const [likeCount, liked] = await Promise.all([
    ReelLike.countDocuments({ reelId }),
    ReelLike.exists({ reelId, userId }),
  ]);
  return { likeCount, likedByUser: Boolean(liked) };
};

router.put(
  '/reels/:reelId/like',
  authenticate,
  reactionLimiter,
  asyncHandler(async (req, res) => {
    const reelId = ensureValidObjectId(req.params.reelId, 'रील ID');
    const reelExists = await Reel.exists({ _id: reelId, deletedAt: null });
    if (!reelExists) throw notFound('रील नहीं मिली।');

    await ReelLike.updateOne(
      { reelId, userId: req.user._id },
      { $setOnInsert: { reelId, userId: req.user._id } },
      { upsert: true }
    );
    return sendSuccess(
      res,
      await getReelLikeSummary(reelId, req.user._id),
      'रील पसंद की गई।'
    );
  })
);

router.delete(
  '/reels/:reelId/like',
  authenticate,
  reactionLimiter,
  asyncHandler(async (req, res) => {
    const reelId = ensureValidObjectId(req.params.reelId, 'रील ID');
    const reelExists = await Reel.exists({ _id: reelId, deletedAt: null });
    if (!reelExists) throw notFound('रील नहीं मिली।');

    await ReelLike.deleteOne({ reelId, userId: req.user._id });
    return sendSuccess(
      res,
      await getReelLikeSummary(reelId, req.user._id),
      'रील पसंद से हटाई गई।'
    );
  })
);

// =========================================================================
// 2. READER NOTIFICATIONS (Unread Count, Mark Read, Delete, Preferences)
// =========================================================================
router.get(
  '/reader/notifications/unread-count',
  authenticate,
  asyncHandler(async (req, res) => {
    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });
    return sendSuccess(res, { unreadCount });
  })
);

router.get(
  '/reader/notifications',
  authenticate,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);
    const filter = { userId: req.user._id };
    if (req.query.unreadOnly === 'true') filter.isRead = false;

    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'articleId',
          select: 'publishedRevisionId',
          populate: {
            path: 'publishedRevisionId',
            select: 'headline featuredImageId',
            populate: {
              path: 'featuredImageId',
              select: 'thumbnailUrl publicUrl altText',
            },
          },
        })
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    return sendSuccess(res, items, 'OK', 200, {
      page,
      limit,
      total,
      unreadCount,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    });
  })
);

router.patch(
  '/reader/notifications/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    return sendSuccess(res, { unreadCount: 0 }, 'सभी सूचनाएं पढ़ी हुई चिह्नित की गईं।');
  })
);

router.patch(
  '/reader/notifications/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = ensureValidObjectId(req.params.id, 'सूचना ID');
    const updated = await Notification.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!updated) throw notFound('सूचना नहीं मिली।');
    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });
    return sendSuccess(res, { notification: updated, unreadCount }, 'सूचना पढ़ी हुई चिह्नित की गई।');
  })
);

router.delete(
  '/reader/notifications/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = ensureValidObjectId(req.params.id, 'सूचना ID');
    const result = await Notification.deleteOne({ _id: id, userId: req.user._id });
    if (!result.deletedCount) throw notFound('सूचना नहीं मिली।');
    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });
    return sendSuccess(res, { deleted: true, unreadCount }, 'सूचना हटाई गई।');
  })
);

// Engagement preferences (notification settings + history tracking toggle)
router.get(
  '/reader/engagement-preferences',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('engagementPrefs').lean();
    return sendSuccess(res, {
      trackReadingHistory: user?.engagementPrefs?.trackReadingHistory !== false,
      notifyPublishedNews: user?.engagementPrefs?.notifyPublishedNews !== false,
      notifyAnnouncements: user?.engagementPrefs?.notifyAnnouncements !== false,
      notifyReplies: user?.engagementPrefs?.notifyReplies !== false,
    });
  })
);

router.patch(
  '/reader/engagement-preferences',
  authenticate,
  asyncHandler(async (req, res) => {
    const allowed = [
      'trackReadingHistory',
      'notifyPublishedNews',
      'notifyAnnouncements',
      'notifyReplies',
    ];
    const update = {};
    for (const key of allowed) {
      if (typeof req.body?.[key] === 'boolean') {
        update[`engagementPrefs.${key}`] = req.body[key];
      }
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: update },
      { new: true }
    )
      .select('engagementPrefs')
      .lean();
    return sendSuccess(res, user.engagementPrefs, 'प्राथमिकताएं सहेजी गईं।');
  })
);

// =========================================================================
// 3. READING HISTORY (Auto-track, Progress, Delete Single, Clear All)
// =========================================================================
router.get(
  '/reader/history',
  authenticate,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);

    const [rows, total] = await Promise.all([
      ReadingHistory.find({ userId: req.user._id })
        .sort({ lastViewedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'articleId',
          match: { status: ARTICLE_STATUS.PUBLISHED, deletedAt: null },
          populate: [
            { path: 'categoryId', select: 'name nameHindi slug' },
            {
              path: 'publishedRevisionId',
              select: 'headline summary featuredImageId',
              populate: {
                path: 'featuredImageId',
                select: 'thumbnailUrl publicUrl altText',
              },
            },
          ],
        })
        .lean(),
      ReadingHistory.countDocuments({ userId: req.user._id }),
    ]);

    const items = rows
      .filter((h) => h.articleId && h.articleId.publishedRevisionId)
      .map((h) => ({
        _id: h._id,
        lastViewedAt: h.lastViewedAt,
        progressPercent: h.progressPercent || 0,
        article: {
          _id: h.articleId._id,
          slug: h.articleId.slug,
          publishedAt: h.articleId.publishedAt,
          category: h.articleId.categoryId,
          headline: h.articleId.publishedRevisionId.headline,
          summary: h.articleId.publishedRevisionId.summary,
          featuredImage: h.articleId.publishedRevisionId.featuredImageId,
        },
      }));

    return sendPaginated(res, items, { page, limit, total });
  })
);

router.put(
  '/reader/history/:articleId',
  authenticate,
  asyncHandler(async (req, res) => {
    const articleId = ensureValidObjectId(req.params.articleId, 'समाचार ID');
    const user = await User.findById(req.user._id).select('engagementPrefs').lean();
    if (user?.engagementPrefs?.trackReadingHistory === false) {
      return sendSuccess(res, { tracked: false });
    }

    const article = await Article.findOne({
      _id: articleId,
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
    }).select('_id');
    if (!article) {
      return sendSuccess(res, { tracked: false });
    }

    const rawProgress = Number(req.body?.progressPercent);
    const progressPercent = Number.isFinite(rawProgress)
      ? Math.max(0, Math.min(100, Math.round(rawProgress)))
      : 0;

    const existing = await ReadingHistory.findOne({
      userId: req.user._id,
      articleId,
    }).lean();

    const nextProgress = Math.max(existing?.progressPercent || 0, progressPercent);

    const record = await ReadingHistory.findOneAndUpdate(
      { userId: req.user._id, articleId },
      {
        $set: {
          lastViewedAt: new Date(),
          progressPercent: nextProgress,
        },
      },
      { upsert: true, new: true }
    );

    return sendSuccess(res, { tracked: true, record });
  })
);

router.delete(
  '/reader/history/:articleId',
  authenticate,
  asyncHandler(async (req, res) => {
    const articleId = ensureValidObjectId(req.params.articleId, 'समाचार ID');
    await ReadingHistory.deleteOne({ userId: req.user._id, articleId });
    return sendSuccess(res, { deleted: true }, 'इतिहास से हटाया गया।');
  })
);

router.delete(
  '/reader/history',
  authenticate,
  asyncHandler(async (req, res) => {
    await ReadingHistory.deleteMany({ userId: req.user._id });
    return sendSuccess(res, { cleared: true }, 'संपूर्ण पठन इतिहास साफ़ कर दिया गया।');
  })
);

export default router;
