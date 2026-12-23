import { Router } from 'express';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  Article,
  ArticleReaction,
  AuditLog,
  Bookmark,
  Category,
  Complaint,
  Location,
  Notification,
  ReadingHistory,
  ReporterApplication,
  ReporterDocument,
  ReporterProfile,
  Reel,
  SiteSetting,
  User,
} from '../models/index.js';
import {
  ACCOUNT_STATUS,
  ARTICLE_STATUS,
  COMPLAINT_STATUS,
  CO_ADMIN_PERMISSIONS,
  REPORTER_APP_STATUS,
  REVIEW_DECISION,
  ROLES,
} from '../constants/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadReelVideo } from '../middleware/upload.js';
import { requirePermission } from '../middleware/permissions.js';
import { env } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import {
  categorySchema,
  createCoAdminSchema,
  locationSchema,
  liveNewsSettingsSchema,
  publishArticleSchema,
  settingsSchema,
  updateComplaintSchema,
  updateReporterProfileAdminSchema,
  updateUserRoleSchema,
  updateUserPermissionsSchema,
  updateUserStatusSchema,
} from '../validators/schemas.js';
import { articleService } from '../services/articleService.js';
import { reporterService } from '../services/reporterService.js';
import { authService } from '../services/authService.js';
import { storageService } from '../services/storageService.js';
import { recordAuditLog } from '../services/auditService.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { createSlug, normalizeEmail, parsePagination } from '../utils/strings.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CO_ADMIN));

const meta = (req) => ({ requestId: req.requestId, ipAddress: req.ip });

router.get(
  '/reels/upload-config',
  authorize(ROLES.ADMIN),
  (_req, res) => sendSuccess(res, { maxFileSizeMb: env.maxReelVideoSizeMb })
);

router.get(
  '/reels',
  authorize(ROLES.ADMIN),
  asyncHandler(async (_req, res) => {
    const reels = await Reel.find({ deletedAt: null })
      .sort({ createdAt: -1 })
      .populate('uploadedBy', 'fullName')
      .lean();
    return sendSuccess(res, reels);
  })
);

router.post(
  '/reels',
  authorize(ROLES.ADMIN),
  uploadReelVideo,
  asyncHandler(async (req, res) => {
    const title = String(req.body.title || '').trim();
    const caption = String(req.body.caption || '').trim();
    if (title.length < 2 || title.length > 120) {
      throw badRequest('रील का शीर्षक 2 से 120 अक्षरों के बीच होना चाहिए।');
    }
    if (caption.length > 500) {
      throw badRequest('रील का कैप्शन 500 अक्षरों से अधिक नहीं हो सकता।');
    }
    if (!req.file) throw badRequest('रील वीडियो फ़ाइल आवश्यक है।');

    const saved = await storageService.savePublicVideo({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });
    let reel;
    try {
      reel = await Reel.create({
        title,
        caption,
        uploadedBy: req.user._id,
        storedFilename: saved.storedFilename,
        originalFilename: req.file.originalname.slice(0, 255),
        mimeType: saved.mimeType,
        fileSize: saved.fileSize,
      });
    } catch (error) {
      await storageService.deletePublicVideo(saved.storedFilename);
      throw error;
    }

    await recordAuditLog({
      actorId: req.user._id,
      action: 'REEL_UPLOADED',
      entityType: 'Reel',
      entityId: reel._id,
      newState: { title: reel.title, fileSize: reel.fileSize },
      ...meta(req),
    });
    return sendSuccess(res, reel, 'रील वीडियो प्रकाशित हो गया।', 201);
  })
);

router.delete(
  '/reels/:id',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
      throw notFound('रील नहीं मिली।');
    }
    const reel = await Reel.findOne({ _id: req.params.id, deletedAt: null });
    if (!reel) throw notFound('रील नहीं मिली।');
    reel.deletedAt = new Date();
    reel.deletedBy = req.user._id;
    await reel.save();
    await storageService.deletePublicVideo(reel.storedFilename);

    await recordAuditLog({
      actorId: req.user._id,
      action: 'REEL_DELETED',
      entityType: 'Reel',
      entityId: reel._id,
      previousState: { title: reel.title },
      ...meta(req),
    });
    return sendSuccess(res, { deleted: true }, 'रील हटा दी गई।');
  })
);

