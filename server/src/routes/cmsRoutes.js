import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import {
  Article,
  ArticleRevision,
  ArticleSource,
  ArticleStatusHistory,
  Category,
  MediaAsset,
  MediaJob,
  Notification,
  Tag,
} from '../models/index.js';
import {
  ARTICLE_STATUS,
  CO_ADMIN_PERMISSIONS,
  CONFIDENTIALITY_LEVELS,
  MEDIA_VISIBILITY,
  ROLES,
  SOURCE_TYPES,
} from '../constants/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireCoAdminPermission } from '../middleware/permissions.js';
import { storageService } from '../services/storageService.js';
import { recordAuditLog } from '../services/auditService.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import {
  createSlug,
  escapeRegex,
  normalizeSearchText,
  parsePagination,
  sanitizeRichText,
} from '../utils/strings.js';

const router = Router();

// All CMS endpoints require authenticated staff (READER is strictly blocked)
const CMS_STAFF = [ROLES.REPORTER, ROLES.CO_ADMIN, ROLES.ADMIN];
const EDITORIAL_STAFF = [ROLES.CO_ADMIN, ROLES.ADMIN];

const extractPlainText = (html = '') =>
  String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const calcWordStats = (html = '') => {
  const plain = extractPlainText(html);
  if (!plain) return { plainText: '', wordCount: 0, readingTimeMinutes: 1 };
  const wordCount = plain.split(/\s+/).filter(Boolean).length;
  return {
    plainText: plain,
    wordCount,
    readingTimeMinutes: Math.max(1, Math.ceil(wordCount / 200)),
  };
};

const computeContentHash = (text = '') =>
  crypto.createHash('sha256').update(normalizeSearchText(text)).digest('hex');

const ensureArticleAccess = (user, article) => {
  if (EDITORIAL_STAFF.includes(user.role)) return true;
  const authorId = article.authorId?._id || article.authorId;
  if (String(authorId) === String(user._id)) return true;
  throw forbidden('आपको इस समाचार तक पहुँचने की अनुमति नहीं है।');
};

const ensureDraftOwnerOrAdmin = (user, article) => {
  if (user.role === ROLES.ADMIN) return true;
  if (String(article.authorId) === String(user._id)) return true;
  throw forbidden('आप केवल अपने समाचार संपादित या हटा सकते हैं।');
};

const makeUniqueSlug = async (text, excludeId = null) => {
  const base = createSlug(text, 'news');
  let slug = base;
  let n = 1;
  while (true) {
    const q = { slug };
    if (excludeId) q._id = { $ne: excludeId };
    const exists = await Article.exists(q);
    if (!exists) return slug;
    n += 1;
    slug = `${base}-${n}`;
  }
};

// Multer instances for CMS media library
const cmsImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Number(process.env.MAX_IMAGE_SIZE_MB || 10) * 1024 * 1024 },
});

const cmsVideoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Number(process.env.MAX_VIDEO_SIZE_MB || 100) * 1024 * 1024 },
});

const cmsDocUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Number(process.env.MAX_DOCUMENT_SIZE_MB || 20) * 1024 * 1024 },
});

// =========================================================================
// 1. NEWSROOM DASHBOARD
// =========================================================================
router.get(
  '/newsroom/dashboard',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const match =
      req.user.role === ROLES.REPORTER
        ? { authorId: req.user._id, deletedAt: null }
        : { deletedAt: null };

    const trashMatch =
      req.user.role === ROLES.REPORTER
        ? { authorId: req.user._id, deletedAt: { $ne: null } }
        : { deletedAt: { $ne: null } };

    const [grouped, trashCount, recentArticles, unreadNotifications] =
      await Promise.all([
        Article.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Article.countDocuments(trashMatch),
        Article.find(match)
          .sort({ updatedAt: -1 })
          .limit(8)
          .populate('categoryId', 'name nameHindi slug')
          .populate('currentRevisionId', 'headline revisionNumber'),
        Notification.countDocuments({ userId: req.user._id, isRead: false }),
      ]);

    const statusCounts = {};
    let total = 0;
    for (const s of Object.values(ARTICLE_STATUS)) statusCounts[s] = 0;
    for (const g of grouped) {
      statusCounts[g._id] = g.count;
      total += g.count;
    }

    return sendSuccess(res, {
      total,
      trashCount,
      unreadNotifications,
      statusCounts,
      recentArticles,
    });
  })
);

