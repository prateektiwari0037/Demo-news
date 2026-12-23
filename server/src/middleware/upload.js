import multer from 'multer';
import { env } from '../config/env.js';
import { badRequest } from '../utils/errors.js';

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const uploadPublicImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxImageSizeMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      return cb(badRequest('केवल JPEG, PNG, या WebP इमेज स्वीकार्य हैं।'));
    }
    return cb(null, true);
  },
});

export const uploadPublicImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxImageSizeMb * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      return cb(badRequest('केवल JPEG, PNG, या WebP इमेज स्वीकार्य हैं।'));
    }
    return cb(null, true);
  },
});

export const uploadPrivateDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxDocumentSizeMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!DOCUMENT_MIMES.has(file.mimetype)) {
      return cb(badRequest('केवल PDF, JPEG, PNG, या WebP दस्तावेज़ स्वीकार्य हैं।'));
    }
    return cb(null, true);
  },
});

const EK_VICHAAR_MEDIA_MIMES = new Set([
  ...IMAGE_MIMES,
  'video/mp4',
  'video/webm',
]);

const REEL_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

export const uploadEkVichaarMedia = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxEkVichaarMediaSizeMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!EK_VICHAAR_MEDIA_MIMES.has(file.mimetype)) {
      return cb(badRequest('केवल JPEG, PNG, WebP, MP4 या WebM मीडिया स्वीकार्य है।'));
    }
    return cb(null, true);
  },
});

const reelVideoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxReelVideoSizeMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!REEL_VIDEO_MIMES.has(file.mimetype)) {
      return cb(badRequest('केवल MP4 या WebM वीडियो स्वीकार्य हैं।'));
    }
    return cb(null, true);
  },
}).single('video');

export const uploadReelVideo = (req, res, next) => {
  reelVideoUpload(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return next(
        badRequest(
          `रील वीडियो की अधिकतम सीमा ${env.maxReelVideoSizeMb} MB है।`,
          null,
          'FILE_TOO_LARGE'
        )
      );
    }
    return next(error);
  });
};
