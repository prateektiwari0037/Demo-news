import { Router } from 'express';
import {
  Article,
  Bookmark,
  Complaint,
  Notification,
  ReporterDocument,
  User,
} from '../models/index.js';
import { ARTICLE_STATUS } from '../constants/index.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadPrivateDocument } from '../middleware/upload.js';
import {
  complaintSchema,
  reporterApplicationSchema,
  updateProfileSchema,
  newsPreferencesSchema,
} from '../validators/schemas.js';
import { reporterService } from '../services/reporterService.js';
import { newsPreferencesService } from '../services/newsPreferencesService.js';
import { storageService } from '../services/storageService.js';
import { badRequest, notFound } from '../utils/errors.js';
import { asyncHandler, sendSuccess } from '../utils/http.js';

const router = Router();

router.put('/reader/news-preferences', authenticate, validate(newsPreferencesSchema), asyncHandler(async (req, res) => {
  const user = await newsPreferencesService.save(req.user._id, req.body);
  return sendSuccess(res, user, 'Your news preferences have been saved.');
}));

// Reader profile
router.get(
  '/reader/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);
    return sendSuccess(res, user);
  })
);

router.patch(
  '/reader/profile',
  authenticate,
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const updates = {};
    if (req.body.fullName !== undefined) updates.fullName = req.body.fullName;
    if (req.body.phone !== undefined) updates.phone = req.body.phone;
    if (req.body.bio !== undefined) updates.bio = req.body.bio;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    return sendSuccess(res, user, 'प्रोफ़ाइल अपडेट की गई।');
  })
);

// Bookmarks
router.get(
  '/reader/bookmarks',
  authenticate,
  asyncHandler(async (req, res) => {
    const bookmarks = await Bookmark.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'articleId',
        match: { status: ARTICLE_STATUS.PUBLISHED },
        populate: [
          { path: 'categoryId', select: 'name nameHindi slug' },
          {
            path: 'publishedRevisionId',
            select: 'headline summary featuredImageId',
            populate: { path: 'featuredImageId', select: 'thumbnailUrl publicUrl altText' },
          },
        ],
      });

    const items = bookmarks
      .filter((b) => b.articleId && b.articleId.publishedRevisionId)
      .map((b) => ({
        _id: b._id,
        savedAt: b.createdAt,
        article: {
          _id: b.articleId._id,
          slug: b.articleId.slug,
          publishedAt: b.articleId.publishedAt,
          category: b.articleId.categoryId,
          headline: b.articleId.publishedRevisionId.headline,
          summary: b.articleId.publishedRevisionId.summary,
          featuredImage: b.articleId.publishedRevisionId.featuredImageId,
        },
      }));

    return sendSuccess(res, items);
  })
);

router.post(
  '/reader/bookmarks/:articleId',
  authenticate,
  asyncHandler(async (req, res) => {
    const article = await Article.findOne({
      _id: req.params.articleId,
      status: ARTICLE_STATUS.PUBLISHED,
    });
    if (!article) throw notFound('प्रकाशित समाचार नहीं मिला।');

    const bookmark = await Bookmark.findOneAndUpdate(
      { userId: req.user._id, articleId: article._id },
      { $setOnInsert: { userId: req.user._id, articleId: article._id } },
      { upsert: true, new: true }
    );
    return sendSuccess(res, bookmark, 'समाचार सहेजा गया।', 201);
  })
);

router.delete(
  '/reader/bookmarks/:articleId',
  authenticate,
  asyncHandler(async (req, res) => {
    await Bookmark.deleteOne({
      userId: req.user._id,
      articleId: req.params.articleId,
    });
    return sendSuccess(res, { removed: true }, 'बुकमार्क हटाया गया।');
  })
);

// Complaints (also allows unauthenticated public grievance reports)
router.post(
  '/reader/complaints',
  optionalAuth,
  validate(complaintSchema),
  asyncHandler(async (req, res) => {
    const complaint = await Complaint.create({
      userId: req.user?._id || null,
      articleId: req.body.articleId || null,
      reporterName: req.body.reporterName || req.user?.fullName || '',
      reporterEmail: req.body.reporterEmail || req.user?.email || '',
      category: req.body.category,
      subject: req.body.subject,
      description: req.body.description,
    });
    return sendSuccess(
      res,
      complaint,
      'आपकी शिकायत दर्ज कर ली गई है। संपादकीय टीम इसकी समीक्षा करेगी।',
      201
    );
  })
);

router.get(
  '/reader/complaints',
  authenticate,
  asyncHandler(async (req, res) => {
    const items = await Complaint.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .populate('articleId', 'slug');
    return sendSuccess(res, items);
  })
);

// Notifications are served via engagementRoutes.js (with pagination, unread count, delete & prefs)

// Reporter application private document upload
router.post(
  '/reporter-applications/documents',
  authenticate,
  uploadPrivateDocument.single('document'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('दस्तावेज़ फ़ाइल आवश्यक है।');
    const saved = await storageService.savePrivateDocument({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });
    const doc = await ReporterDocument.create({
      userId: req.user._id,
      documentType: [
        'PROFILE_PHOTO',
        'AADHAAR_CARD',
        'PAN_CARD',
        'EDUCATION_PROOF',
        'ID_PROOF',
        'PRESS_CARD',
        'PORTFOLIO',
        'OTHER',
      ].includes(req.body.documentType)
        ? req.body.documentType
        : 'OTHER',
      originalFilename: req.file.originalname.slice(0, 255),
      storedFilename: saved.storedFilename,
      mimeType: req.file.mimetype,
      fileSize: saved.fileSize,
      storagePath: saved.storagePath,
    });
    return sendSuccess(
      res,
      {
        _id: doc._id,
        originalFilename: doc.originalFilename,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        documentType: doc.documentType,
      },
      'दस्तावेज़ सुरक्षित रूप से अपलोड किया गया।',
      201
    );
  })
);

// Reporter applications
router.post(
  '/reporter-applications',
  authenticate,
  validate(reporterApplicationSchema),
  asyncHandler(async (req, res) => {
    const app = await reporterService.submitApplication(req.user, req.body, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(
      res,
      app,
      'संवाददाता आवेदन सफलतापूर्वक जमा किया गया।',
      201
    );
  })
);

router.get(
  '/reporter-applications/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const app = await reporterService.getMyApplication(req.user._id);
    return sendSuccess(res, app);
  })
);

export default router;