router.get(
  '/newsroom/recent-activity',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const filter =
      req.user.role === ROLES.REPORTER ? { changedBy: req.user._id } : {};
    const items = await ArticleStatusHistory.find(filter)
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('articleId', 'slug status')
      .populate('changedBy', 'fullName role');
    return sendSuccess(res, items);
  })
);

// =========================================================================
// 2. TAGS MANAGEMENT
// =========================================================================
router.get(
  '/tags',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS, CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.q) {
      filter.name = { $regex: escapeRegex(req.query.q), $options: 'i' };
    }
    if (req.query.active !== 'all') filter.isActive = true;
    const items = await Tag.find(filter).sort({ name: 1 }).limit(100);
    return sendSuccess(res, items);
  })
);

router.post(
  '/tags',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    if (name.length < 2) throw badRequest('टैग का नाम कम से कम 2 अक्षरों का हो।');
    const normalizedName = normalizeSearchText(name);
    const existing = await Tag.findOne({ normalizedName });
    if (existing) throw conflict('यह टैग पहले से मौजूद है।');
    const tag = await Tag.create({
      name,
      normalizedName,
      slug: createSlug(name, 'tag'),
      language: ['hi', 'en', 'both'].includes(req.body.language)
        ? req.body.language
        : 'hi',
      createdBy: req.user._id,
    });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'TAG_CREATED',
      entityType: 'Tag',
      entityId: tag._id,
      newState: { name: tag.name },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, tag, 'टैग बनाया गया।', 201);
  })
);

router.patch(
  '/tags/:id',
  authenticate,
  authorize(...EDITORIAL_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (req, res) => {
    const tag = await Tag.findById(req.params.id);
    if (!tag) throw notFound('टैग नहीं मिला।');
    if (req.body.name) {
      tag.name = String(req.body.name).trim();
      tag.normalizedName = normalizeSearchText(tag.name);
      tag.slug = createSlug(tag.name, 'tag');
    }
    if (req.body.isActive !== undefined) tag.isActive = Boolean(req.body.isActive);
    await tag.save();
    return sendSuccess(res, tag, 'टैग अपडेट किया गया।');
  })
);

router.post(
  '/tags/:id/merge',
  authenticate,
  authorize(...EDITORIAL_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (req, res) => {
    const targetTagId = req.body.targetTagId;
    if (!targetTagId || targetTagId === req.params.id) {
      throw badRequest('मान्य लक्ष्य टैग चुनें।');
    }
    const [src, target] = await Promise.all([
      Tag.findById(req.params.id),
      Tag.findById(targetTagId),
    ]);
    if (!src || !target) throw notFound('स्रोत या लक्ष्य टैग नहीं मिला।');

    await Article.updateMany(
      { tagIds: src._id },
      { $addToSet: { tagIds: target._id } }
    );
    await Article.updateMany({ tagIds: src._id }, { $pull: { tagIds: src._id } });
    await Tag.deleteOne({ _id: src._id });
    return sendSuccess(res, target, 'टैग सफलतापूर्वक मर्ज किए गए।');
  })
);

router.delete(
  '/tags/:id',
  authenticate,
  authorize(...EDITORIAL_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (req, res) => {
    const used = await Article.exists({ tagIds: req.params.id });
    if (used) {
      throw conflict('यह टैग समाचारों में उपयोग हो रहा है। कृपया पहले मर्ज या निष्क्रिय करें।');
    }
    await Tag.deleteOne({ _id: req.params.id });
    return sendSuccess(res, { deleted: true }, 'टैग हटाया गया।');
  })
);