// Dashboard metrics (real MongoDB counts, engagement & recent activities)
router.get(
  '/dashboard',
  authorize(ROLES.ADMIN),
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 3600 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);

    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      bannedUsers,
      totalReporters,
      verifiedReporters,
      totalCoAdmins,
      pendingApplications,
      publishedArticles,
      draftArticles,
      publishingQueue,
      pendingReview,
      rejectedArticles,
      openComplaints,
      resolvedComplaints,
      breakingCount,
      featuredCount,
      totalReactions,
      totalBookmarks,
      dailyReads,
      weeklyReads,
      monthlyReads,
      recentActivities,
    ] = await Promise.all([
      User.countDocuments({ deletedAt: null }),
      User.countDocuments({ deletedAt: null, accountStatus: ACCOUNT_STATUS.ACTIVE }),
      User.countDocuments({ deletedAt: null, accountStatus: ACCOUNT_STATUS.SUSPENDED }),
      User.countDocuments({ deletedAt: null, accountStatus: ACCOUNT_STATUS.BANNED }),
      User.countDocuments({ deletedAt: null, role: ROLES.REPORTER }),
      ReporterProfile.countDocuments({ status: ACCOUNT_STATUS.ACTIVE }),
      User.countDocuments({ deletedAt: null, role: ROLES.CO_ADMIN }),
      ReporterApplication.countDocuments({
        status: {
          $in: [REPORTER_APP_STATUS.SUBMITTED, REPORTER_APP_STATUS.UNDER_REVIEW],
        },
      }),
      Article.countDocuments({ deletedAt: null, status: ARTICLE_STATUS.PUBLISHED }),
      Article.countDocuments({ deletedAt: null, status: ARTICLE_STATUS.DRAFT }),
      Article.countDocuments({ deletedAt: null, status: ARTICLE_STATUS.VERIFIED }),
      Article.countDocuments({
        deletedAt: null,
        status: { $in: [ARTICLE_STATUS.SUBMITTED, ARTICLE_STATUS.UNDER_REVIEW] },
      }),
      Article.countDocuments({ deletedAt: null, status: ARTICLE_STATUS.REJECTED }),
      Complaint.countDocuments({
        status: {
          $in: [
            COMPLAINT_STATUS.OPEN,
            COMPLAINT_STATUS.UNDER_REVIEW,
            COMPLAINT_STATUS.ESCALATED,
          ],
        },
      }),
      Complaint.countDocuments({
        status: { $in: [COMPLAINT_STATUS.RESOLVED, COMPLAINT_STATUS.CLOSED] },
      }),
      Article.countDocuments({
        deletedAt: null,
        status: ARTICLE_STATUS.PUBLISHED,
        isBreaking: true,
      }),
      Article.countDocuments({
        deletedAt: null,
        status: ARTICLE_STATUS.PUBLISHED,
        isFeatured: true,
      }),
      ArticleReaction.countDocuments(),
      Bookmark.countDocuments(),
      ReadingHistory.countDocuments({ lastViewedAt: { $gte: dayAgo } }),
      ReadingHistory.countDocuments({ lastViewedAt: { $gte: weekAgo } }),
      ReadingHistory.countDocuments({ lastViewedAt: { $gte: monthAgo } }),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('actorId', 'fullName role')
        .lean(),
    ]);

    return sendSuccess(res, {
      totalUsers,
      activeUsers,
      suspendedUsers,
      bannedUsers,
      totalReporters,
      verifiedReporters,
      totalCoAdmins,
      pendingApplications,
      publishedArticles,
      draftArticles,
      publishingQueue,
      pendingReview,
      rejectedArticles,
      openComplaints,
      resolvedComplaints,
      breakingCount,
      featuredCount,
      engagement: {
        totalReactions,
        totalBookmarks,
        dailyReads,
        weeklyReads,
        monthlyReads,
      },
      recentActivities,
    });
  })
);

// Users
router.get(
  '/users',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter = req.query.includeDeleted === 'true' ? {} : { deletedAt: null };
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.accountStatus = req.query.status;
    if (req.query.q) {
      filter.$or = [
        { fullName: { $regex: req.query.q, $options: 'i' } },
        { email: { $regex: req.query.q, $options: 'i' } },
        { staffId: { $regex: req.query.q, $options: 'i' } },
      ];
    }
    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      name: { fullName: 1 },
    };
    const sort = sortMap[req.query.sort] || { createdAt: -1 };
    const [items, total] = await Promise.all([
      User.find(filter).sort(sort).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/users/:id',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw notFound('उपयोगकर्ता नहीं मिला।');
    const [reporterProfile, complaints, recentAudit, articleCount] = await Promise.all([
      ReporterProfile.findOne({ userId: user._id })
        .populate('stateId', 'nameHindi name')
        .populate('districtId', 'nameHindi name'),
      Complaint.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10),
      AuditLog.find({ $or: [{ actorId: user._id }, { entityId: String(user._id) }] })
        .sort({ createdAt: -1 })
        .limit(15),
      Article.countDocuments({ authorId: user._id, deletedAt: null }),
    ]);
    return sendSuccess(res, {
      user,
      reporterProfile,
      complaints,
      recentAudit,
      articleCount,
    });
  })
);

