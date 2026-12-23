import { Router } from 'express';
import fs from 'fs';
import { EkVichaar } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { uploadEkVichaarMedia } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { ekVichaarReviewSchema, ekVichaarSchema } from '../validators/schemas.js';
import { storageService } from '../services/storageService.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { parsePagination } from '../utils/strings.js';

const router = Router();

const presentContribution = (item, { includeAuthor = false, includeReviewNote = false } = {}) => ({
  _id: item._id,
  title: item.title,
  thought: item.thought,
  mediaType: item.mediaType,
  mimeType: item.mimeType,
  status: item.status,
  ...(includeReviewNote ? { reviewNote: item.reviewNote } : {}),
  authorName: includeAuthor ? item.userId?.fullName || '' : '',
  createdAt: item.createdAt,
});

const sendPrivateMedia = (res, item) => {
  if (!item.storedFilename) throw notFound('इस विचार के साथ कोई मीडिया नहीं है।');
  const filePath = storageService.resolvePrivateDocumentPath(item.storedFilename);
  if (!fs.existsSync(filePath)) throw notFound('संग्रहीत मीडिया उपलब्ध नहीं है।');
  res.setHeader('Content-Type', item.mimeType);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(filePath);
};

router.get(
  '/ek-vichaar',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 12, 30);
    const filter = { status: 'APPROVED' };
    const [items, total] = await Promise.all([
      EkVichaar.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'fullName')
        .lean(),
      EkVichaar.countDocuments(filter),
    ]);
    return sendPaginated(res, items.map(presentContribution), { page, limit, total });
  })
);

router.get(
  '/ek-vichaar/:id/media',
  asyncHandler(async (req, res) => {
    const item = await EkVichaar.findOne({ _id: req.params.id, status: 'APPROVED' });
    if (!item) throw notFound('प्रकाशित विचार नहीं मिला।');
    return sendPrivateMedia(res, item);
  })
);

router.post(
  '/reader/ek-vichaar',
  authenticate,
  uploadEkVichaarMedia.single('media'),
  validate(ekVichaarSchema),
  asyncHandler(async (req, res) => {
    let savedMedia = null;
    if (req.file) {
      if (
        req.file.mimetype.startsWith('image/') &&
        req.file.size > 5 * 1024 * 1024
      ) {
        throw badRequest('इमेज फ़ाइल 5 MB से छोटी होनी चाहिए।');
      }
      savedMedia = req.file.mimetype.startsWith('image/')
        ? await storageService.savePrivateDocument({
            buffer: req.file.buffer,
            mimeType: req.file.mimetype,
          })
        : await storageService.saveVideo({
            buffer: req.file.buffer,
            mimeType: req.file.mimetype,
          });
    }

    const item = await EkVichaar.create({
      userId: req.user._id,
      title: req.body.title,
      thought: req.body.thought,
      mediaType: req.file?.mimetype.startsWith('image/') ? 'IMAGE' : req.file ? 'VIDEO' : null,
      originalFilename: req.file?.originalname.slice(0, 255) || '',
      storedFilename: savedMedia?.storedFilename || '',
      mimeType: savedMedia?.mimeType || '',
      fileSize: savedMedia?.fileSize || 0,
    });
    return sendSuccess(
      res,
      presentContribution(item),
      'आपका विचार समीक्षा के लिए भेज दिया गया है। स्वीकृति के बाद यह Ek Vichaar पर दिखेगा।',
      201
    );
  })
);

router.get(
  '/reader/ek-vichaar',
  authenticate,
  asyncHandler(async (req, res) => {
    const items = await EkVichaar.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(
      res,
      items.map((item) => presentContribution(item, { includeReviewNote: true }))
    );
  })
);

router.get(
  '/editorial/ek-vichaar',
  authenticate,
  authorize('CO_ADMIN', 'ADMIN'),
  requirePermission('REVIEW_ARTICLES'),
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 20, 50);
    const status = req.query.status || 'PENDING';
    if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      throw badRequest('अमान्य समीक्षा स्थिति।');
    }
    const filter = { status };
    const [items, total] = await Promise.all([
      EkVichaar.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'fullName email')
        .lean(),
      EkVichaar.countDocuments(filter),
    ]);
    return sendPaginated(
      res,
      items.map((item) => ({
        ...presentContribution(item, { includeAuthor: true }),
        authorEmail: item.userId?.email || '',
      })),
      { page, limit, total }
    );
  })
);

router.get(
  '/editorial/ek-vichaar/:id/media',
  authenticate,
  authorize('CO_ADMIN', 'ADMIN'),
  requirePermission('REVIEW_ARTICLES'),
  asyncHandler(async (req, res) => {
    const item = await EkVichaar.findById(req.params.id);
    if (!item) throw notFound('पाठक का विचार नहीं मिला।');
    return sendPrivateMedia(res, item);
  })
);

const reviewContribution = (status) =>
  asyncHandler(async (req, res) => {
    const item = await EkVichaar.findOneAndUpdate(
      { _id: req.params.id, status: 'PENDING' },
      {
        $set: {
          status,
          reviewNote: req.body.reviewNote || '',
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    ).populate('userId', 'fullName');
    if (!item) {
      const exists = await EkVichaar.exists({ _id: req.params.id });
      if (!exists) throw notFound('पाठक का विचार नहीं मिला।');
      throw conflict('यह विचार पहले ही समीक्षा किया जा चुका है।');
    }
    return sendSuccess(
      res,
      presentContribution(item),
      status === 'APPROVED' ? 'विचार स्वीकृत होकर प्रकाशित हो गया।' : 'विचार अस्वीकार कर दिया गया।'
    );
  });

router.post(
  '/editorial/ek-vichaar/:id/approve',
  authenticate,
  authorize('CO_ADMIN', 'ADMIN'),
  requirePermission('REVIEW_ARTICLES'),
  validate(ekVichaarReviewSchema),
  reviewContribution('APPROVED')
);

router.post(
  '/editorial/ek-vichaar/:id/reject',
  authenticate,
  authorize('CO_ADMIN', 'ADMIN'),
  requirePermission('REVIEW_ARTICLES'),
  validate(ekVichaarReviewSchema),
  reviewContribution('REJECTED')
);

export default router;