// =========================================================================
// 3. CENTRALIZED MEDIA LIBRARY
// =========================================================================
router.post(
  '/media/upload/image',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES, CO_ADMIN_PERMISSIONS.MANAGE_ADS_FINANCE),
  cmsImageUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('इमेज फ़ाइल आवश्यक है।');
    const saved = await storageService.savePublicImage({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });
    const checksum = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const visibility = Object.values(MEDIA_VISIBILITY).includes(req.body.visibility)
      ? req.body.visibility
      : MEDIA_VISIBILITY.PUBLIC;

    const asset = await MediaAsset.create({
      uploadedBy: req.user._id,
      originalFilename: req.file.originalname.slice(0, 255),
      storedFilename: saved.storedFilename,
      thumbnailFilename: saved.thumbnailFilename,
      mimeType: saved.mimeType,
      mediaType: 'IMAGE',
      storageProvider: 'LOCAL',
      fileSize: saved.fileSize,
      width: saved.width,
      height: saved.height,
      storagePath: saved.storagePath,
      publicUrl: visibility === MEDIA_VISIBILITY.PUBLIC ? saved.publicUrl : '',
      thumbnailUrl: visibility === MEDIA_VISIBILITY.PUBLIC ? saved.thumbnailUrl : '',
      derivatives: {
        smallUrl: saved.thumbnailUrl,
        mediumUrl: saved.publicUrl,
        largeUrl: saved.publicUrl,
      },
      checksum,
      visibility,
      processingStatus: 'READY',
      altText: String(req.body.altText || '').slice(0, 250),
      caption: String(req.body.caption || '').slice(0, 400),
      credit: String(req.body.credit || '').slice(0, 150),
      copyrightInfo: String(req.body.copyrightInfo || '').slice(0, 300),
    });

    await recordAuditLog({
      actorId: req.user._id,
      action: 'MEDIA_UPLOADED',
      entityType: 'MediaAsset',
      entityId: asset._id,
      newState: { mediaType: 'IMAGE', visibility: asset.visibility },
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    return sendSuccess(res, asset, 'इमेज अपलोड एवं ऑप्टिमाइज़ हो गई।', 201);
  })
);

router.post(
  '/media/upload/video',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  cmsVideoUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('वीडियो फ़ाइल आवश्यक है।');
    const saved = await storageService.saveVideo({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });

    const asset = await MediaAsset.create({
      uploadedBy: req.user._id,
      originalFilename: req.file.originalname.slice(0, 255),
      storedFilename: saved.storedFilename,
      mimeType: saved.mimeType,
      mediaType: 'VIDEO',
      storageProvider: 'LOCAL',
      fileSize: saved.fileSize,
      storagePath: saved.storagePath,
      checksum: saved.checksum,
      visibility: Object.values(MEDIA_VISIBILITY).includes(req.body.visibility)
        ? req.body.visibility
        : MEDIA_VISIBILITY.EDITORIAL,
      processingStatus: 'READY',
      caption: String(req.body.caption || '').slice(0, 400),
      credit: String(req.body.credit || '').slice(0, 150),
      copyrightInfo: String(req.body.copyrightInfo || '').slice(0, 300),
    });

    await MediaJob.create({
      mediaId: asset._id,
      jobType: 'VIDEO_PROCESS',
      status: 'COMPLETED',
      attempts: 1,
      failureReason: 'FFmpeg not installed locally; stored original validated MP4/WebM.',
      completedAt: new Date(),
    });

    return sendSuccess(res, asset, 'वीडियो सुरक्षित रूप से अपलोड हो गया।', 201);
  })
);

