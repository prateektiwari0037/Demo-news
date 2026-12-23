import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { badRequest } from '../utils/errors.js';

const ensureDir = async (dir) => {
  await fs.mkdir(dir, { recursive: true });
};

const safeResolve = (baseDir, filename) => {
  const safeName = path.basename(filename);
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(path.resolve(baseDir))) {
    throw badRequest('Invalid file path');
  }
  return resolved;
};

const IMAGE_SIGNATURES = {
  jpeg: (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  png: (buf) =>
    buf.length > 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47,
  webp: (buf) =>
    buf.length > 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP',
};

const PDF_SIGNATURE = (buf) =>
  buf.length > 4 && buf.toString('ascii', 0, 4) === '%PDF';

const isValidVideo = (buffer, mimeType) => {
  const isMp4 =
    buffer.length > 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
  const isWebm =
    buffer.length > 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3;

  return (
    (mimeType === 'video/mp4' && isMp4) ||
    (mimeType === 'video/webm' && isWebm)
  );
};

const MAX_PUBLIC_IMAGE_SIZE = 450 * 1024;

const compressPublicImage = async (buffer, width) => {
  let quality = 82;
  let resizeWidth = width;

  while (quality >= 48) {
    const output = await sharp(buffer)
      .rotate()
      .resize({ width: resizeWidth, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });

    if (output.data.length <= MAX_PUBLIC_IMAGE_SIZE) return output;
    quality -= 8;
  }

  resizeWidth = Math.max(320, Math.floor(resizeWidth * 0.75));
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const output = await sharp(buffer)
      .rotate()
      .resize({ width: resizeWidth, withoutEnlargement: true })
      .webp({ quality: 36 })
      .toBuffer({ resolveWithObject: true });
    if (output.data.length <= MAX_PUBLIC_IMAGE_SIZE) return output;
    resizeWidth = Math.max(320, Math.floor(resizeWidth * 0.75));
  }

  throw badRequest('इमेज को 450 KB से कम आकार में संपीड़ित नहीं किया जा सका।');
};

export const validateImageSignature = (buffer, mimeType) => {
  if (mimeType === 'image/jpeg' && IMAGE_SIGNATURES.jpeg(buffer)) return true;
  if (mimeType === 'image/png' && IMAGE_SIGNATURES.png(buffer)) return true;
  if (mimeType === 'image/webp' && IMAGE_SIGNATURES.webp(buffer)) return true;
  return false;
};

export const validateDocumentSignature = (buffer, mimeType) => {
  if (mimeType === 'application/pdf') return PDF_SIGNATURE(buffer);
  return validateImageSignature(buffer, mimeType);
};

/**
 * Storage service abstraction supporting local filesystem initially
 * and cleanly replaceable with S3/Cloudinary in future phases.
 */
export const storageService = {
  async savePublicImage({ buffer, mimeType }) {
    if (!validateImageSignature(buffer, mimeType)) {
      throw badRequest('अमान्य इमेज फ़ाइल सिग्नेचर। केवल JPEG, PNG, WebP स्वीकार्य हैं।');
    }
    await ensureDir(env.mediaStoragePath);

    const id = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}`;
    const storedFilename = `${id}.webp`;
    const thumbnailFilename = `${id}-thumb.webp`;
    const fullPath = safeResolve(env.mediaStoragePath, storedFilename);
    const thumbPath = safeResolve(env.mediaStoragePath, thumbnailFilename);

    // Strip metadata (EXIF/GPS) and ensure every published image stays under 450 KB.
    const processed = await compressPublicImage(buffer, 1600);

    await fs.writeFile(fullPath, processed.data);

    await sharp(buffer)
      .rotate()
      .resize({ width: 640, height: 380, fit: 'cover' })
      .webp({ quality: 76 })
      .toFile(thumbPath);

    return {
      storedFilename,
      thumbnailFilename,
      storagePath: storedFilename,
      mimeType: 'image/webp',
      fileSize: processed.data.length,
      width: processed.info.width,
      height: processed.info.height,
      publicUrl: `/media/${storedFilename}`,
      thumbnailUrl: `/media/${thumbnailFilename}`,
    };
  },

  async savePrivateDocument({ buffer, mimeType }) {
    if (!validateDocumentSignature(buffer, mimeType)) {
      throw badRequest('अमान्य दस्तावेज़ फ़ाइल। केवल PDF, JPEG, PNG, WebP स्वीकार्य हैं।');
    }
    await ensureDir(env.privateStoragePath);

    const extMap = {
      'application/pdf': '.pdf',
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };
    const ext = extMap[mimeType];
    if (!ext) {
      throw badRequest('असमर्थित फ़ाइल प्रकार।');
    }

    const storedFilename = `doc-${Date.now()}-${crypto.randomBytes(16).toString('hex')}${ext}`;
    const fullPath = safeResolve(env.privateStoragePath, storedFilename);

    let finalBuffer = buffer;
    if (mimeType.startsWith('image/')) {
      // Strip EXIF metadata for privacy
      finalBuffer = await sharp(buffer).rotate().toBuffer();
    }

    await fs.writeFile(fullPath, finalBuffer);

    return {
      storedFilename,
      storagePath: storedFilename,
      fileSize: finalBuffer.length,
    };
  },

  resolvePrivateDocumentPath(storedFilename) {
    return safeResolve(env.privateStoragePath, storedFilename);
  },

  async saveVideo({ buffer, mimeType }) {
    if (!isValidVideo(buffer, mimeType)) {
      throw badRequest('अमान्य वीडियो फ़ाइल। केवल MP4 या WebM स्वीकार्य हैं।');
    }

    await ensureDir(env.privateStoragePath);
    const ext = mimeType === 'video/webm' ? '.webm' : '.mp4';
    const storedFilename = `vid-${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
    const fullPath = safeResolve(env.privateStoragePath, storedFilename);
    await fs.writeFile(fullPath, buffer);
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    return {
      storedFilename,
      storagePath: storedFilename,
      fileSize: buffer.length,
      checksum,
      mimeType,
    };
  },

  async savePublicVideo({ buffer, mimeType }) {
    if (!isValidVideo(buffer, mimeType)) {
      throw badRequest('अमान्य वीडियो फ़ाइल। केवल MP4 या WebM स्वीकार्य हैं।');
    }

    await ensureDir(env.mediaStoragePath);
    const ext = mimeType === 'video/webm' ? '.webm' : '.mp4';
    const storedFilename = `reel-${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
    const fullPath = safeResolve(env.mediaStoragePath, storedFilename);
    await fs.writeFile(fullPath, buffer, { flag: 'wx' });
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    return {
      storedFilename,
      storagePath: storedFilename,
      publicUrl: `/media/${storedFilename}`,
      fileSize: buffer.length,
      checksum,
      mimeType,
    };
  },

  resolvePublicMediaPath(storedFilename) {
    return safeResolve(env.mediaStoragePath, storedFilename);
  },

  async deletePublicVideo(storedFilename) {
    if (!storedFilename) return;
    try {
      await fs.unlink(safeResolve(env.mediaStoragePath, storedFilename));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  },

  async deletePublicImage(storedFilename, thumbnailFilename) {
    try {
      if (storedFilename) {
        await fs.unlink(safeResolve(env.mediaStoragePath, storedFilename));
      }
      if (thumbnailFilename) {
        await fs.unlink(safeResolve(env.mediaStoragePath, thumbnailFilename));
      }
    } catch {
      // File may already be missing
    }
  },
};
