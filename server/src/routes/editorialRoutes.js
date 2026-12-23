import { Router } from 'express';
import fs from 'fs';
import { CO_ADMIN_PERMISSIONS, REVIEW_DECISION, ROLES } from '../constants/index.js';
import { ReporterDocument } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { reviewDecisionSchema } from '../validators/schemas.js';
import { articleService } from '../services/articleService.js';
import { reporterService } from '../services/reporterService.js';
import { storageService } from '../services/storageService.js';
import { notFound } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { parsePagination } from '../utils/strings.js';

const router = Router();

router.use(authenticate, authorize(ROLES.CO_ADMIN, ROLES.ADMIN));

const meta = (req) => ({ requestId: req.requestId, ipAddress: req.ip });

router.get(
  '/dashboard',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (_req, res) => {
    const data = await articleService.getEditorialDashboard();
    return sendSuccess(res, data);
  })
);

router.get(
  '/submissions',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 20, 50);
    const { items, total } = await articleService.listEditorialSubmissions({
      status: req.query.status || undefined,
      categoryId: req.query.categoryId || undefined,
      locationId: req.query.locationId || undefined,
      authorId: req.query.authorId || undefined,
      page,
      limit,
    });
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/articles/:id',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const data = await articleService.getEditorialArticleDetail(req.params.id);
    return sendSuccess(res, data);
  })
);

router.post(
  '/articles/:id/start-review',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  asyncHandler(async (req, res) => {
    const article = await articleService.startReview(
      req.user,
      req.params.id,
      meta(req)
    );
    return sendSuccess(res, article, 'समीक्षा शुरू की गई।');
  })
);

router.post(
  '/articles/:id/request-changes',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  validate(reviewDecisionSchema),
  asyncHandler(async (req, res) => {
    const result = await articleService.submitReviewDecision(
      req.user,
      req.params.id,
      REVIEW_DECISION.CHANGES_REQUESTED,
      req.body,
      meta(req)
    );
    return sendSuccess(res, result, 'संशोधन का अनुरोध संवाददाता को भेज दिया गया।');
  })
);

router.post(
  '/articles/:id/verify',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  validate(reviewDecisionSchema),
  asyncHandler(async (req, res) => {
    const result = await articleService.submitReviewDecision(
      req.user,
      req.params.id,
      REVIEW_DECISION.VERIFIED,
      req.body,
      meta(req)
    );
    return sendSuccess(
      res,
      result,
      'समाचार सत्यापित कर प्रकाशन कतार में भेज दिया गया।'
    );
  })
);

router.post(
  '/articles/:id/reject',
  requirePermission(CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES),
  validate(reviewDecisionSchema),
  asyncHandler(async (req, res) => {
    const result = await articleService.submitReviewDecision(
      req.user,
      req.params.id,
      REVIEW_DECISION.REJECTED,
      req.body,
      meta(req)
    );
    return sendSuccess(res, result, 'समाचार अस्वीकार किया गया।');
  })
);

// ---------------- REPORTER APPLICATIONS (CO_ADMIN & ADMIN) ----------------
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
    return sendSuccess(
      res,
      app,
      'संवाददाता सत्यापित एवं सक्रिय कर दिया गया। यह अब आपकी सूची और Admin पैनल में दिखेगा।'
    );
  })
);

router.post(
  '/reporter-applications/:id/reject',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const app = await reporterService.rejectApplication(
      req.params.id,
      req.user,
      req.body?.reason || 'सत्यापन मानदंड पूरे नहीं हुए।',
      meta(req)
    );
    return sendSuccess(res, app, 'संवाददाता आवेदन अस्वीकार कर दिया गया।');
  })
);

// Reporters verified by THIS Co-Admin (Admins can pass ?all=true)
router.get(
  '/verified-reporters',
  requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS),
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 50, 100);
    const approvedBy =
      req.user.role === ROLES.ADMIN && req.query.all === 'true'
        ? null
        : req.user._id;
    const { items, total } = await reporterService.listVerifiedReporters({
      approvedBy,
      page,
      limit,
    });
    return sendPaginated(res, items, { page, limit, total });
  })
);

// Serve private reporter verification documents strictly to CO_ADMIN & ADMIN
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

export default router;