router.post(
  '/media/upload/document',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  cmsDocUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('दस्तावेज़ फ़ाइल आवश्यक है।');
    const saved = await storageService.savePrivateDocument({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });
    const checksum = crypto.createHash('sha256').update(req.file.buffer).digest('hex');

    const asset = await MediaAsset.create({
      uploadedBy: req.user._id,
      originalFilename: req.file.originalname.slice(0, 255),
      storedFilename: saved.storedFilename,
      mimeType: req.file.mimetype,
      mediaType: 'DOCUMENT',
      storageProvider: 'LOCAL',
      fileSize: saved.fileSize,
      storagePath: saved.storagePath,
      checksum,
      visibility: MEDIA_VISIBILITY.EVIDENCE,
      processingStatus: 'READY',
      caption: String(req.body.caption || '').slice(0, 400),
      credit: String(req.body.credit || '').slice(0, 150),
    });

    return sendSuccess(res, asset, 'साक्ष्य दस्तावेज़ सुरक्षित रूप से अपलोड हो गया।', 201);
  })
);

router.get(
  '/media',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 24, 60);
    const filter = { deletedAt: null };
    if (req.user.role === ROLES.REPORTER) filter.uploadedBy = req.user._id;
    if (req.query.mediaType) filter.mediaType = req.query.mediaType;
    if (req.query.status) filter.processingStatus = req.query.status;
    if (req.query.q) {
      filter.$or = [
        { originalFilename: { $regex: escapeRegex(req.query.q), $options: 'i' } },
        { caption: { $regex: escapeRegex(req.query.q), $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      MediaAsset.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('-storagePath')
        .populate('uploadedBy', 'fullName role'),
      MediaAsset.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/media/:id/file',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const asset = await MediaAsset.findById(req.params.id);
    if (!asset || asset.deletedAt) throw notFound('मीडिया फ़ाइल नहीं मिली।');
    if (
      req.user.role === ROLES.REPORTER &&
      String(asset.uploadedBy) !== String(req.user._id) &&
      asset.visibility !== MEDIA_VISIBILITY.PUBLIC
    ) {
      throw forbidden('आपको इस मीडिया फ़ाइल तक पहुँचने की अनुमति नहीं है।');
    }
    const filePath =
      asset.mediaType === 'IMAGE' && asset.visibility === MEDIA_VISIBILITY.PUBLIC
        ? storageService.resolvePrivateDocumentPath(asset.storedFilename)
        : storageService.resolvePrivateDocumentPath(asset.storedFilename);

    if (asset.publicUrl && asset.visibility === MEDIA_VISIBILITY.PUBLIC) {
      return res.redirect(asset.publicUrl);
    }
    if (!fs.existsSync(filePath)) throw notFound('संग्रहीत फ़ाइल उपलब्ध नहीं है।');
    res.setHeader('Content-Type', asset.mimeType);
    return res.sendFile(filePath);
  })
);

router.patch(
  '/media/:id',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) throw notFound('मीडिया फ़ाइल नहीं मिली।');
    if (
      req.user.role === ROLES.REPORTER &&
      String(asset.uploadedBy) !== String(req.user._id)
    ) {
      throw forbidden('आप केवल अपनी अपलोड की गई मीडिया बदल सकते हैं।');
    }
    if (req.body.caption !== undefined) asset.caption = String(req.body.caption).slice(0, 400);
    if (req.body.altText !== undefined) asset.altText = String(req.body.altText).slice(0, 250);
    if (req.body.credit !== undefined) asset.credit = String(req.body.credit).slice(0, 150);
    if (req.body.copyrightInfo !== undefined) {
      asset.copyrightInfo = String(req.body.copyrightInfo).slice(0, 300);
    }
    await asset.save();
    return sendSuccess(res, asset, 'मीडिया विवरण अपडेट किया गया।');
  })
);

router.delete(
  '/media/:id',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) throw notFound('मीडिया फ़ाइल नहीं मिली।');
    if (
      req.user.role === ROLES.REPORTER &&
      String(asset.uploadedBy) !== String(req.user._id)
    ) {
      throw forbidden('आप केवल अपनी मीडिया फ़ाइल हटा सकते हैं।');
    }
    const referenced = await ArticleRevision.exists({
      $or: [{ featuredImageId: asset._id }, { additionalMediaIds: asset._id }],
    });
    if (referenced) {
      throw conflict('यह मीडिया फ़ाइल एक या अधिक समाचारों में उपयोग हो रही है।');
    }
    asset.deletedAt = new Date();
    await asset.save();
    await recordAuditLog({
      actorId: req.user._id,
      action: 'MEDIA_DELETED',
      entityType: 'MediaAsset',
      entityId: asset._id,
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, { deleted: true }, 'मीडिया हटाई गई।');
  })
);