// Create Co-Admin (strictly ADMIN only; password hashed in DB and returned once in response)
router.post(
  '/co-admins',
  authorize(ROLES.ADMIN),
  validate(createCoAdminSchema),
  asyncHandler(async (req, res) => {
    // Use provided staffId or auto-generate SB-CA-XXXX
    let staffId = (req.body.staffId || '').trim().toUpperCase();
    if (!staffId) {
      const count = await User.countDocuments({ role: ROLES.CO_ADMIN });
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      staffId = `SB-CA-${String(count + 1).padStart(3, '0')}-${rand}`;
    } else {
      const existingId = await User.findOne({ staffId });
      if (existingId) {
        throw conflict(`Co-Admin ID "${staffId}" पहले से उपयोग में है।`);
      }
    }

    // Use provided email or auto-generate a unique @shabdban.local email
    let email = normalizeEmail(req.body.email || '');
    if (!email) {
      const asciiName = req.body.fullName
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .trim()
        .replace(/\s+/g, '.');
      const baseSlug = asciiName || staffId.toLowerCase();
      const shortTag = staffId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
      email = asciiName ? `${baseSlug}.${shortTag}@shabdban.local` : `${baseSlug}@shabdban.local`;
      let suffix = 1;
      while (await User.exists({ email })) {
        email = `${baseSlug}.${shortTag}${suffix}@shabdban.local`;
        suffix += 1;
      }
    } else {
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        throw conflict('इस ईमेल से पहले से एक खाता मौजूद है।');
      }
    }

    const rawPassword =
      req.body.password && req.body.password.length >= 8
        ? req.body.password
        : `CA@${crypto.randomBytes(5).toString('base64url')}`;

    const passwordHash = await bcrypt.hash(rawPassword, 12);

    const coAdmin = await User.create({
      fullName: req.body.fullName.trim(),
      staffId,
      email,
      phone: (req.body.phone || '').trim(),
      passwordHash,
      role: ROLES.CO_ADMIN,
      permissions: [...new Set(req.body.permissions)],
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });

    await recordAuditLog({
      actorId: req.user._id,
      action: 'CO_ADMIN_CREATED',
      entityType: 'User',
      entityId: coAdmin._id,
      newState: {
        staffId: coAdmin.staffId,
        email: coAdmin.email,
        role: coAdmin.role,
        permissions: coAdmin.permissions,
      },
      ...meta(req),
    });

    return sendSuccess(
      res,
      {
        user: coAdmin.toJSON(),
        credentials: {
          staffId: coAdmin.staffId,
          email: coAdmin.email,
          password: rawPassword,
        },
      },
      'सह-संपादक (Co-Admin) खाता सफलतापूर्वक बनाया गया। कृपया ये लॉगिन विवरण सुरक्षित रखें।',
      201
    );
  })
);

router.patch(
  '/users/:id/permissions',
  authorize(ROLES.ADMIN),
  validate(updateUserPermissionsSchema),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target || target.deletedAt) throw notFound('User not found.');
    if (target.role !== ROLES.CO_ADMIN) throw badRequest('Permissions can only be assigned to co-admins.');
    const previousPermissions = [...target.permissions];
    target.permissions = [...new Set(req.body.permissions)];
    await target.save();
    await recordAuditLog({
      actorId: req.user._id,
      action: 'CO_ADMIN_PERMISSIONS_UPDATED',
      entityType: 'User',
      entityId: target._id,
      previousState: { permissions: previousPermissions },
      newState: { permissions: target.permissions },
      ...meta(req),
    });
    return sendSuccess(res, target, 'Co-admin permissions updated.');
  })
);

router.patch(
  '/users/:id/role',
  authorize(ROLES.ADMIN),
  validate(updateUserRoleSchema),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target) throw notFound('उपयोगकर्ता नहीं मिला।');

    if (String(target._id) === String(req.user._id) && req.body.role !== ROLES.ADMIN) {
      throw badRequest('आप स्वयं की Admin भूमिका नहीं हटा सकते।');
    }

    // Protect last active ADMIN against demotion
    if (
      target.role === ROLES.ADMIN &&
      req.body.role !== ROLES.ADMIN &&
      target.accountStatus === ACCOUNT_STATUS.ACTIVE
    ) {
      const activeAdmins = await User.countDocuments({
        role: ROLES.ADMIN,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        deletedAt: null,
      });
      if (activeAdmins <= 1) {
        throw badRequest('अंतिम सक्रिय Admin खाते की भूमिका नहीं बदली जा सकती।');
      }
    }

    const prevRole = target.role;
    target.role = req.body.role;
    if (prevRole !== target.role) target.permissions = [];
    await target.save();

    await recordAuditLog({
      actorId: req.user._id,
      action: 'USER_ROLE_UPDATED',
      entityType: 'User',
      entityId: target._id,
      previousState: { role: prevRole },
      newState: { role: target.role },
      ...meta(req),
    });

    return sendSuccess(res, target, 'भूमिका अपडेट की गई।');
  })
);

router.patch(
  '/users/:id/status',
  authorize(ROLES.ADMIN),
  validate(updateUserStatusSchema),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target) throw notFound('उपयोगकर्ता नहीं मिला।');

    if (
      String(target._id) === String(req.user._id) &&
      req.body.accountStatus !== ACCOUNT_STATUS.ACTIVE
    ) {
      throw badRequest('आप अपने स्वयं के खाते को निलंबित या प्रतिबंधित नहीं कर सकते।');
    }

    const reason = String(req.body.reason || '').trim();
    if (req.body.accountStatus !== ACCOUNT_STATUS.ACTIVE && reason.length < 3) {
      throw badRequest('निलंबन, प्रतिबंध या रद्दीकरण के लिए कारण दर्ज करना अनिवार्य है।');
    }

    if (
      target.role === ROLES.ADMIN &&
      req.body.accountStatus !== ACCOUNT_STATUS.ACTIVE &&
      target.accountStatus === ACCOUNT_STATUS.ACTIVE
    ) {
      const activeAdmins = await User.countDocuments({
        role: ROLES.ADMIN,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        deletedAt: null,
      });
      if (activeAdmins <= 1) {
        throw badRequest('अंतिम सक्रिय Admin खाते को निलंबित या रद्द नहीं किया जा सकता।');
      }
    }

    const prevStatus = target.accountStatus;
    target.accountStatus = req.body.accountStatus;
    target.statusReason = req.body.accountStatus === ACCOUNT_STATUS.ACTIVE ? '' : reason;
    await target.save();

    // Keep ReporterProfile status synchronized
    if (target.role === ROLES.REPORTER) {
      await ReporterProfile.updateOne(
        { userId: target._id },
        { $set: { status: target.accountStatus, statusReason: target.statusReason } }
      );
    }

    // Immediately revoke sessions on suspension/ban/revocation
    if (target.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
      await authService.revokeAllUserSessions(target._id);
    }

    await Notification.create({
      userId: target._id,
      title: 'खाता स्थिति अपडेट',
      message:
        target.accountStatus === ACCOUNT_STATUS.ACTIVE
          ? 'आपका खाता पुनः सक्रिय कर दिया गया है।'
          : `आपके खाते की स्थिति ${target.accountStatus} कर दी गई है। कारण: ${reason}`,
      type: 'ACCOUNT_STATUS',
    });

    await recordAuditLog({
      actorId: req.user._id,
      action: 'USER_STATUS_UPDATED',
      entityType: 'User',
      entityId: target._id,
      previousState: { accountStatus: prevStatus },
      newState: { accountStatus: target.accountStatus, reason },
      ...meta(req),
    });

    return sendSuccess(res, target, 'खाता स्थिति अपडेट की गई।');
  })
);

