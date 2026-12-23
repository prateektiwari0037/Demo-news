import { Router } from 'express';
import crypto from 'crypto';
import { Advertisement, AdEventLog, Category, Location } from '../models/index.js';
import { asyncHandler, sendSuccess } from '../utils/http.js';

const router = Router();

const hashFingerprint = (req) => {
  const ip = req.ip || '0.0.0.0';
  const ua = String(req.headers['user-agent'] || '').slice(0, 120);
  const hourBucket = new Date().toISOString().slice(0, 13);
  return crypto.createHash('sha256').update(`${ip}|${ua}|${hourBucket}`).digest('hex');
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const now = new Date();
    // Auto-activate scheduled & expire past ads
    await Advertisement.updateMany(
      { status: 'SCHEDULED', startDate: { $lte: now }, endDate: { $gte: now } },
      { $set: { status: 'ACTIVE' } }
    );
    await Advertisement.updateMany(
      { status: { $in: ['ACTIVE', 'SCHEDULED'] }, endDate: { $lt: now } },
      { $set: { status: 'EXPIRED' } }
    );

    const filter = {
      status: 'ACTIVE',
      startDate: { $lte: now },
      endDate: { $gte: now },
    };

    if (req.query.placement) filter.placement = String(req.query.placement).toUpperCase();

    if (req.query.categorySlug) {
      const cat = await Category.findOne({ slug: String(req.query.categorySlug).toLowerCase() }).select('_id').lean();
      if (cat) filter.$or = [{ targetCategoryId: cat._id }, { targetCategoryId: null }];
    }

    if (req.query.districtSlug) {
      const dist = await Location.findOne({ slug: String(req.query.districtSlug).toLowerCase() }).select('_id').lean();
      if (dist) filter.targetDistrictId = dist._id;
    }

    const ads = await Advertisement.find(filter)
      .sort({ priority: -1, displayOrder: 1, createdAt: -1 })
      .limit(5)
      .select('title placement adType desktopImageUrl mobileImageUrl destinationUrl altText')
      .lean();

    return sendSuccess(res, ads);
  })
);

router.post(
  '/:id/impression',
  asyncHandler(async (req, res) => {
    const fp = hashFingerprint(req);
    try {
      await AdEventLog.create({
        adId: req.params.id,
        eventType: 'IMPRESSION',
        dedupeKey: `IMP:${req.params.id}:${fp}`,
      });
      await Advertisement.updateOne({ _id: req.params.id }, { $inc: { impressionCount: 1 } });
    } catch {
      // Duplicate within same hour window ignored
    }
    return sendSuccess(res, { recorded: true });
  })
);

router.post(
  '/:id/click',
  asyncHandler(async (req, res) => {
    const fp = hashFingerprint(req);
    try {
      await AdEventLog.create({
        adId: req.params.id,
        eventType: 'CLICK',
        dedupeKey: `CLK:${req.params.id}:${fp}`,
      });
      await Advertisement.updateOne({ _id: req.params.id }, { $inc: { clickCount: 1 } });
    } catch {
      // Duplicate within same hour window ignored
    }
    return sendSuccess(res, { recorded: true });
  })
);

export default router;