// =========================================================================
// 4. CMS ARTICLE LIFECYCLE, AUTOSAVE, CONCURRENCY, PREVIEW, TRASH, SOURCES
// =========================================================================
router.post(
  '/articles/check-duplicate',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const headline = String(req.body.headline || '').trim();
    const excludeId = req.body.excludeId || null;
    if (headline.length < 6) return sendSuccess(res, { matches: [] });

    const norm = normalizeSearchText(headline);
    const words = norm.split(' ').filter((w) => w.length >= 3).slice(0, 4);
    const query = { deletedAt: null };
    if (excludeId) query._id = { $ne: excludeId };
    if (words.length) {
      query.searchText = { $regex: words.map(escapeRegex).join('|'), $options: 'i' };
    }

    const candidates = await Article.find(query)
      .sort({ updatedAt: -1 })
      .limit(5)
      .select('slug status categoryId updatedAt')
      .populate('categoryId', 'nameHindi name');

    return sendSuccess(res, {
      potentialDuplicates: candidates.length,
      warnings: candidates.map((c) => ({
        _id: c._id,
        slug: c.slug,
        status: c.status,
        category: c.categoryId?.nameHindi || '',
        updatedAt: c.updatedAt,
      })),
    });
  })
);

router.get(
  '/articles/trash',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const filter = { deletedAt: { $ne: null } };
    if (req.user.role === ROLES.REPORTER) filter.authorId = req.user._id;
    const items = await Article.find(filter)
      .sort({ deletedAt: -1 })
      .populate('categoryId', 'name nameHindi slug')
      .populate('currentRevisionId', 'headline revisionNumber');
    return sendSuccess(res, items);
  })
);

router.get(
  '/articles/my',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter = { authorId: req.user._id, deletedAt: null };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.language) filter.language = req.query.language;
    if (req.query.articleType) filter.articleType = req.query.articleType;
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;
    if (req.query.q) {
      filter.searchText = { $regex: escapeRegex(normalizeSearchText(req.query.q)), $options: 'i' };
    }
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('categoryId', 'name nameHindi slug')
        .populate('tagIds', 'name slug')
        .populate('currentRevisionId', 'headline summary revisionNumber featuredImageId'),
      Article.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/articles',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter = { deletedAt: null };
    if (req.user.role === ROLES.REPORTER) filter.authorId = req.user._id;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.language) filter.language = req.query.language;
    if (req.query.articleType) filter.articleType = req.query.articleType;
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;
    if (req.query.q) {
      filter.searchText = { $regex: escapeRegex(normalizeSearchText(req.query.q)), $options: 'i' };
    }
    const sortMap = {
      updated_desc: { updatedAt: -1 },
      updated_asc: { updatedAt: 1 },
      created_desc: { createdAt: -1 },
      submitted_desc: { submittedAt: -1 },
    };
    const sort = sortMap[req.query.sort] || { updatedAt: -1 };
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('authorId', 'fullName role')
        .populate('categoryId', 'name nameHindi slug')
        .populate('tagIds', 'name slug')
        .populate('currentRevisionId', 'headline summary revisionNumber'),
      Article.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