router.delete(
  '/users/:id',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target || target.deletedAt) throw notFound('उपयोगकर्ता नहीं मिला।');

    if (String(target._id) === String(req.user._id)) {
      throw badRequest('आप अपने स्वयं के खाते को हटा नहीं सकते।');
    }

    if (target.role === ROLES.ADMIN) {
      const activeAdmins = await User.countDocuments({
        role: ROLES.ADMIN,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        deletedAt: null,
      });
      if (activeAdmins <= 1) {
        throw badRequest('अंतिम सक्रिय Admin खाते को हटाया नहीं जा सकता।');
      }
    }

    target.deletedAt = new Date();
    target.deletedBy = req.user._id;
    target.accountStatus = ACCOUNT_STATUS.REVOKED;
    target.statusReason = String(req.body?.reason || 'Admin द्वारा खाता हटाया गया।').slice(0, 500);
    await target.save();
    await authService.revokeAllUserSessions(target._id);

    await recordAuditLog({
      actorId: req.user._id,
      action: 'USER_SOFT_DELETED',
      entityType: 'User',
      entityId: target._id,
      newState: { reason: target.statusReason },
      ...meta(req),
    });

    return sendSuccess(res, { deleted: true }, 'उपयोगकर्ता खाता सुरक्षित रूप से हटाया गया।');
  })
);

router.post(
  '/users/:id/revoke-sessions',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    await authService.revokeAllUserSessions(req.params.id);
    await recordAuditLog({
      actorId: req.user._id,
      action: 'USER_SESSIONS_REVOKED',
      entityType: 'User',
      entityId: req.params.id,
      ...meta(req),
    });
    return sendSuccess(res, { revoked: true }, 'उपयोगकर्ता के सभी सत्र समाप्त किए गए।');
  })
);

// Reporter applications & private documents
router.get(
  '/reporter-applications',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 20, 50);
    const { items, total } = await reporterService.listApplications({
      status: req.query.status || undefined,
      page,
      limit,
    });
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.post(
  '/reporter-applications/:id/approve',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const app = await reporterService.approveApplication(
      req.params.id,
      req.user,
      req.body || {},
      meta(req)
    );
    return sendSuccess(res, app, 'संवाददाता आवेदन स्वीकृत किया गया।');
  })
);

router.post(
  '/reporter-applications/:id/reject',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const app = await reporterService.rejectApplication(
      req.params.id,
      req.user,
      req.body?.reason || 'अस्वीकृत',
      meta(req)
    );
    return sendSuccess(res, app, 'संवाददाता आवेदन अस्वीकार किया गया।');
  })
);

