import { Router } from 'express';
import crypto from 'crypto';
import { ROLES, MEDIA_VISIBILITY } from '../constants/index.js';
import { MediaAsset } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadPublicImage, uploadPublicImages } from '../middleware/upload.js';
import {
  articleDraftSchema,
  articleUpdateSchema,
} from '../validators/schemas.js';
import { articleService } from '../services/articleService.js';
import { storageService } from '../services/storageService.js';
import { badRequest } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { parsePagination } from '../utils/strings.js';

const router = Router();

router.use(authenticate, authorize(ROLES.REPORTER, ROLES.ADMIN));

const meta = (req) => ({ requestId: req.requestId, ipAddress: req.ip });

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const data = await articleService.getReporterDashboard(req.user._id);
    return sendSuccess(res, data);
  })
);

router.post(
  '/articles',
  validate(articleDraftSchema),
  asyncHandler(async (req, res) => {
    const result = await articleService.createDraft(req.user, req.body, meta(req));
    return sendSuccess(res, result, 'ड्राफ्ट सुरक्षित किया गया।', 201);
  })
);

router.get(
  '/articles',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, 20, 50);
    const { items, total } = await articleService.listReporterArticles(
      req.user._id,
      { status: req.query.status || undefined, page, limit }
    );
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.get(
  '/articles/:id',
  asyncHandler(async (req, res) => {
    const data = await articleService.getReporterArticle(req.user, req.params.id);
    return sendSuccess(res, data);
  })
);

router.patch(
  '/articles/:id',
  validate(articleUpdateSchema),
  asyncHandler(async (req, res) => {
    const result = await articleService.updateDraft(
      req.user,
      req.params.id,
      req.body,
      meta(req)
    );
    return sendSuccess(res, result, 'ड्राफ्ट अपडेट किया गया।');
  })
);

router.delete(
  '/articles/:id',
  asyncHandler(async (req, res) => {
    const result = await articleService.deleteDraft(
      req.user,
      req.params.id,
      meta(req)
    );
    return sendSuccess(res, result, 'ड्राफ्ट हटाया गया।');
  })
);

router.post(
  '/articles/:id/submit',
  asyncHandler(async (req, res) => {
    const article = await articleService.submitArticle(
      req.user,
      req.params.id,
      meta(req)
    );
    return sendSuccess(
      res,
      article,
      'समाचार संपादकीय सत्यापन के लिए जमा कर दिया गया।'
    );
  })
);

router.get(
  '/articles/:id/feedback',
  asyncHandler(async (req, res) => {
    const data = await articleService.getReporterArticle(req.user, req.params.id);
    return sendSuccess(res, data.reviews);
  })
);

router.post(
  '/media/upload',
  uploadPublicImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('इमेज फ़ाइल आवश्यक है।');
    const saved = await storageService.savePublicImage({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });

    const asset = await MediaAsset.create({
      uploadedBy: req.user._id,
      originalFilename: req.file.originalname.slice(0, 255),
      storedFilename: saved.storedFilename,
      thumbnailFilename: saved.thumbnailFilename,
      mimeType: saved.mimeType,
      fileSize: saved.fileSize,
      width: saved.width,
      height: saved.height,
      storagePath: saved.storagePath,
      publicUrl: saved.publicUrl,
      thumbnailUrl: saved.thumbnailUrl,
      visibility: MEDIA_VISIBILITY.PUBLIC,
      altText: String(req.body.altText || '').slice(0, 250),
      caption: String(req.body.caption || '').slice(0, 400),
      credit: String(req.body.credit || '').slice(0, 150),
    });

    return sendSuccess(res, asset, 'इमेज सफलतापूर्वक अपलोड हुई।', 201);
  })
);

router.post(
  '/media/upload/multiple',
  uploadPublicImages.array('images', 10),
  asyncHandler(async (req, res) => {
    if (!req.files?.length) throw badRequest('कम से कम एक इमेज फ़ाइल आवश्यक है।');

    const assets = [];
    for (const file of req.files) {
      const saved = await storageService.savePublicImage({
        buffer: file.buffer,
        mimeType: file.mimetype,
      });
      const checksum = crypto.createHash('sha256').update(file.buffer).digest('hex');
      assets.push(await MediaAsset.create({
        uploadedBy: req.user._id,
        originalFilename: file.originalname.slice(0, 255),
        storedFilename: saved.storedFilename,
        thumbnailFilename: saved.thumbnailFilename,
        mimeType: saved.mimeType,
        mediaType: 'IMAGE',
        fileSize: saved.fileSize,
        width: saved.width,
        height: saved.height,
        storagePath: saved.storagePath,
        publicUrl: saved.publicUrl,
        thumbnailUrl: saved.thumbnailUrl,
        visibility: MEDIA_VISIBILITY.PUBLIC,
        altText: String(req.body.altText || '').slice(0, 250),
        caption: String(req.body.caption || '').slice(0, 400),
        credit: String(req.body.credit || '').slice(0, 150),
        checksum,
        processingStatus: 'READY',
      }));
    }

    return sendSuccess(res, assets, 'सभी इमेज अपलोड एवं 450 KB से कम ऑप्टिमाइज़ हो गईं।', 201);
  })
);

export default router;