// Autosave endpoint with optimistic concurrency version check
router.patch(
  '/articles/:id/autosave',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article || article.deletedAt) throw notFound('समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, article);

    if (
      ![ARTICLE_STATUS.DRAFT, ARTICLE_STATUS.CHANGES_REQUESTED].includes(
        article.status
      )
    ) {
      return sendSuccess(res, { skipped: true, status: article.status });
    }

    if (req.body.version !== undefined && Number(req.body.version) !== article.version) {
      throw conflict(
        'इस समाचार का नया संस्करण पहले से सहेजा जा चुका है। कृपया पेज रीलोड करें।',
        'VERSION_CONFLICT'
      );
    }

    const rev = await ArticleRevision.findById(article.currentRevisionId);
    if (!rev || rev.isImmutable) {
      throw conflict('वर्तमान संशोधन लॉक है। मैनुअल सेव से नया संशोधन बनाएं।');
    }

    if (req.body.headline !== undefined) rev.headline = String(req.body.headline).slice(0, 220);
    if (req.body.subheadline !== undefined) rev.subheadline = String(req.body.subheadline).slice(0, 250);
    if (req.body.summary !== undefined) rev.summary = String(req.body.summary).slice(0, 600);
    if (req.body.content !== undefined) {
      const clean = sanitizeRichText(req.body.content);
      const stats = calcWordStats(clean);
      rev.content = clean;
      rev.plainText = stats.plainText;
      rev.wordCount = stats.wordCount;
      rev.readingTimeMinutes = stats.readingTimeMinutes;
      article.wordCount = stats.wordCount;
      article.readingTimeMinutes = stats.readingTimeMinutes;
      article.contentHash = computeContentHash(stats.plainText);
    }
    if (req.body.contentJson !== undefined) rev.contentJson = req.body.contentJson;
    await rev.save();

    article.version += 1;
    if (req.body.subheadline !== undefined) article.subheadline = rev.subheadline;
    if (req.body.seo) {
      article.seo = { ...article.seo?.toObject?.(), ...req.body.seo };
    }
    if (req.body.copyrightDeclared !== undefined) {
      article.copyrightDeclared = Boolean(req.body.copyrightDeclared);
      if (article.copyrightDeclared && !article.copyrightDeclaredAt) {
        article.copyrightDeclaredAt = new Date();
      }
    }
    await article.save();

    return sendSuccess(res, {
      savedAt: new Date().toISOString(),
      version: article.version,
      wordCount: article.wordCount,
      readingTimeMinutes: article.readingTimeMinutes,
    });
  })
);

// Private preview (never exposes confidential notes or public indexing)
router.get(
  '/articles/:id/preview',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id)
      .populate('authorId', 'fullName role avatar')
      .populate('categoryId', 'name nameHindi slug')
      .populate('stateId', 'name nameHindi')
      .populate('locationId', 'name nameHindi')
      .populate('tagIds', 'name slug')
      .populate({
        path: 'currentRevisionId',
        select: '-confidentialNotes',
        populate: {
          path: 'featuredImageId',
          select: 'publicUrl thumbnailUrl altText caption credit',
        },
      });
    if (!article || article.deletedAt) throw notFound('समाचार नहीं मिला।');
    ensureArticleAccess(req.user, article);

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return sendSuccess(res, {
      isPreview: true,
      article,
    });
  })
);

// Pre-submission validation checklist
router.post(
  '/articles/:id/validate',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id).populate('currentRevisionId');
    if (!article || article.deletedAt) throw notFound('समाचार नहीं मिला।');
    ensureArticleAccess(req.user, article);

    const rev = article.currentRevisionId;
    const sourcesCount = await ArticleSource.countDocuments({ articleId: article._id });
    const checks = {
      headline: Boolean(rev?.headline && rev.headline.trim().length >= 5),
      summary: Boolean(rev?.summary && rev.summary.trim().length >= 20),
      body: Boolean(extractPlainText(rev?.content).length >= 20),
      category: Boolean(article.categoryId),
      location: Boolean(article.stateId || article.locationId || rev?.reportingLocation),
      source: sourcesCount > 0 || Boolean(rev?.sourceReferences?.length),
      copyrightDeclared: Boolean(article.copyrightDeclared),
      coverImage: Boolean(rev?.featuredImageId),
    };
    const missing = Object.entries(checks)
      .filter(([k, ok]) => !ok && k !== 'coverImage')
      .map(([k]) => k);

    return sendSuccess(res, {
      readyToSubmit: missing.length === 0,
      checks,
      missing,
    });
  })
);