// All verified reporters with which Co-Admin/Admin verified each one + article stats
router.get(
  '/verified-reporters',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 50, 100);
    const { items, total } = await reporterService.listVerifiedReporters({
      approvedBy: null,
      page,
      limit,
    });
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/reporters',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.stateId) filter.stateId = req.query.stateId;
    const profiles = await ReporterProfile.find(filter)
      .sort({ approvedAt: -1, createdAt: -1 })
      .populate('userId', 'fullName email phone role accountStatus lastLoginAt')
      .populate('approvedBy', 'fullName staffId role')
      .populate('stateId', 'name nameHindi slug')
      .populate('districtId', 'name nameHindi slug')
      .lean();

    const userIds = profiles.map((p) => p.userId?._id).filter(Boolean);
    const statsRows = await Article.aggregate([
      { $match: { authorId: { $in: userIds }, deletedAt: null } },
      {
        $group: {
          _id: { authorId: '$authorId', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const statsMap = {};
    for (const row of statsRows) {
      const uid = String(row._id.authorId);
      if (!statsMap[uid]) {
        statsMap[uid] = { total: 0, published: 0, verified: 0, rejected: 0, submitted: 0 };
      }
      statsMap[uid].total += row.count;
      if (row._id.status === ARTICLE_STATUS.PUBLISHED) statsMap[uid].published += row.count;
      if (row._id.status === ARTICLE_STATUS.VERIFIED) statsMap[uid].verified += row.count;
      if (row._id.status === ARTICLE_STATUS.REJECTED) statsMap[uid].rejected += row.count;
      if ([ARTICLE_STATUS.SUBMITTED, ARTICLE_STATUS.UNDER_REVIEW].includes(row._id.status)) {
        statsMap[uid].submitted += row.count;
      }
    }

    const enriched = profiles.map((p) => ({
      ...p,
      stats: statsMap[String(p.userId?._id)] || {
        total: 0,
        published: 0,
        verified: 0,
        rejected: 0,
        submitted: 0,
      },
    }));

    return sendSuccess(res, enriched);
  })
);

router.patch(
  '/reporters/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  validate(updateReporterProfileAdminSchema),
  asyncHandler(async (req, res) => {
    const profile = await ReporterProfile.findById(req.params.id);
    if (!profile) throw notFound('संवाददाता प्रोफ़ाइल नहीं मिली।');
    if (req.user.role === ROLES.CO_ADMIN) {
      const reporter = await User.findById(profile.userId);
      if (!reporter || reporter.role !== ROLES.REPORTER) {
        throw forbidden('Co-admins can only manage reporter accounts.');
      }
    }

    if (!profile.reporterCode) {
      const count = await ReporterProfile.countDocuments();
      profile.reporterCode = `SB-REP-${String(count + 1).padStart(3, '0')}`;
    }

    if (req.body.designation !== undefined) profile.designation = req.body.designation;
    if (req.body.reportingArea !== undefined) profile.reportingArea = req.body.reportingArea;
    if (req.body.stateId !== undefined) profile.stateId = req.body.stateId;
    if (req.body.districtId !== undefined) profile.districtId = req.body.districtId;

    if (req.body.status !== undefined) {
      if (req.body.status !== ACCOUNT_STATUS.ACTIVE && (!req.body.statusReason || req.body.statusReason.length < 3)) {
        throw badRequest('संवाददाता को निलंबित या रद्द करने के लिए कारण देना अनिवार्य है।');
      }
      profile.status = req.body.status;
      profile.statusReason = req.body.status === ACCOUNT_STATUS.ACTIVE ? '' : req.body.statusReason;

      await User.findByIdAndUpdate(profile.userId, {
        $set: {
          accountStatus: req.body.status,
          statusReason: profile.statusReason,
        },
      });
      if (req.body.status !== ACCOUNT_STATUS.ACTIVE) {
        await authService.revokeAllUserSessions(profile.userId);
      }

      await Notification.create({
        userId: profile.userId,
        title: 'संवाददाता स्थिति अपडेट',
        message:
          req.body.status === ACCOUNT_STATUS.ACTIVE
            ? 'आपकी संवाददाता अनुमति पुनः सक्रिय कर दी गई है।'
            : `आपकी संवाददाता स्थिति ${req.body.status} कर दी गई है। कारण: ${profile.statusReason}`,
        type: 'REPORTER_STATUS',
      });
    }

    await profile.save();
    await recordAuditLog({
      actorId: req.user._id,
      action: 'REPORTER_PROFILE_UPDATED',
      entityType: 'ReporterProfile',
      entityId: profile._id,
      newState: {
        status: profile.status,
        reportingArea: profile.reportingArea,
        reporterCode: profile.reporterCode,
      },
      ...meta(req),
    });

    return sendSuccess(res, profile, 'संवाददाता विवरण अपडेट किया गया।');
  })
);

router.get(
  '/private-documents/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const doc = await ReporterDocument.findById(req.params.id);
    if (!doc) throw notFound('दस्तावेज़ नहीं मिला।');
    const filePath = storageService.resolvePrivateDocumentPath(doc.storedFilename);
    if (!fs.existsSync(filePath)) {
      throw notFound('संग्रहीत फ़ाइल उपलब्ध नहीं है।');
    }
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(doc.originalFilename)}"`
    );
    return res.sendFile(filePath);
  })
);

// Articles & Publishing Queue
router.get(
  '/articles',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('authorId', 'fullName email role')
        .populate('categoryId', 'name nameHindi slug')
        .populate('verifiedBy', 'fullName role')
        .populate({
          path: 'currentRevisionId',
          select: 'headline summary revisionNumber featuredImageId',
          populate: { path: 'featuredImageId', select: 'thumbnailUrl publicUrl' },
        }),
      Article.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/publishing-queue',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);
    const filter = { status: ARTICLE_STATUS.VERIFIED };
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort({ verifiedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('authorId', 'fullName email role')
        .populate('categoryId', 'name nameHindi slug')
        .populate('verifiedBy', 'fullName role')
        .populate({
          path: 'verifiedRevisionId',
          select: 'headline summary revisionNumber priorityRequest featuredImageId correctionReason',
          populate: { path: 'featuredImageId', select: 'thumbnailUrl publicUrl' },
        }),
      Article.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.post(
  '/articles/:id/publish',
  authorize(ROLES.ADMIN),
  validate(publishArticleSchema),
  asyncHandler(async (req, res) => {
    const article = await articleService.publishArticle(
      req.user,
      req.params.id,
      req.body,
      meta(req)
    );
    return sendSuccess(res, article, 'समाचार सफलतापूर्वक प्रकाशित किया गया।');
  })
);

router.post(
  '/articles/:id/unpublish',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const article = await articleService.unpublishArticle(
      req.user,
      req.params.id,
      req.body?.note || '',
      meta(req)
    );
    return sendSuccess(res, article, 'समाचार अप्रकाशित कर दिया गया।');
  })
);

router.post(
  '/articles/:id/archive',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const article = await articleService.archiveArticle(
      req.user,
      req.params.id,
      req.body?.note || '',
      meta(req)
    );
    return sendSuccess(res, article, 'समाचार संग्रहीत किया गया।');
  })
);

