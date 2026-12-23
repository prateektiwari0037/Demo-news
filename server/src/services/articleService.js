import {
  Article,
  ArticleReview,
  ArticleRevision,
  ArticleStatusHistory,
  Category,
  Location,
  MediaAsset,
  Notification,
  ReporterProfile,
  SponsoredContent,
  User,
} from '../models/index.js';
import {
  ACCOUNT_STATUS,
  ARTICLE_STATUS,
  REVIEW_DECISION,
  ROLES,
} from '../constants/index.js';
import { withTransaction } from '../config/db.js';
import {
  badRequest,
  forbidden,
  notFound,
} from '../utils/errors.js';
import {
  createSlug,
  escapeRegex,
  normalizeSearchText,
  sanitizeRichText,
} from '../utils/strings.js';
import { articleLanguageFilter, localizePublishedArticle } from './articleLanguage.js';
import { newsRankingStages } from './newsRanking.js';
import { recordAuditLog } from './auditService.js';

const buildUniqueSlug = async (baseText, excludeArticleId = null) => {
  const base = createSlug(baseText, 'news');
  let candidate = base;
  let counter = 1;
  while (true) {
    const query = { slug: candidate };
    if (excludeArticleId) query._id = { $ne: excludeArticleId };
    const exists = await Article.exists(query);
    if (!exists) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
};

const formatPublicArticle = (article) => {
  const rev = article.publishedRevisionId;
  if (!rev) return null;
  return {
    _id: article._id,
    slug: article.slug,
    status: article.status,
    isBreaking: article.isBreaking,
    breakingPriority: article.breakingPriority,
    isFeatured: article.isFeatured,
    priority: article.priority,
    isDemo: article.isDemo,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    publicCorrectionNotice: article.publicCorrectionNotice || '',
    correctionUpdatedAt: article.correctionUpdatedAt || null,
    language: rev.language || article.language || 'hi',
    headline: rev.headline,
    subheadline: article.subheadline || rev.subheadline || '',
    summary: rev.summary,
    content: rev.content,
    translations: rev.translations || { hi: {}, en: {} },
    reportingLocation: rev.reportingLocation || '',
    tags: rev.tags || [],
    sourceReferences: (rev.sourceReferences || []).map((s) => ({
      title: s.title,
      url: s.url,
    })),
    revisionNumber: rev.revisionNumber,
    category: article.categoryId,
    state: article.stateId,
    location: article.locationId,
    author: article.authorId,
    featuredImage: rev.featuredImageId || null,
    additionalMedia: rev.additionalMediaIds || [],
    youtubeVideoUrl: rev.youtubeVideoUrl || '',
  };
};

const PUBLIC_POPULATE = [
  { path: 'categoryId', select: 'name nameHindi slug' },
  { path: 'stateId', select: 'name nameHindi slug type' },
  { path: 'locationId', select: 'name nameHindi slug type parentId' },
  { path: 'authorId', select: 'fullName avatar role bio' },
  {
    path: 'publishedRevisionId',
    select:
      'revisionNumber headline subheadline summary content language translations reportingLocation tags sourceReferences featuredImageId additionalMediaIds youtubeVideoUrl createdAt',
    populate: [
      {
        path: 'featuredImageId',
        select: 'publicUrl thumbnailUrl altText caption credit width height',
      },
      {
        path: 'additionalMediaIds',
        select: 'publicUrl thumbnailUrl altText caption credit width height',
      },
    ],
  },
];

const ensureActiveReporter = async (user) => {
  if (user.role === ROLES.ADMIN) return;
  if (user.role !== ROLES.REPORTER) {
    throw forbidden('केवल स्वीकृत संवाददाता ही समाचार बना सकते हैं।');
  }
  const profile = await ReporterProfile.findOne({ userId: user._id });
  if (!profile || profile.status !== ACCOUNT_STATUS.ACTIVE) {
    throw forbidden('आपका संवाददाता खाता सक्रिय नहीं है।');
  }
};

const validateCategoryAndLocation = async ({ categoryId, stateId, locationId }) => {
  const category = await Category.findById(categoryId);
  if (!category || !category.isActive) {
    throw badRequest('अमान्य या निष्क्रिय श्रेणी।');
  }
  let validStateId = null;
  let validLocationId = null;
  if (stateId) {
    const state = await Location.findById(stateId);
    if (!state) throw badRequest('अमान्य राज्य।');
    validStateId = state._id;
  }
  if (locationId) {
    const loc = await Location.findById(locationId);
    if (!loc) throw badRequest('अमान्य जिला/स्थान।');
    validLocationId = loc._id;
    if (!validStateId && loc.parentId) validStateId = loc.parentId;
  }
  return { category, validStateId, validLocationId };
};

export const articleService = {
  // ---------------- PUBLIC READERS ----------------
  async listPublished({
    page = 1,
    limit = 12,
    categorySlug,
    categoryIds,
    preferences,
    language,
    locationId,
    stateId,
    q,
    fromDate,
    toDate,
  }) {
    const filter = {
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
      publishedRevisionId: { $ne: null },
      $or: [
        { publishedAt: null },
        { publishedAt: { $lte: new Date() } },
      ],
    };

    Object.assign(filter, await articleLanguageFilter(language));
    if (categoryIds) filter.categoryId = { $in: categoryIds };

    if (categorySlug) {
      const cat = await Category.findOne({ slug: categorySlug.toLowerCase() });
      if (!cat) return { items: [], total: 0 };
      filter.categoryId = cat._id;
    }

    if (locationId) filter.locationId = locationId;
    if (stateId) filter.stateId = stateId;

    if (fromDate || toDate) {
      filter.publishedAt = {};
      if (fromDate) filter.publishedAt.$gte = new Date(fromDate);
      if (toDate) filter.publishedAt.$lte = new Date(toDate);
    }

    if (q && String(q).trim()) {
      const normalized = normalizeSearchText(q);
      if (normalized) {
        const pattern = escapeRegex(normalized);
        filter.searchText = { $regex: pattern, $options: 'i' };
      }
    }

    const skip = (page - 1) * limit;
    // Rank the complete published collection before pagination. Preferences never
    // become category/location filters, so later pages still include every story.
    if (preferences) {
      const [rankedIds, total] = await Promise.all([
        Article.aggregate([
          { $match: filter },
          ...newsRankingStages(preferences),
          { $skip: skip }, { $limit: limit }, { $project: { _id: 1 } },
        ]),
        Article.countDocuments(filter),
      ]);
      const docs = rankedIds.length
        ? await Article.find({ $and: [filter, { _id: { $in: rankedIds.map((item) => item._id) } }] }).populate(PUBLIC_POPULATE)
        : [];
      const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
      return {
        items: rankedIds.map((item) => byId.get(String(item._id))).filter(Boolean)
          .map((doc) => localizePublishedArticle(formatPublicArticle(doc), language)).filter(Boolean),
        total,
      };
    }
    const [docs, total] = await Promise.all([
      Article.find(filter)
        .sort({ publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate(PUBLIC_POPULATE),
      Article.countDocuments(filter),
    ]);

    return {
      items: docs.map((doc) => localizePublishedArticle(formatPublicArticle(doc), language)).filter(Boolean),
      total,
    };
  },

  async getBreakingNews(limit = 5, language) {
    const docs = await Article.find({
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
      isBreaking: true,
      publishedRevisionId: { $ne: null },
      publishedAt: { $lte: new Date() },
      ...(await articleLanguageFilter(language)),
    })
      .sort({ breakingPriority: -1, publishedAt: -1 })
      .limit(limit)
      .populate(PUBLIC_POPULATE);

    return docs.map((doc) => localizePublishedArticle(formatPublicArticle(doc), language)).filter(Boolean);
  },

  async getFeaturedNews(limit = 5, language) {
    const docs = await Article.find({
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
      isFeatured: true,
      publishedRevisionId: { $ne: null },
      publishedAt: { $lte: new Date() },
      ...(await articleLanguageFilter(language)),
    })
      .sort({ priority: -1, publishedAt: -1 })
      .limit(limit)
      .populate(PUBLIC_POPULATE);

    return docs.map((doc) => localizePublishedArticle(formatPublicArticle(doc), language)).filter(Boolean);
  },

  async getPublishedBySlug(slug, language) {
    const doc = await Article.findOne({
      slug: String(slug).toLowerCase(),
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
      publishedRevisionId: { $ne: null },
      publishedAt: { $lte: new Date() },
    }).populate(PUBLIC_POPULATE);

    if (!doc) throw notFound('समाचार नहीं मिला।');

    const article = localizePublishedArticle(formatPublicArticle(doc), language);
    const sponsoredDoc = await SponsoredContent.findOne({
      articleId: doc._id,
      status: 'ACTIVE',
    })
      .populate('advertiserId', 'businessName')
      .lean();
    if (sponsoredDoc) {
      article.sponsored = {
        isSponsored: true,
        label: sponsoredDoc.disclosureLabel || 'प्रायोजित सामग्री / Sponsored Content',
        advertiserName: sponsoredDoc.advertiserId?.businessName || '',
      };
    }

    const relatedLanguage = await articleLanguageFilter(language);
    const relatedDocs = await Article.find({
      _id: { $ne: doc._id },
      categoryId: doc.categoryId._id || doc.categoryId,
      deletedAt: null,
      publishedAt: { $lte: new Date() },
      status: ARTICLE_STATUS.PUBLISHED,
      publishedRevisionId: { $ne: null },
      ...relatedLanguage,
    })
      .sort({ publishedAt: -1 })
      .limit(4)
      .populate(PUBLIC_POPULATE);

    return {
      article,
      related: relatedDocs.map((item) => localizePublishedArticle(formatPublicArticle(item), language)).filter(Boolean),
    };
  },

  async getReporterPublicProfile(reporterUserId, { page = 1, limit = 12, language } = {}) {
    const user = await User.findById(reporterUserId).select('fullName avatar bio role');
    if (!user) throw notFound('संवाददाता नहीं मिला।');

    const profile = await ReporterProfile.findOne({ userId: user._id })
      .populate('stateId', 'name nameHindi slug')
      .populate('districtId', 'name nameHindi slug');

    const skip = (page - 1) * limit;
    const filter = {
      authorId: user._id,
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
      publishedAt: { $lte: new Date() },
      publishedRevisionId: { $ne: null },
      ...(await articleLanguageFilter(language)),
    };

    const [docs, total] = await Promise.all([
      Article.find(filter)
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(PUBLIC_POPULATE),
      Article.countDocuments(filter),
    ]);

    return {
      reporter: {
        _id: user._id,
        fullName: profile?.displayName || user.fullName,
        designation: profile?.designation || (user.role === ROLES.ADMIN ? 'संपादक' : 'संवाददाता'),
        bio: profile?.bio || user.bio || '',
        avatar: user.avatar || '',
        state: profile?.stateId || null,
        district: profile?.districtId || null,
        reportingArea: profile?.reportingArea || '',
      },
      articles: docs.map((doc) => localizePublishedArticle(formatPublicArticle(doc), language)).filter(Boolean),
      total,
    };
  },

  // ---------------- REPORTER WORKFLOW ----------------
  async getReporterDashboard(userId) {
    const counts = await Article.aggregate([
      { $match: { authorId: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const statusCounts = Object.values(ARTICLE_STATUS).reduce((acc, s) => {
      acc[s] = 0;
      return acc;
    }, {});
    let total = 0;
    for (const row of counts) {
      statusCounts[row._id] = row.count;
      total += row.count;
    }

    const recentArticles = await Article.find({ authorId: userId })
      .sort({ updatedAt: -1 })
      .limit(8)
      .populate('categoryId', 'name nameHindi slug')
      .populate('currentRevisionId', 'headline summary revisionNumber');

    return { total, statusCounts, recentArticles };
  },

  async createDraft(user, payload, meta = {}) {
    await ensureActiveReporter(user);

    const { validStateId, validLocationId } = await validateCategoryAndLocation({
      categoryId: payload.categoryId,
      stateId: payload.stateId,
      locationId: payload.locationId,
    });

    if (payload.featuredImageId) {
      const asset = await MediaAsset.findById(payload.featuredImageId);
      if (!asset) throw badRequest('फीचर्ड इमेज नहीं मिली।');
    }

    const sanitizedContent = sanitizeRichText(payload.content);
    const slug = await buildUniqueSlug(payload.slug || payload.headline);

    return withTransaction(async (session) => {
      const searchText = normalizeSearchText(
        [
          payload.headline,
          payload.summary || '',
          payload.reportingLocation || '',
          ...(payload.tags || []),
        ].join(' ')
      );

      const [article] = await Article.create(
        [
          {
            slug,
            authorId: user._id,
            categoryId: payload.categoryId,
            stateId: validStateId,
            locationId: validLocationId,
            language: payload.language || 'hi',
            status: ARTICLE_STATUS.DRAFT,
            searchText,
          },
        ],
        session ? { session } : undefined
      );

      const cleanTranslations = {
        hi: {
          headline: payload.translations?.hi?.headline?.trim() || '',
          subheadline: payload.translations?.hi?.subheadline?.trim() || '',
          content: payload.translations?.hi?.content
            ? sanitizeRichText(payload.translations.hi.content)
            : '',
        },
        en: {
          headline: payload.translations?.en?.headline?.trim() || '',
          subheadline: payload.translations?.en?.subheadline?.trim() || '',
          content: payload.translations?.en?.content
            ? sanitizeRichText(payload.translations.en.content)
            : '',
        },
      };

      const [revision] = await ArticleRevision.create(
        [
          {
            articleId: article._id,
            revisionNumber: 1,
            headline: payload.headline.trim(),
            summary: (payload.summary || '').trim(),
            content: sanitizedContent,
            language: payload.language || 'hi',
            translations: cleanTranslations,
            categoryId: payload.categoryId,
            stateId: validStateId,
            locationId: validLocationId,
            reportingLocation: (payload.reportingLocation || '').trim(),
            featuredImageId: payload.featuredImageId || null,
            additionalMediaIds: payload.additionalMediaIds || [],
            youtubeVideoUrl: payload.youtubeVideoUrl || '',
            sourceReferences: payload.sourceReferences || [],
            confidentialNotes: payload.confidentialNotes || '',
            tags: (payload.tags || []).map((t) => String(t).trim()).filter(Boolean),
            priorityRequest: payload.priorityRequest || 'NORMAL',
            editedBy: user._id,
          },
        ],
        session ? { session } : undefined
      );

      article.currentRevisionId = revision._id;
      await article.save(session ? { session } : undefined);

      await ArticleStatusHistory.create(
        [
          {
            articleId: article._id,
            revisionId: revision._id,
            fromStatus: null,
            toStatus: ARTICLE_STATUS.DRAFT,
            changedBy: user._id,
            note: 'ड्राफ्ट बनाया गया',
          },
        ],
        session ? { session } : undefined
      );

      await recordAuditLog(
        {
          actorId: user._id,
          action: 'ARTICLE_DRAFT_CREATED',
          entityType: 'Article',
          entityId: article._id,
          newState: { status: article.status, slug: article.slug },
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        },
        session
      );

      return { article, revision };
    });
  },

  async listReporterArticles(userId, { status, page = 1, limit = 20 }) {
    const filter = { authorId: userId };
    if (status) filter.status = status;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('categoryId', 'name nameHindi slug')
        .populate('locationId', 'name nameHindi')
        .populate({
          path: 'currentRevisionId',
          select: 'headline summary revisionNumber featuredImageId updatedAt',
          populate: { path: 'featuredImageId', select: 'thumbnailUrl publicUrl' },
        }),
      Article.countDocuments(filter),
    ]);
    return { items, total };
  },

  async getReporterArticle(user, articleId) {
    const article = await Article.findById(articleId)
      .populate('categoryId', 'name nameHindi slug')
      .populate('stateId', 'name nameHindi slug')
      .populate('locationId', 'name nameHindi slug')
      .populate({
        path: 'currentRevisionId',
        select: '+confidentialNotes',
        populate: {
          path: 'featuredImageId',
          select: 'publicUrl thumbnailUrl altText caption credit',
        },
      });

    if (!article) throw notFound('समाचार नहीं मिला।');
    if (
      String(article.authorId) !== String(user._id) &&
      user.role !== ROLES.ADMIN
    ) {
      throw forbidden('आपको इस समाचार को देखने की अनुमति नहीं है।');
    }

    const reviews = await ArticleReview.find({ articleId: article._id })
      .sort({ createdAt: -1 })
      .select('decision reporterFeedback revisionId createdAt reviewerId')
      .populate('reviewerId', 'fullName role');

    const history = await ArticleStatusHistory.find({ articleId: article._id })
      .sort({ createdAt: -1 })
      .populate('changedBy', 'fullName role');

    return { article, reviews, history };
  },

  async updateDraft(user, articleId, payload, meta = {}) {
    await ensureActiveReporter(user);

    const article = await Article.findById(articleId);
    if (!article) throw notFound('समाचार नहीं मिला।');

    if (
      String(article.authorId) !== String(user._id) &&
      user.role !== ROLES.ADMIN
    ) {
      throw forbidden('आप किसी अन्य संवाददाता का समाचार संपादित नहीं कर सकते।');
    }

    const editableStatuses = [
      ARTICLE_STATUS.DRAFT,
      ARTICLE_STATUS.CHANGES_REQUESTED,
      ARTICLE_STATUS.PUBLISHED, // creates a new draft revision for correction without touching publishedRevisionId
    ];
    if (!editableStatuses.includes(article.status)) {
      throw badRequest(
        `स्थिति "${article.status}" में समाचार संपादित नहीं किया जा सकता।`
      );
    }

    const { validStateId, validLocationId } = await validateCategoryAndLocation({
      categoryId: payload.categoryId || article.categoryId,
      stateId: payload.stateId !== undefined ? payload.stateId : article.stateId,
      locationId:
        payload.locationId !== undefined ? payload.locationId : article.locationId,
    });

    const currentRev = await ArticleRevision.findById(
      article.currentRevisionId
    ).select('+confidentialNotes');
    if (!currentRev) throw notFound('वर्तमान ड्राफ्ट संशोधन नहीं मिला।');

    const sanitizedContent =
      payload.content !== undefined
        ? sanitizeRichText(payload.content)
        : currentRev.content;

    const updatedFields = {
      headline:
        payload.headline !== undefined
          ? payload.headline.trim()
          : currentRev.headline,
      summary:
        payload.summary !== undefined
          ? payload.summary.trim()
          : currentRev.summary,
      content: sanitizedContent,
      categoryId: payload.categoryId || currentRev.categoryId,
      stateId: validStateId,
      locationId: validLocationId,
      reportingLocation:
        payload.reportingLocation !== undefined
          ? payload.reportingLocation.trim()
          : currentRev.reportingLocation,
      featuredImageId:
        payload.featuredImageId !== undefined
          ? payload.featuredImageId || null
          : currentRev.featuredImageId,
      additionalMediaIds:
        payload.additionalMediaIds !== undefined
          ? payload.additionalMediaIds
          : currentRev.additionalMediaIds,
      youtubeVideoUrl:
        payload.youtubeVideoUrl !== undefined
          ? payload.youtubeVideoUrl.trim()
          : currentRev.youtubeVideoUrl || '',
      sourceReferences:
        payload.sourceReferences !== undefined
          ? payload.sourceReferences
          : currentRev.sourceReferences,
      confidentialNotes:
        payload.confidentialNotes !== undefined
          ? payload.confidentialNotes
          : currentRev.confidentialNotes || '',
      tags:
        payload.tags !== undefined
          ? payload.tags.map((t) => String(t).trim()).filter(Boolean)
          : currentRev.tags,
      priorityRequest: payload.priorityRequest || currentRev.priorityRequest,
      correctionReason:
        payload.correctionReason !== undefined
          ? payload.correctionReason
          : currentRev.correctionReason,
      language: payload.language || currentRev.language || 'hi',
      translations:
        payload.translations !== undefined
          ? {
              hi: {
                headline: payload.translations?.hi?.headline?.trim() || '',
                subheadline: payload.translations?.hi?.subheadline?.trim() || '',
                content: payload.translations?.hi?.content
                  ? sanitizeRichText(payload.translations.hi.content)
                  : '',
              },
              en: {
                headline: payload.translations?.en?.headline?.trim() || '',
                subheadline: payload.translations?.en?.subheadline?.trim() || '',
                content: payload.translations?.en?.content
                  ? sanitizeRichText(payload.translations.en.content)
                  : '',
              },
            }
          : currentRev.translations,
    };

    let revision;
    // Immutable revisions (submitted/verified/published) must NEVER be mutated
    if (
      currentRev.isImmutable ||
      article.status === ARTICLE_STATUS.CHANGES_REQUESTED ||
      article.status === ARTICLE_STATUS.PUBLISHED
    ) {
      const nextRevNumber = currentRev.revisionNumber + 1;
      revision = await ArticleRevision.create({
        articleId: article._id,
        revisionNumber: nextRevNumber,
        ...updatedFields,
        isImmutable: false,
        editedBy: user._id,
      });
      article.currentRevisionId = revision._id;
      if (article.status === ARTICLE_STATUS.CHANGES_REQUESTED) {
        article.verifiedRevisionId = null;
      }
    } else {
      Object.assign(currentRev, updatedFields, { editedBy: user._id });
      await currentRev.save();
      revision = currentRev;
    }

    article.categoryId = updatedFields.categoryId;
    article.stateId = validStateId;
    article.locationId = validLocationId;

    // Only update public search text when not altering published snapshot
    if (article.status !== ARTICLE_STATUS.PUBLISHED) {
      article.searchText = normalizeSearchText(
        [
          updatedFields.headline,
          updatedFields.summary,
          updatedFields.reportingLocation,
          ...updatedFields.tags,
        ].join(' ')
      );
    }

    await article.save();

    await recordAuditLog({
      actorId: user._id,
      action: 'ARTICLE_UPDATED',
      entityType: 'Article',
      entityId: article._id,
      newState: {
        revisionId: revision._id,
        revisionNumber: revision.revisionNumber,
      },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return { article, revision };
  },

  async deleteDraft(user, articleId, meta = {}) {
    const article = await Article.findById(articleId);
    if (!article) throw notFound('समाचार नहीं मिला।');

    if (
      String(article.authorId) !== String(user._id) &&
      user.role !== ROLES.ADMIN
    ) {
      throw forbidden('आपको यह ड्राफ्ट हटाने की अनुमति नहीं है।');
    }

    if (article.everSubmitted || article.status !== ARTICLE_STATUS.DRAFT) {
      throw badRequest('केवल कभी जमा नहीं किए गए ड्राफ्ट ही हटाए जा सकते हैं।');
    }

    await ArticleRevision.deleteMany({ articleId: article._id });
    await ArticleStatusHistory.deleteMany({ articleId: article._id });
    await Article.deleteOne({ _id: article._id });

    await recordAuditLog({
      actorId: user._id,
      action: 'ARTICLE_DRAFT_DELETED',
      entityType: 'Article',
      entityId: article._id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return { deleted: true };
  },

  async submitArticle(user, articleId, meta = {}) {
    await ensureActiveReporter(user);

    return withTransaction(async (session) => {
      const articleQ = Article.findById(articleId);
      const article = session ? await articleQ.session(session) : await articleQ;
      if (!article) throw notFound('समाचार नहीं मिला।');

      if (
        String(article.authorId) !== String(user._id) &&
        user.role !== ROLES.ADMIN
      ) {
        throw forbidden('आप किसी अन्य संवाददाता का समाचार जमा नहीं कर सकते।');
      }

      if (
        ![
          ARTICLE_STATUS.DRAFT,
          ARTICLE_STATUS.CHANGES_REQUESTED,
          ARTICLE_STATUS.PUBLISHED,
        ].includes(article.status)
      ) {
        throw badRequest(
          `स्थिति "${article.status}" में समाचार जमा नहीं किया जा सकता।`
        );
      }

      const revQ = ArticleRevision.findById(article.currentRevisionId);
      const revision = session ? await revQ.session(session) : await revQ;
      if (!revision) throw notFound('समाचार संशोधन नहीं मिला।');

      if (!revision.headline || revision.headline.trim().length < 5) {
        throw badRequest('शीर्षक कम से कम 5 अक्षरों का होना चाहिए।');
      }
      if (!revision.content || revision.content.replace(/<[^>]*>/g, '').trim().length < 20) {
        throw badRequest('समाचार की मुख्य सामग्री पर्याप्त नहीं है।');
      }

      // Freeze submitted revision so editorial review sees an immutable snapshot
      revision.isImmutable = true;
      await revision.save(session ? { session } : undefined);

      const prevStatus = article.status;
      article.status = ARTICLE_STATUS.SUBMITTED;
      article.everSubmitted = true;
      article.submittedAt = new Date();
      // Editing/resubmitting invalidates previous verification of this revision
      article.verifiedRevisionId = null;
      await article.save(session ? { session } : undefined);

      await ArticleStatusHistory.create(
        [
          {
            articleId: article._id,
            revisionId: revision._id,
            fromStatus: prevStatus,
            toStatus: ARTICLE_STATUS.SUBMITTED,
            changedBy: user._id,
            note: `संशोधन #${revision.revisionNumber} संपादकीय सत्यापन के लिए जमा किया गया`,
          },
        ],
        session ? { session } : undefined
      );

      await recordAuditLog(
        {
          actorId: user._id,
          action: 'ARTICLE_SUBMITTED',
          entityType: 'Article',
          entityId: article._id,
          previousState: { status: prevStatus },
          newState: {
            status: ARTICLE_STATUS.SUBMITTED,
            revisionId: revision._id,
          },
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        },
        session
      );

      return article;
    });
  },

  // ---------------- EDITORIAL REVIEW (CO_ADMIN / ADMIN) ----------------
  async listEditorialSubmissions({
    status,
    categoryId,
    locationId,
    authorId,
    page = 1,
    limit = 20,
  }) {
    const filter = {};
    if (status) {
      filter.status = status;
    } else {
      filter.status = {
        $in: [
          ARTICLE_STATUS.SUBMITTED,
          ARTICLE_STATUS.UNDER_REVIEW,
          ARTICLE_STATUS.CHANGES_REQUESTED,
          ARTICLE_STATUS.VERIFIED,
          ARTICLE_STATUS.REJECTED,
        ],
      };
    }
    if (categoryId) filter.categoryId = categoryId;
    if (locationId) filter.locationId = locationId;
    if (authorId) filter.authorId = authorId;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort({ submittedAt: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('authorId', 'fullName email role')
        .populate('categoryId', 'name nameHindi slug')
        .populate('locationId', 'name nameHindi')
        .populate({
          path: 'currentRevisionId',
          select: 'headline summary revisionNumber priorityRequest featuredImageId createdAt',
          populate: { path: 'featuredImageId', select: 'thumbnailUrl publicUrl' },
        }),
      Article.countDocuments(filter),
    ]);

    return { items, total };
  },

  async getEditorialDashboard() {
    const counts = await Article.aggregate([
      {
        $match: {
          status: {
            $in: [
              ARTICLE_STATUS.SUBMITTED,
              ARTICLE_STATUS.UNDER_REVIEW,
              ARTICLE_STATUS.CHANGES_REQUESTED,
              ARTICLE_STATUS.VERIFIED,
              ARTICLE_STATUS.REJECTED,
            ],
          },
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const statusCounts = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      CHANGES_REQUESTED: 0,
      VERIFIED: 0,
      REJECTED: 0,
    };
    for (const row of counts) {
      statusCounts[row._id] = row.count;
    }

    return { statusCounts };
  },

  async getEditorialArticleDetail(articleId) {
    const article = await Article.findById(articleId)
      .populate('authorId', 'fullName email role avatar')
      .populate('categoryId', 'name nameHindi slug')
      .populate('stateId', 'name nameHindi slug')
      .populate('locationId', 'name nameHindi slug')
      .populate({
        path: 'currentRevisionId',
        select: '+confidentialNotes',
        populate: {
          path: 'featuredImageId',
          select: 'publicUrl thumbnailUrl altText caption credit width height',
        },
      });

    if (!article) throw notFound('समाचार नहीं मिला।');

    const reviews = await ArticleReview.find({ articleId: article._id })
      .sort({ createdAt: -1 })
      .populate('reviewerId', 'fullName role');

    const history = await ArticleStatusHistory.find({ articleId: article._id })
      .sort({ createdAt: -1 })
      .populate('changedBy', 'fullName role');

    return { article, reviews, history };
  },

  async startReview(reviewer, articleId, meta = {}) {
    const article = await Article.findById(articleId);
    if (!article) throw notFound('समाचार नहीं मिला।');
    if (String(article.authorId) === String(reviewer._id)) {
      throw forbidden('लेखक अपने ही समाचार की संपादकीय समीक्षा नहीं कर सकता।');
    }
    if (
      ![ARTICLE_STATUS.SUBMITTED, ARTICLE_STATUS.UNDER_REVIEW].includes(
        article.status
      )
    ) {
      throw badRequest(`स्थिति "${article.status}" में समीक्षा शुरू नहीं की जा सकती।`);
    }

    const prevStatus = article.status;
    article.status = ARTICLE_STATUS.UNDER_REVIEW;
    await article.save();

    await ArticleStatusHistory.create({
      articleId: article._id,
      revisionId: article.currentRevisionId,
      fromStatus: prevStatus,
      toStatus: ARTICLE_STATUS.UNDER_REVIEW,
      changedBy: reviewer._id,
      note: 'संपादकीय समीक्षा प्रारंभ की गई',
    });

    await recordAuditLog({
      actorId: reviewer._id,
      action: 'ARTICLE_REVIEW_STARTED',
      entityType: 'Article',
      entityId: article._id,
      previousState: { status: prevStatus },
      newState: { status: ARTICLE_STATUS.UNDER_REVIEW },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return article;
  },

  async submitReviewDecision(reviewer, articleId, decision, payload = {}, meta = {}) {
    return withTransaction(async (session) => {
      const articleQ = Article.findById(articleId);
      const article = session ? await articleQ.session(session) : await articleQ;
      if (!article) throw notFound('समाचार नहीं मिला।');

      // Critical rule: Author can NEVER verify their own submission (even Admins!)
      if (String(article.authorId) === String(reviewer._id)) {
        throw forbidden('आप अपने स्वयं के लिखे समाचार का सत्यापन या निर्णय नहीं कर सकते।');
      }

      if (
        ![
          ARTICLE_STATUS.SUBMITTED,
          ARTICLE_STATUS.UNDER_REVIEW,
          ARTICLE_STATUS.VERIFIED,
        ].includes(article.status)
      ) {
        throw badRequest(
          `स्थिति "${article.status}" में संपादकीय निर्णय नहीं लिया जा सकता।`
        );
      }

      const prevStatus = article.status;
      const targetRevisionId = article.currentRevisionId;

      if (decision === REVIEW_DECISION.VERIFIED) {
        const checklist = payload.verificationChecklist || {};
        const requiredKeys = [
          'headlineAccuracy',
          'factualConsistency',
          'sourceCredibility',
          'reportingLocation',
          'categoryRelevance',
        ];
        const missing = requiredKeys.filter((k) => !checklist[k]);
        if (missing.length > 0) {
          throw badRequest(
            'सत्यापन के लिए मुख्य चेकलिस्ट बिंदु (शीर्षक, तथ्य, स्रोत, स्थान, श्रेणी) पूरे करना अनिवार्य है।'
          );
        }
        article.status = ARTICLE_STATUS.VERIFIED;
        article.verifiedRevisionId = targetRevisionId;
        article.verifiedAt = new Date();
        article.verifiedBy = reviewer._id;
      } else if (decision === REVIEW_DECISION.CHANGES_REQUESTED) {
        if (!payload.reporterFeedback || payload.reporterFeedback.trim().length < 5) {
          throw badRequest('संशोधन अनुरोध के लिए संवाददाता को स्पष्ट प्रतिक्रिया दें।');
        }
        article.status = ARTICLE_STATUS.CHANGES_REQUESTED;
        article.verifiedRevisionId = null;
      } else if (decision === REVIEW_DECISION.REJECTED) {
        if (!payload.reporterFeedback || payload.reporterFeedback.trim().length < 5) {
          throw badRequest('अस्वीकृति के लिए कारण देना अनिवार्य है।');
        }
        article.status = ARTICLE_STATUS.REJECTED;
        article.verifiedRevisionId = null;
      } else {
        throw badRequest('अमान्य समीक्षा निर्णय।');
      }

      await article.save(session ? { session } : undefined);

      const [review] = await ArticleReview.create(
        [
          {
            articleId: article._id,
            revisionId: targetRevisionId,
            reviewerId: reviewer._id,
            decision,
            verificationChecklist: payload.verificationChecklist || {},
            internalNotes: payload.internalNotes || '',
            reporterFeedback: payload.reporterFeedback || '',
          },
        ],
        session ? { session } : undefined
      );

      await ArticleStatusHistory.create(
        [
          {
            articleId: article._id,
            revisionId: targetRevisionId,
            fromStatus: prevStatus,
            toStatus: article.status,
            changedBy: reviewer._id,
            note: payload.reporterFeedback || `निर्णय: ${decision}`,
          },
        ],
        session ? { session } : undefined
      );

      const notifMessages = {
        VERIFIED: 'आपका समाचार संपादकीय टीम द्वारा सत्यापित हो गया है और प्रकाशन कतार में भेजा गया है।',
        CHANGES_REQUESTED: `आपके समाचार में संशोधन का अनुरोध किया गया है: ${payload.reporterFeedback}`,
        REJECTED: `आपका समाचार अस्वीकार कर दिया गया है: ${payload.reporterFeedback}`,
      };

      await Notification.create(
        [
          {
            userId: article.authorId,
            title:
              decision === REVIEW_DECISION.VERIFIED
                ? 'समाचार सत्यापित'
                : decision === REVIEW_DECISION.CHANGES_REQUESTED
                ? 'समाचार में संशोधन आवश्यक'
                : 'समाचार अस्वीकृत',
            message: notifMessages[decision],
            type: `ARTICLE_${decision}`,
            link: `/reporter/articles/${article._id}`,
          },
        ],
        session ? { session } : undefined
      );

      await recordAuditLog(
        {
          actorId: reviewer._id,
          action: `ARTICLE_${decision}`,
          entityType: 'Article',
          entityId: article._id,
          previousState: { status: prevStatus },
          newState: { status: article.status, revisionId: targetRevisionId },
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        },
        session
      );

      return { article, review };
    });
  },

  // ---------------- ADMIN PUBLICATION ----------------
  async publishArticle(adminUser, articleId, payload = {}, meta = {}) {
    return withTransaction(async (session) => {
      const articleQ = Article.findById(articleId);
      const article = session ? await articleQ.session(session) : await articleQ;
      if (!article) throw notFound('समाचार नहीं मिला।');

      if (article.status !== ARTICLE_STATUS.VERIFIED) {
        throw badRequest(
          'केवल स्वतंत्र रूप से सत्यापित (VERIFIED) समाचार ही प्रकाशित किए जा सकते हैं।'
        );
      }
      if (!article.verifiedRevisionId) {
        throw badRequest('सत्यापित संशोधन उपलब्ध नहीं है।');
      }

      const revQ = ArticleRevision.findById(article.verifiedRevisionId);
      const verifiedRev = session ? await revQ.session(session) : await revQ;
      if (!verifiedRev) throw notFound('सत्यापित संशोधन नहीं मिला।');

      const isPostPublicationUpdate = Boolean(article.publishedRevisionId);
      const prevStatus = article.status;

      article.publishedRevisionId = verifiedRev._id;
      article.categoryId = verifiedRev.categoryId;
      article.stateId = verifiedRev.stateId;
      article.locationId = verifiedRev.locationId;
      article.status = ARTICLE_STATUS.PUBLISHED;
      // Backend generates authoritative publication date
      if (!article.publishedAt) article.publishedAt = new Date();
      article.publishedBy = adminUser._id;

      if (payload.isBreaking !== undefined) article.isBreaking = Boolean(payload.isBreaking);
      if (payload.isFeatured !== undefined) article.isFeatured = Boolean(payload.isFeatured);
      if (payload.priority !== undefined) article.priority = Number(payload.priority) || 0;
      if (payload.breakingPriority !== undefined) {
        article.breakingPriority = Number(payload.breakingPriority) || 0;
      }

      if (payload.publicCorrectionNotice || (isPostPublicationUpdate && verifiedRev.correctionReason)) {
        article.publicCorrectionNotice =
          payload.publicCorrectionNotice || verifiedRev.correctionReason;
        article.correctionUpdatedAt = new Date();
      }

      article.searchText = normalizeSearchText(
        [
          verifiedRev.headline,
          verifiedRev.summary,
          verifiedRev.reportingLocation,
          ...(verifiedRev.tags || []),
        ].join(' ')
      );

      await article.save(session ? { session } : undefined);

      await ArticleStatusHistory.create(
        [
          {
            articleId: article._id,
            revisionId: verifiedRev._id,
            fromStatus: prevStatus,
            toStatus: ARTICLE_STATUS.PUBLISHED,
            changedBy: adminUser._id,
            note: isPostPublicationUpdate
              ? `संशोधित संस्करण प्रकाशित: ${article.publicCorrectionNotice || 'अपडेट'}`
              : 'समाचार प्रकाशित किया गया',
          },
        ],
        session ? { session } : undefined
      );

      await Notification.create(
        [
          {
            userId: article.authorId,
            articleId: article._id,
            title: 'समाचार प्रकाशित',
            message: `आपका समाचार "${verifiedRev.headline}" अब सार्वजनिक रूप से प्रकाशित हो गया है।`,
            type: 'ARTICLE_PUBLISHED',
            link: `/news/${article.slug}`,
          },
        ],
        session ? { session } : undefined
      );

      await recordAuditLog(
        {
          actorId: adminUser._id,
          action: 'ARTICLE_PUBLISHED',
          entityType: 'Article',
          entityId: article._id,
          previousState: { status: prevStatus },
          newState: {
            status: ARTICLE_STATUS.PUBLISHED,
            publishedRevisionId: verifiedRev._id,
            isBreaking: article.isBreaking,
            isFeatured: article.isFeatured,
          },
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        },
        session
      );

      return article;
    });
  },

  async unpublishArticle(adminUser, articleId, note = '', meta = {}) {
    const article = await Article.findById(articleId);
    if (!article) throw notFound('समाचार नहीं मिला।');
    if (article.status !== ARTICLE_STATUS.PUBLISHED) {
      throw badRequest('केवल प्रकाशित समाचार को ही अप्रकाशित किया जा सकता है।');
    }

    const prevStatus = article.status;
    article.status = ARTICLE_STATUS.UNPUBLISHED;
    article.isBreaking = false;
    article.isFeatured = false;
    await article.save();

    await ArticleStatusHistory.create({
      articleId: article._id,
      revisionId: article.publishedRevisionId,
      fromStatus: prevStatus,
      toStatus: ARTICLE_STATUS.UNPUBLISHED,
      changedBy: adminUser._id,
      note: note || 'एडमिन द्वारा अप्रकाशित किया गया',
    });

    await recordAuditLog({
      actorId: adminUser._id,
      action: 'ARTICLE_UNPUBLISHED',
      entityType: 'Article',
      entityId: article._id,
      previousState: { status: prevStatus },
      newState: { status: ARTICLE_STATUS.UNPUBLISHED, note },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return article;
  },

  async archiveArticle(adminUser, articleId, note = '', meta = {}) {
    const article = await Article.findById(articleId);
    if (!article) throw notFound('समाचार नहीं मिला।');

    const prevStatus = article.status;
    article.status = ARTICLE_STATUS.ARCHIVED;
    article.archivedAt = new Date();
    article.isBreaking = false;
    article.isFeatured = false;
    await article.save();

    await ArticleStatusHistory.create({
      articleId: article._id,
      revisionId: article.currentRevisionId,
      fromStatus: prevStatus,
      toStatus: ARTICLE_STATUS.ARCHIVED,
      changedBy: adminUser._id,
      note: note || 'एडमिन द्वारा संग्रहीत किया गया',
    });

    await recordAuditLog({
      actorId: adminUser._id,
      action: 'ARTICLE_ARCHIVED',
      entityType: 'Article',
      entityId: article._id,
      previousState: { status: prevStatus },
      newState: { status: ARTICLE_STATUS.ARCHIVED },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return article;
  },
};