// Duplicate eligible draft
router.post(
  '/articles/:id/duplicate',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const src = await Article.findById(req.params.id).populate('currentRevisionId');
    if (!src || src.deletedAt) throw notFound('समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, src);

    const rev = src.currentRevisionId;
    const newSlug = await makeUniqueSlug(`${rev?.headline || src.slug}-copy`);
    const dup = await Article.create({
      slug: newSlug,
      authorId: req.user._id,
      categoryId: src.categoryId,
      stateId: src.stateId,
      locationId: src.locationId,
      subheadline: src.subheadline,
      language: src.language,
      articleType: src.articleType,
      status: ARTICLE_STATUS.DRAFT,
      version: 1,
    });
    const dupRev = await ArticleRevision.create({
      articleId: dup._id,
      revisionNumber: 1,
      headline: `${rev?.headline || 'Untitled'} (Copy)`,
      summary: rev?.summary || '',
      content: rev?.content || '<p></p>',
      categoryId: src.categoryId,
      stateId: src.stateId,
      locationId: src.locationId,
      reportingLocation: rev?.reportingLocation || '',
      featuredImageId: rev?.featuredImageId || null,
      youtubeVideoUrl: rev?.youtubeVideoUrl || '',
      tags: rev?.tags || [],
      editedBy: req.user._id,
      editorRole: req.user.role,
      changeReason: 'ड्राफ्ट की प्रतिलिपि बनाई गई',
    });
    dup.currentRevisionId = dupRev._id;
    await dup.save();
    return sendSuccess(res, { article: dup, revision: dupRev }, 'ड्राफ्ट की प्रतिलिपि बनाई गई।', 201);
  })
);

// Soft-delete eligible draft
router.delete(
  '/articles/:id',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article || article.deletedAt) throw notFound('समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, article);

    if (req.user.role !== ROLES.ADMIN && article.status !== ARTICLE_STATUS.DRAFT) {
      throw badRequest('केवल ड्राफ्ट समाचार ही ट्रैश में भेजे जा सकते हैं।');
    }
    article.deletedAt = new Date();
    article.deletedBy = req.user._id;
    await article.save();

    await recordAuditLog({
      actorId: req.user._id,
      action: 'ARTICLE_DELETED',
      entityType: 'Article',
      entityId: article._id,
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, { deleted: true }, 'ड्राफ्ट ट्रैश में भेज दिया गया।');
  })
);

// Restore soft-deleted draft
router.post(
  '/articles/:id/restore',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article || !article.deletedAt) throw notFound('ट्रैश में यह समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, article);
    article.deletedAt = null;
    article.deletedBy = null;
    await article.save();

    await recordAuditLog({
      actorId: req.user._id,
      action: 'ARTICLE_RESTORED',
      entityType: 'Article',
      entityId: article._id,
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, article, 'ड्राफ्ट सफलतापूर्वक पुनर्स्थापित किया गया।');
  })
);

// Sources CRUD
router.get(
  '/articles/:id/sources',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    ensureArticleAccess(req.user, article);
    const items = await ArticleSource.find({ articleId: article._id })
      .sort({ createdAt: -1 })
      .select(EDITORIAL_STAFF.includes(req.user.role) ? '+verificationNotes' : '')
      .populate('evidenceMediaIds', 'originalFilename mimeType mediaType fileSize');
    return sendSuccess(res, items);
  })
);

router.post(
  '/articles/:id/sources',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, article);
    if (!req.body.sourceName || String(req.body.sourceName).trim().length < 2) {
      throw badRequest('स्रोत का नाम आवश्यक है।');
    }
    const source = await ArticleSource.create({
      articleId: article._id,
      sourceType: SOURCE_TYPES.includes(req.body.sourceType)
        ? req.body.sourceType
        : 'ON_GROUND_REPORTING',
      sourceName: String(req.body.sourceName).trim().slice(0, 200),
      sourceUrl: String(req.body.sourceUrl || '').trim().slice(0, 500),
      description: String(req.body.description || '').slice(0, 1000),
      verificationNotes: String(req.body.verificationNotes || '').slice(0, 1000),
      confidentialityLevel: CONFIDENTIALITY_LEVELS.includes(req.body.confidentialityLevel)
        ? req.body.confidentialityLevel
        : 'INTERNAL',
      licensingInformation: String(req.body.licensingInformation || '').slice(0, 400),
      evidenceMediaIds: Array.isArray(req.body.evidenceMediaIds) ? req.body.evidenceMediaIds : [],
      createdBy: req.user._id,
    });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'SOURCE_ADDED',
      entityType: 'ArticleSource',
      entityId: source._id,
      newState: { articleId: article._id, sourceType: source.sourceType },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, source, 'स्रोत जोड़ा गया।', 201);
  })
);