router.post(
  '/articles/:id/reject',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      throw badRequest('अस्वीकृति के लिए कम से कम 5 अक्षरों का कारण दर्ज करें।');
    }
    const result = await articleService.submitReviewDecision(
      req.user,
      req.params.id,
      REVIEW_DECISION.REJECTED,
      { reporterFeedback: reason, internalNotes: req.body?.internalNotes || '' },
      meta(req)
    );
    return sendSuccess(res, result, 'समाचार अस्वीकार किया गया।');
  })
);

router.post(
  '/articles/:id/request-changes',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      throw badRequest('संशोधन अनुरोध के लिए कारण दर्ज करना अनिवार्य है।');
    }
    const result = await articleService.submitReviewDecision(
      req.user,
      req.params.id,
      REVIEW_DECISION.CHANGES_REQUESTED,
      { reporterFeedback: reason, internalNotes: req.body?.internalNotes || '' },
      meta(req)
    );
    return sendSuccess(res, result, 'संशोधन का अनुरोध संवाददाता को भेज दिया गया।');
  })
);

router.patch(
  '/articles/:id/featured',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    article.isFeatured = Boolean(req.body.isFeatured);
    if (req.body.priority !== undefined) {
      article.priority = Number(req.body.priority) || 0;
    }
    await article.save();
    await recordAuditLog({
      actorId: req.user._id,
      action: 'ARTICLE_FEATURED_UPDATED',
      entityType: 'Article',
      entityId: article._id,
      newState: { isFeatured: article.isFeatured, priority: article.priority },
      ...meta(req),
    });
    return sendSuccess(res, article);
  })
);

router.patch(
  '/articles/:id/breaking',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) throw notFound('समाचार नहीं मिला।');
    article.isBreaking = Boolean(req.body.isBreaking);
    if (req.body.breakingPriority !== undefined) {
      article.breakingPriority = Number(req.body.breakingPriority) || 0;
    }
    await article.save();
    await recordAuditLog({
      actorId: req.user._id,
      action: 'ARTICLE_BREAKING_UPDATED',
      entityType: 'Article',
      entityId: article._id,
      newState: {
        isBreaking: article.isBreaking,
        breakingPriority: article.breakingPriority,
      },
      ...meta(req),
    });
    return sendSuccess(res, article);
  })
);

// Categories
router.get(
  '/categories',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (_req, res) => {
    const items = await Category.find().sort({ displayOrder: 1, nameHindi: 1 });
    return sendSuccess(res, items);
  })
);

router.post(
  '/categories',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const slug = req.body.slug
      ? createSlug(req.body.slug, 'cat')
      : createSlug(req.body.name, 'cat');
    const cat = await Category.create({ ...req.body, slug });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: cat._id,
      newState: { name: cat.name, slug: cat.slug },
      ...meta(req),
    });
    return sendSuccess(res, cat, 'श्रेणी बनाई गई।', 201);
  })
);

router.patch(
  '/categories/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  validate(categorySchema.partial()),
  asyncHandler(async (req, res) => {
    const cat = await Category.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!cat) throw notFound('श्रेणी नहीं मिली।');
    await recordAuditLog({
      actorId: req.user._id,
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: cat._id,
      newState: req.body,
      ...meta(req),
    });
    return sendSuccess(res, cat, 'श्रेणी अपडेट की गई।');
  })
);

router.delete(
  '/categories/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw notFound('श्रेणी नहीं मिली।');
    const wasActive = category.isActive !== false;
    if (wasActive) {
      category.isActive = false;
      await category.save();
      await recordAuditLog({
        actorId: req.user._id,
        action: 'CATEGORY_HIDDEN',
        entityType: 'Category',
        entityId: category._id,
        oldState: { name: category.name, slug: category.slug, isActive: true },
        newState: { isActive: false },
        ...meta(req),
      });
    }
    return sendSuccess(
      res,
      { isActive: false, dataPreserved: true },
      'श्रेणी लैंडिंग पेज से छिपाई गई। डेटा सुरक्षित है।'
    );
  })
);

// Locations
router.get(
  '/locations',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  asyncHandler(async (_req, res) => {
    const items = await Location.find()
      .sort({ type: -1, displayOrder: 1, nameHindi: 1 })
      .populate('parentId', 'name nameHindi');
    return sendSuccess(res, items);
  })
);

router.post(
  '/locations',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  validate(locationSchema),
  asyncHandler(async (req, res) => {
    const slug = req.body.slug
      ? createSlug(req.body.slug, 'loc')
      : createSlug(req.body.name, 'loc');
    const loc = await Location.create({ ...req.body, slug });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'LOCATION_CREATED',
      entityType: 'Location',
      entityId: loc._id,
      newState: { name: loc.name, type: loc.type },
      ...meta(req),
    });
    return sendSuccess(res, loc, 'स्थान जोड़ा गया।', 201);
  })
);

router.patch(
  '/locations/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_CATEGORIES_TAGS),
  validate(locationSchema.partial()),
  asyncHandler(async (req, res) => {
    const loc = await Location.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!loc) throw notFound('स्थान नहीं मिला।');
    return sendSuccess(res, loc, 'स्थान अपडेट किया गया।');
  })
);