router.delete(
  '/articles/:id/sources/:sourceId',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, article);
    await ArticleSource.deleteOne({ _id: req.params.sourceId, articleId: article._id });
    return sendSuccess(res, { deleted: true }, 'स्रोत हटाया गया।');
  })
);

// Revisions history & restore (always creates a NEW revision)
router.get(
  '/articles/:id/revisions',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    ensureArticleAccess(req.user, article);
    const items = await ArticleRevision.find({ articleId: article._id })
      .sort({ revisionNumber: -1 })
      .select('revisionNumber headline summary wordCount readingTimeMinutes isImmutable changeReason editedBy editorRole createdAt')
      .populate('editedBy', 'fullName role');
    return sendSuccess(res, items);
  })
);

router.post(
  '/articles/:id/revisions/:revisionId/restore',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    ensureDraftOwnerOrAdmin(req.user, article);
    if (![ARTICLE_STATUS.DRAFT, ARTICLE_STATUS.CHANGES_REQUESTED].includes(article.status)) {
      throw badRequest('इस स्थिति में संस्करण पुनर्स्थापित नहीं किया जा सकता।');
    }
    const targetRev = await ArticleRevision.findOne({
      _id: req.params.revisionId,
      articleId: article._id,
    });
    if (!targetRev) throw notFound('संशोधन नहीं मिला।');
    const latest = await ArticleRevision.findOne({ articleId: article._id }).sort({
      revisionNumber: -1,
    });

    const newRev = await ArticleRevision.create({
      articleId: article._id,
      revisionNumber: (latest?.revisionNumber || 0) + 1,
      headline: targetRev.headline,
      subheadline: targetRev.subheadline || '',
      summary: targetRev.summary,
      content: targetRev.content,
      contentJson: targetRev.contentJson,
      plainText: targetRev.plainText,
      wordCount: targetRev.wordCount,
      readingTimeMinutes: targetRev.readingTimeMinutes,
      categoryId: targetRev.categoryId,
      stateId: targetRev.stateId,
      locationId: targetRev.locationId,
      reportingLocation: targetRev.reportingLocation,
      featuredImageId: targetRev.featuredImageId,
      youtubeVideoUrl: targetRev.youtubeVideoUrl || '',
      tags: targetRev.tags,
      editedBy: req.user._id,
      editorRole: req.user.role,
      changeReason: `संशोधन #${targetRev.revisionNumber} से पुनर्स्थापित`,
    });

    article.currentRevisionId = newRev._id;
    article.version += 1;
    await article.save();

    await recordAuditLog({
      actorId: req.user._id,
      action: 'ARTICLE_REVISION_RESTORED',
      entityType: 'Article',
      entityId: article._id,
      newState: { restoredFrom: targetRev.revisionNumber, newRevision: newRev.revisionNumber },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, newRev, `संशोधन #${targetRev.revisionNumber} को नए ड्राफ्ट के रूप में पुनर्स्थापित किया गया।`);
  })
);

router.get(
  '/articles/:id/status-history',
  authenticate,
  authorize(...CMS_STAFF),
  requireCoAdminPermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    ensureArticleAccess(req.user, article);
    const items = await ArticleStatusHistory.find({ articleId: article._id })
      .sort({ createdAt: -1 })
      .populate('changedBy', 'fullName role');
    return sendSuccess(res, items);
  })
);

export default router;