// Complaints
router.get(
  '/complaints',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_COMPLAINTS),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.q) {
      filter.$or = [
        { subject: { $regex: req.query.q, $options: 'i' } },
        { description: { $regex: req.query.q, $options: 'i' } },
        { reporterName: { $regex: req.query.q, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      Complaint.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'fullName email')
        .populate('assignedTo', 'fullName role')
        .populate('handledBy', 'fullName role')
        .populate('articleId', 'slug status'),
      Complaint.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.patch(
  '/complaints/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_COMPLAINTS),
  validate(updateComplaintSchema),
  asyncHandler(async (req, res) => {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) throw notFound('शिकायत नहीं मिली।');
    const prevStatus = complaint.status;

    if (req.body.status !== undefined) complaint.status = req.body.status;
    if (req.body.priority !== undefined) complaint.priority = req.body.priority;
    if (req.body.assignedTo !== undefined) complaint.assignedTo = req.body.assignedTo || null;
    if (req.body.internalNotes !== undefined) complaint.internalNotes = req.body.internalNotes;
    if (req.body.resolutionNote !== undefined) complaint.resolutionNote = req.body.resolutionNote;
    complaint.handledBy = req.user._id;

    if (
      [
        COMPLAINT_STATUS.RESOLVED,
        COMPLAINT_STATUS.REJECTED,
        COMPLAINT_STATUS.DISMISSED,
        COMPLAINT_STATUS.CLOSED,
      ].includes(complaint.status)
    ) {
      complaint.resolvedAt = new Date();
    }

    complaint.history.push({
      actorId: req.user._id,
      fromStatus: prevStatus,
      toStatus: complaint.status,
      note: req.body.resolutionNote || req.body.internalNotes || `स्थिति ${complaint.status} की गई`,
      createdAt: new Date(),
    });

    await complaint.save();

    if (complaint.userId && req.body.status && prevStatus !== complaint.status) {
      await Notification.create({
        userId: complaint.userId,
        title: 'शिकायत स्थिति अपडेट',
        message: `आपकी शिकायत "${complaint.subject}" की स्थिति अब ${complaint.status} है। ${complaint.resolutionNote || ''}`,
        type: 'COMPLAINT_UPDATE',
        link: '/reader/complaints',
      });
    }

    await recordAuditLog({
      actorId: req.user._id,
      action: 'COMPLAINT_UPDATED',
      entityType: 'Complaint',
      entityId: complaint._id,
      previousState: { status: prevStatus },
      newState: { status: complaint.status, priority: complaint.priority },
      ...meta(req),
    });
    return sendSuccess(res, complaint, 'शिकायत स्थिति अपडेट की गई।');
  })
);

// Analytics & Reports (real database aggregations — zero fabricated metrics)
router.get(
  '/analytics',
  requirePermission(CO_ADMIN_PERMISSIONS.VIEW_ANALYTICS),
  asyncHandler(async (req, res) => {
    const range = String(req.query.range || '30d');
    const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
    const days = daysMap[range] || null;
    const since = days ? new Date(Date.now() - days * 24 * 3600 * 1000) : null;

    const readMatch = since ? { lastViewedAt: { $gte: since } } : {};
    const userMatch = since ? { deletedAt: null, createdAt: { $gte: since } } : { deletedAt: null };
    const complaintMatch = since ? { createdAt: { $gte: since } } : {};

    const [
      readsByDay,
      topArticlesRaw,
      categoryPerformance,
      locationReadership,
      reactionBreakdown,
      complaintStats,
      registrationsByDay,
      totalUniqueReaders,
      totalReads,
      totalBookmarks,
    ] = await Promise.all([
      ReadingHistory.aggregate([
        { $match: readMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$lastViewedAt' } },
            reads: { $sum: 1 },
            uniqueUsers: { $addToSet: '$userId' },
          },
        },
        { $project: { _id: 0, date: '$_id', reads: 1, uniqueReaders: { $size: '$uniqueUsers' } } },
        { $sort: { date: 1 } },
      ]),
      ReadingHistory.aggregate([
        { $match: readMatch },
        { $group: { _id: '$articleId', reads: { $sum: 1 }, avgProgress: { $avg: '$progressPercent' } } },
        { $sort: { reads: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'articles',
            localField: '_id',
            foreignField: '_id',
            as: 'article',
          },
        },
        { $unwind: '$article' },
        {
          $lookup: {
            from: 'articlerevisions',
            localField: 'article.publishedRevisionId',
            foreignField: '_id',
            as: 'revision',
          },
        },
        { $unwind: { path: '$revision', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: '$article._id',
            slug: '$article.slug',
            headline: { $ifNull: ['$revision.headline', '$article.slug'] },
            reads: 1,
            avgProgress: { $round: ['$avgProgress', 0] },
          },
        },
      ]),
      Article.aggregate([
        { $match: { status: ARTICLE_STATUS.PUBLISHED, deletedAt: null } },
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            category: { $ifNull: ['$cat.nameHindi', 'अन्य'] },
            categoryEn: { $ifNull: ['$cat.name', 'Other'] },
            count: 1,
          },
        },
        { $sort: { count: -1 } },
      ]),
      Article.aggregate([
        { $match: { status: ARTICLE_STATUS.PUBLISHED, deletedAt: null, locationId: { $ne: null } } },
        { $group: { _id: '$locationId', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'locations',
            localField: '_id',
            foreignField: '_id',
            as: 'loc',
          },
        },
        { $unwind: { path: '$loc', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            location: { $ifNull: ['$loc.nameHindi', 'अन्य'] },
            count: 1,
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      ArticleReaction.aggregate([
        { $group: { _id: '$reaction', count: { $sum: 1 } } },
      ]),
      Complaint.aggregate([
        { $match: complaintMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: userMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $project: { _id: 0, date: '$_id', count: 1 } },
        { $sort: { date: 1 } },
      ]),
      ReadingHistory.distinct('userId', readMatch),
      ReadingHistory.countDocuments(readMatch),
      Bookmark.countDocuments(),
    ]);

    return sendSuccess(res, {
      range,
      summary: {
        totalReads,
        uniqueReaders: totalUniqueReaders.length,
        totalBookmarks,
        totalReactions: reactionBreakdown.reduce((s, r) => s + r.count, 0),
      },
      readsByDay,
      topArticles: topArticlesRaw,
      categoryPerformance,
      locationReadership,
      reactionBreakdown,
      complaintStats,
      registrationsByDay,
    });
  })
);

router.get(
  '/analytics/export',
  requirePermission(CO_ADMIN_PERMISSIONS.VIEW_ANALYTICS),
  asyncHandler(async (req, res) => {
    const type = String(req.query.type || 'articles');
    const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    let rows = [];

    if (type === 'users') {
      const users = await User.find({ deletedAt: null })
        .sort({ createdAt: -1 })
        .select('fullName staffId email role accountStatus createdAt')
        .lean();
      rows.push(['Name', 'StaffID', 'Email', 'Role', 'Status', 'CreatedAt'].join(','));
      for (const u of users) {
        rows.push(
          [u.fullName, u.staffId || '', u.email, u.role, u.accountStatus, u.createdAt?.toISOString()]
            .map(csvEscape)
            .join(',')
        );
      }
    } else if (type === 'complaints') {
      const items = await Complaint.find().sort({ createdAt: -1 }).lean();
      rows.push(['Subject', 'Category', 'Priority', 'Status', 'CreatedAt'].join(','));
      for (const c of items) {
        rows.push(
          [c.subject, c.category, c.priority, c.status, c.createdAt?.toISOString()]
            .map(csvEscape)
            .join(',')
        );
      }
    } else {
      const articles = await Article.find({ deletedAt: null })
        .sort({ updatedAt: -1 })
        .populate('categoryId', 'name')
        .populate('authorId', 'fullName')
        .populate('currentRevisionId', 'headline')
        .lean();
      rows.push(['Headline', 'Slug', 'Category', 'Author', 'Status', 'PublishedAt'].join(','));
      for (const a of articles) {
        rows.push(
          [
            a.currentRevisionId?.headline || a.slug,
            a.slug,
            a.categoryId?.name || '',
            a.authorId?.fullName || '',
            a.status,
            a.publishedAt ? new Date(a.publishedAt).toISOString() : '',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="shabdban-${type}.csv"`);
    return res.send(rows.join('\n'));
  })
);

// Audit Logs
router.get(
  '/audit-logs',
  authorize(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const filter = {};
    if (req.query.action) filter.action = req.query.action;
    if (req.query.entityType) filter.entityType = req.query.entityType;
    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('actorId', 'fullName email role'),
      AuditLog.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

// Site Settings
router.get(
  '/live-news',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_LIVE_NEWS),
  asyncHandler(async (_req, res) => {
    let setting = await SiteSetting.findOne({ key: 'main' });
    if (!setting) setting = await SiteSetting.create({ key: 'main' });
    return sendSuccess(res, { youtubeLiveUrl: setting.youtubeLiveUrl || '' });
  })
);

router.patch(
  '/live-news',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_LIVE_NEWS),
  validate(liveNewsSettingsSchema),
  asyncHandler(async (req, res) => {
    const setting = await SiteSetting.findOneAndUpdate(
      { key: 'main' },
      { $set: { youtubeLiveUrl: req.body.youtubeLiveUrl, updatedBy: req.user._id } },
      { upsert: true, new: true, runValidators: true }
    );
    await recordAuditLog({
      actorId: req.user._id,
      action: 'LIVE_NEWS_SETTINGS_UPDATED',
      entityType: 'SiteSetting',
      entityId: setting._id,
      newState: { youtubeLiveUrl: setting.youtubeLiveUrl },
      ...meta(req),
    });
    return sendSuccess(res, { youtubeLiveUrl: setting.youtubeLiveUrl }, 'लाइव समाचार लिंक सहेजा गया।');
  })
);

router.get(
  '/settings',
  authorize(ROLES.ADMIN),
  asyncHandler(async (_req, res) => {
    let setting = await SiteSetting.findOne({ key: 'main' });
    if (!setting) setting = await SiteSetting.create({ key: 'main' });
    return sendSuccess(res, setting);
  })
);

router.patch(
  '/settings',
  authorize(ROLES.ADMIN),
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const setting = await SiteSetting.findOneAndUpdate(
      { key: 'main' },
      { $set: { ...req.body, updatedBy: req.user._id } },
      { upsert: true, new: true, runValidators: true }
    );
    await recordAuditLog({
      actorId: req.user._id,
      action: 'SITE_SETTINGS_UPDATED',
      entityType: 'SiteSetting',
      entityId: setting._id,
      newState: req.body,
      ...meta(req),
    });
    return sendSuccess(res, setting, 'वेबसाइट सेटिंग्स सहेजी गईं।');
  })
);

export default router;
