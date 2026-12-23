import { Router } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import {
  Advertiser,
  Advertisement,
  AdvertisementCampaign,
  Article,
  BusinessExpense,
  FinancialSetting,
  Invoice,
  ManualPayment,
  Notification,
  PayoutRequest,
  ReporterEarning,
  ReporterEarningRule,
  ReporterFinancialLedger,
  ReporterProfile,
  SponsoredContent,
  User,
} from '../models/index.js';
import { ARTICLE_STATUS, CO_ADMIN_PERMISSIONS, ROLES } from '../constants/index.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { recordAuditLog } from '../services/auditService.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { asyncHandler, sendPaginated, sendSuccess } from '../utils/http.js';
import { parsePagination } from '../utils/strings.js';

const router = Router();
router.use(authenticate, requirePermission(CO_ADMIN_PERMISSIONS.MANAGE_ADS_FINANCE));

const financeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
router.use(financeLimiter);

const makeCode = (prefix) =>
  `${prefix}-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const getSettingsDoc = async () => {
  let doc = await FinancialSetting.findOne({ key: 'main' });
  if (!doc) doc = await FinancialSetting.create({ key: 'main' });
  return doc;
};

const syncAdScheduleStatuses = async () => {
  const now = new Date();
  await Advertisement.updateMany(
    { status: 'SCHEDULED', startDate: { $lte: now }, endDate: { $gte: now } },
    { $set: { status: 'ACTIVE' } }
  );
  await Advertisement.updateMany(
    { status: { $in: ['ACTIVE', 'SCHEDULED'] }, endDate: { $lt: now } },
    { $set: { status: 'EXPIRED' } }
  );
};

const recomputeCampaignAndInvoice = async (campaignId, invoiceId) => {
  if (campaignId) {
    const campaign = await AdvertisementCampaign.findById(campaignId);
    if (campaign) {
      const agg = await ManualPayment.aggregate([
        { $match: { campaignId: campaign._id, verificationStatus: 'VERIFIED' } },
        { $group: { _id: null, total: { $sum: '$amountReceivedPaise' } } },
      ]);
      const received = Math.max(0, agg[0]?.total || 0);
      campaign.receivedPaise = received;
      campaign.outstandingPaise = Math.max(0, campaign.payableAmountPaise - received);
      campaign.paymentStatus =
        received <= 0
          ? 'UNPAID'
          : received >= campaign.payableAmountPaise
          ? 'PAID'
          : 'PARTIALLY_PAID';
      await campaign.save();
    }
  }
  if (invoiceId) {
    const invoice = await Invoice.findById(invoiceId);
    if (invoice && invoice.status !== 'CANCELLED') {
      const agg = await ManualPayment.aggregate([
        { $match: { invoiceId: invoice._id, verificationStatus: 'VERIFIED' } },
        { $group: { _id: null, total: { $sum: '$amountReceivedPaise' } } },
      ]);
      const paid = Math.max(0, agg[0]?.total || 0);
      invoice.verifiedPaidPaise = paid;
      invoice.outstandingPaise = Math.max(0, invoice.totalPayablePaise - paid);
      invoice.paymentStatus =
        paid <= 0
          ? 'UNPAID'
          : paid >= invoice.totalPayablePaise
          ? 'PAID'
          : 'PARTIALLY_PAID';
      await invoice.save();
    }
  }
};

// =========================================================================
// 1. FINANCIAL OVERVIEW & REPORTS
// =========================================================================
router.get(
  '/reporters',
  asyncHandler(async (_req, res) => {
    const reporters = await ReporterProfile.find({})
      .select('userId displayName')
      .populate('userId', 'fullName')
      .lean();
    return sendSuccess(res, reporters);
  })
);

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    await syncAdScheduleStatuses();
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [
      verifiedRevAgg,
      monthlyRevAgg,
      revByCatAgg,
      outstandingAgg,
      earningsAgg,
      payoutsAgg,
      expensesAgg,
      activeCampaigns,
      pendingVerifications,
      pendingPayouts,
      activeAds,
    ] = await Promise.all([
      ManualPayment.aggregate([
        { $match: { verificationStatus: 'VERIFIED' } },
        { $group: { _id: null, total: { $sum: '$amountReceivedPaise' } } },
      ]),
      ManualPayment.aggregate([
        { $match: { verificationStatus: 'VERIFIED', paymentDate: { $gte: monthStart } } },
        { $group: { _id: null, total: { $sum: '$amountReceivedPaise' } } },
      ]),
      ManualPayment.aggregate([
        { $match: { verificationStatus: 'VERIFIED' } },
        { $group: { _id: '$category', total: { $sum: '$amountReceivedPaise' } } },
      ]),
      AdvertisementCampaign.aggregate([
        { $match: { campaignStatus: { $ne: 'CANCELLED' } } },
        { $group: { _id: null, total: { $sum: '$outstandingPaise' } } },
      ]),
      ReporterEarning.aggregate([
        { $group: { _id: '$status', total: { $sum: '$amountPaise' } } },
      ]),
      PayoutRequest.aggregate([
        { $group: { _id: '$status', total: { $sum: '$requestedPaise' } } },
      ]),
      BusinessExpense.aggregate([
        { $match: { approvalStatus: 'APPROVED' } },
        { $group: { _id: null, total: { $sum: '$amountPaise' } } },
      ]),
      AdvertisementCampaign.countDocuments({ campaignStatus: 'ACTIVE' }),
      ManualPayment.countDocuments({ verificationStatus: 'PENDING_VERIFICATION' }),
      PayoutRequest.countDocuments({ status: { $in: ['REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING'] } }),
      Advertisement.countDocuments({ status: 'ACTIVE' }),
    ]);

    const totalVerifiedRevenuePaise = verifiedRevAgg[0]?.total || 0;
    const monthlyRevenuePaise = monthlyRevAgg[0]?.total || 0;
    const catMap = Object.fromEntries(revByCatAgg.map((r) => [r._id, r.total]));
    const earnMap = Object.fromEntries(earningsAgg.map((r) => [r._id, r.total]));
    const payoutMap = Object.fromEntries(payoutsAgg.map((r) => [r._id, r.total]));
    const totalExpensesPaise = expensesAgg[0]?.total || 0;
    const completedPayoutsPaise = payoutMap.PAID || 0;

    return sendSuccess(res, {
      totalVerifiedRevenuePaise,
      monthlyRevenuePaise,
      adRevenuePaise: catMap.ADVERTISEMENT || 0,
      sponsoredRevenuePaise: catMap.SPONSORED_NEWS || 0,
      otherIncomePaise: catMap.OTHER_INCOME || 0,
      outstandingReceivablesPaise: outstandingAgg[0]?.total || 0,
      totalReporterEarningsPaise: (earnMap.APPROVED || 0) + (earnMap.PAID || 0) + (earnMap.PENDING || 0),
      pendingReporterLiabilitiesPaise: earnMap.APPROVED || 0,
      completedPayoutsPaise,
      totalExpensesPaise,
      netCashFlowPaise: totalVerifiedRevenuePaise - totalExpensesPaise,
      activeCampaigns,
      activeAds,
      pendingVerifications,
      pendingPayouts,
    });
  })
);

// =========================================================================
// 2. ADVERTISERS
// =========================================================================
router.get(
  '/advertisers',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.q) {
      filter.$or = [
        { businessName: { $regex: req.query.q, $options: 'i' } },
        { contactPerson: { $regex: req.query.q, $options: 'i' } },
        { advertiserCode: { $regex: req.query.q, $options: 'i' } },
      ];
    }
    const items = await Advertiser.find(filter).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/advertisers',
  asyncHandler(async (req, res) => {
    if (!req.body?.businessName) throw badRequest('व्यापार/विज्ञापनदाता का नाम आवश्यक है।');
    const doc = await Advertiser.create({
      advertiserCode: makeCode('SB-ADV'),
      businessName: String(req.body.businessName).trim(),
      contactPerson: String(req.body.contactPerson || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      phone: String(req.body.phone || '').trim(),
      address: String(req.body.address || '').trim(),
      gstin: String(req.body.gstin || '').trim().toUpperCase(),
      businessCategory: String(req.body.businessCategory || '').trim(),
      notes: String(req.body.notes || ''),
      createdBy: req.user._id,
    });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'ADVERTISER_CREATED',
      entityType: 'Advertiser',
      entityId: doc._id,
      newState: { advertiserCode: doc.advertiserCode, businessName: doc.businessName },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, doc, 'विज्ञापनदाता पंजीकृत किया गया।', 201);
  })
);

router.patch(
  '/advertisers/:id',
  asyncHandler(async (req, res) => {
    const allowed = ['businessName', 'contactPerson', 'email', 'phone', 'address', 'gstin', 'businessCategory', 'status', 'notes'];
    const update = {};
    for (const k of allowed) {
      if (req.body?.[k] !== undefined) update[k] = req.body[k];
    }
    const doc = await Advertiser.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!doc) throw notFound('विज्ञापनदाता नहीं मिला।');
    return sendSuccess(res, doc, 'विज्ञापनदाता अपडेट किया गया।');
  })
);

// =========================================================================
// 3. CAMPAIGNS
// =========================================================================
router.get(
  '/campaigns',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.advertiserId) filter.advertiserId = req.query.advertiserId;
    if (req.query.status) filter.campaignStatus = req.query.status;
    const items = await AdvertisementCampaign.find(filter)
      .sort({ createdAt: -1 })
      .populate('advertiserId', 'advertiserCode businessName')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/campaigns',
  asyncHandler(async (req, res) => {
    const { advertiserId, name, agreedAmountPaise, discountPaise = 0, taxPaise = 0, startDate, endDate } = req.body || {};
    if (!advertiserId || !name || agreedAmountPaise === undefined || !startDate || !endDate) {
      throw badRequest('अभियान का नाम, विज्ञापनदाता, राशि और तिथियां आवश्यक हैं।');
    }
    const agreed = Math.max(0, Math.round(Number(agreedAmountPaise)));
    const discount = Math.max(0, Math.round(Number(discountPaise)));
    const tax = Math.max(0, Math.round(Number(taxPaise)));
    const payable = Math.max(0, agreed - discount + tax);

    const doc = await AdvertisementCampaign.create({
      campaignCode: makeCode('SB-CMP'),
      name: String(name).trim(),
      advertiserId,
      adType: req.body.adType || 'HOMEPAGE_BANNER',
      placement: req.body.placement || 'SIDEBAR',
      billingCycle: req.body.billingCycle || 'MONTHLY',
      targetCategoryId: req.body.targetCategoryId || null,
      targetStateId: req.body.targetStateId || null,
      targetDistrictId: req.body.targetDistrictId || null,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      agreedAmountPaise: agreed,
      discountPaise: discount,
      taxPaise: tax,
      payableAmountPaise: payable,
      receivedPaise: 0,
      outstandingPaise: payable,
      campaignStatus: req.body.campaignStatus || 'ACTIVE',
      remarks: String(req.body.remarks || ''),
      createdBy: req.user._id,
    });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'CAMPAIGN_CREATED',
      entityType: 'AdvertisementCampaign',
      entityId: doc._id,
      newState: { campaignCode: doc.campaignCode, payableAmountPaise: payable },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, doc, 'विज्ञापन अभियान बनाया गया।', 201);
  })
);

router.patch(
  '/campaigns/:id',
  asyncHandler(async (req, res) => {
    const allowed = ['campaignStatus', 'endDate', 'remarks'];
    const update = {};
    for (const k of allowed) {
      if (req.body?.[k] !== undefined) update[k] = req.body[k];
    }
    const doc = await AdvertisementCampaign.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!doc) throw notFound('अभियान नहीं मिला।');
    return sendSuccess(res, doc, 'अभियान अपडेट किया गया।');
  })
);

// =========================================================================
// 4. ADVERTISEMENTS
// =========================================================================
router.get(
  '/ads',
  asyncHandler(async (req, res) => {
    await syncAdScheduleStatuses();
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.placement) filter.placement = req.query.placement;
    const items = await Advertisement.find(filter)
      .sort({ priority: -1, createdAt: -1 })
      .populate('advertiserId', 'businessName advertiserCode')
      .populate('campaignId', 'name campaignCode')
      .populate('targetCategoryId', 'nameHindi slug')
      .populate('targetDistrictId', 'nameHindi slug')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/ads',
  asyncHandler(async (req, res) => {
    const { title, advertiserId, placement, destinationUrl, startDate, endDate } = req.body || {};
    if (!title || !advertiserId || !placement || !destinationUrl || !startDate || !endDate) {
      throw badRequest('शीर्षक, विज्ञापनदाता, स्थान, गंतव्य URL और तिथियां आवश्यक हैं।');
    }
    const sDate = new Date(startDate);
    const eDate = new Date(endDate);
    if (typeof endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
      eDate.setHours(23, 59, 59, 999);
    }
    const now = new Date();
    let initialStatus = req.body.status || 'PENDING_APPROVAL';
    if (initialStatus === 'ACTIVE' && sDate > now) initialStatus = 'SCHEDULED';

    const doc = await Advertisement.create({
      title: String(title).trim(),
      advertiserId,
      campaignId: req.body.campaignId || null,
      adType: req.body.adType || 'SIDEBAR',
      placement,
      desktopImageUrl: req.body.desktopImageUrl || '',
      mobileImageUrl: req.body.mobileImageUrl || '',
      destinationUrl: String(destinationUrl).trim(),
      altText: req.body.altText || title,
      priority: Number(req.body.priority) || 10,
      startDate: sDate,
      endDate: eDate,
      targetCategoryId: req.body.targetCategoryId || null,
      targetStateId: req.body.targetStateId || null,
      targetDistrictId: req.body.targetDistrictId || null,
      pricingPaise: Math.max(0, Math.round(Number(req.body.pricingPaise) || 0)),
      status: initialStatus,
      createdBy: req.user._id,
      approvedBy: initialStatus === 'ACTIVE' || initialStatus === 'SCHEDULED' ? req.user._id : null,
    });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'AD_CREATED',
      entityType: 'Advertisement',
      entityId: doc._id,
      newState: { title: doc.title, status: doc.status, placement: doc.placement },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, doc, 'विज्ञापन सहेजा गया।', 201);
  })
);

router.patch(
  '/ads/:id/status',
  asyncHandler(async (req, res) => {
    const ad = await Advertisement.findById(req.params.id);
    if (!ad) throw notFound('विज्ञापन नहीं मिला।');
    const next = req.body?.status;
    if (!['DRAFT', 'PENDING_APPROVAL', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'REJECTED', 'ARCHIVED'].includes(next)) {
      throw badRequest('अमान्य विज्ञापन स्थिति।');
    }
    ad.status = next === 'ACTIVE' && ad.startDate > new Date() ? 'SCHEDULED' : next;
    if (['ACTIVE', 'SCHEDULED'].includes(ad.status)) ad.approvedBy = req.user._id;
    await ad.save();
    await recordAuditLog({
      actorId: req.user._id,
      action: 'AD_STATUS_UPDATED',
      entityType: 'Advertisement',
      entityId: ad._id,
      newState: { status: ad.status },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, ad, 'विज्ञापन स्थिति अपडेट की गई।');
  })
);

// =========================================================================
// 5. SPONSORED CONTENT
// =========================================================================
router.get(
  '/sponsored',
  asyncHandler(async (_req, res) => {
    const items = await SponsoredContent.find()
      .sort({ createdAt: -1 })
      .populate('advertiserId', 'businessName advertiserCode')
      .populate('articleId', 'slug status')
      .populate('campaignId', 'name campaignCode')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/sponsored',
  asyncHandler(async (req, res) => {
    const { articleId, advertiserId, sponsorshipAmountPaise = 0 } = req.body || {};
    if (!articleId || !advertiserId) throw badRequest('समाचार और विज्ञापनदाता चुनें।');
    const article = await Article.findById(articleId);
    if (!article) throw notFound('समाचार नहीं मिला।');

    const doc = await SponsoredContent.findOneAndUpdate(
      { articleId },
      {
        $set: {
          advertiserId,
          campaignId: req.body.campaignId || null,
          invoiceId: req.body.invoiceId || null,
          sponsorshipAmountPaise: Math.max(0, Math.round(Number(sponsorshipAmountPaise))),
          paymentStatus: req.body.paymentStatus || 'UNPAID',
          disclosureLabel: req.body.disclosureLabel || 'प्रायोजित सामग्री / Sponsored Content',
          status: 'ACTIVE',
          createdBy: req.user._id,
        },
      },
      { upsert: true, new: true }
    );
    return sendSuccess(res, doc, 'प्रायोजित सामग्री लिंक की गई।', 201);
  })
);

// =========================================================================
// 6. INVOICES
// =========================================================================
router.get(
  '/invoices',
  asyncHandler(async (_req, res) => {
    const items = await Invoice.find()
      .sort({ createdAt: -1 })
      .populate('advertiserId', 'businessName advertiserCode address gstin phone email')
      .populate('campaignId', 'name campaignCode')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/invoices',
  asyncHandler(async (req, res) => {
    const { advertiserId, description, baseAmountPaise, discountPaise = 0, taxRateBps } = req.body || {};
    if (!advertiserId || !description || baseAmountPaise === undefined) {
      throw badRequest('विज्ञापनदाता, विवरण और मूल राशि आवश्यक हैं।');
    }
    const settings = await getSettingsDoc();
    const base = Math.max(0, Math.round(Number(baseAmountPaise)));
    const discount = Math.max(0, Math.round(Number(discountPaise)));
    const rate = taxRateBps !== undefined ? Math.max(0, Number(taxRateBps)) : settings.defaultTaxRateBps;
    const taxable = Math.max(0, base - discount);
    const tax = Math.round((taxable * rate) / 10000);
    const total = taxable + tax;

    const doc = await Invoice.create({
      invoiceNumber: makeCode(settings.invoicePrefix || 'SB-INV'),
      invoiceType: req.body.invoiceType || 'ADVERTISEMENT',
      advertiserId,
      campaignId: req.body.campaignId || null,
      description: String(description).trim(),
      baseAmountPaise: base,
      discountPaise: discount,
      taxRateBps: rate,
      taxAmountPaise: tax,
      totalPayablePaise: total,
      verifiedPaidPaise: 0,
      outstandingPaise: total,
      dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
      createdBy: req.user._id,
    });
    await recordAuditLog({
      actorId: req.user._id,
      action: 'INVOICE_GENERATED',
      entityType: 'Invoice',
      entityId: doc._id,
      newState: { invoiceNumber: doc.invoiceNumber, totalPayablePaise: total },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, doc, 'इनवॉइस बनाया गया।', 201);
  })
);

// =========================================================================
// 7. MANUAL PAYMENTS & VERIFICATION (Offline only — no gateway)
// =========================================================================
router.get(
  '/payments',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 25, 100);
    const filter = {};
    if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus;
    if (req.query.method) filter.method = req.query.method;
    if (req.query.advertiserId) filter.advertiserId = req.query.advertiserId;
    const [items, total] = await Promise.all([
      ManualPayment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('advertiserId', 'businessName advertiserCode')
        .populate('campaignId', 'name campaignCode')
        .populate('invoiceId', 'invoiceNumber')
        .populate('recordedBy', 'fullName')
        .populate('verifiedBy', 'fullName'),
      ManualPayment.countDocuments(filter),
    ]);
    return sendPaginated(res, items, { page, limit, total });
  })
);

router.post(
  '/payments',
  asyncHandler(async (req, res) => {
    const { payerName, amountReceivedPaise, method, category = 'ADVERTISEMENT' } = req.body || {};
    if (!payerName || !amountReceivedPaise || !method) {
      throw badRequest('भुगतानकर्ता नाम, प्राप्त राशि और भुगतान माध्यम आवश्यक हैं।');
    }
    const amt = Math.round(Number(amountReceivedPaise));
    if (!amt) throw badRequest('राशि शून्य नहीं हो सकती।');

    const doc = await ManualPayment.create({
      paymentCode: makeCode('SB-PAY'),
      category,
      advertiserId: req.body.advertiserId || null,
      campaignId: req.body.campaignId || null,
      invoiceId: req.body.invoiceId || null,
      payerName: String(payerName).trim(),
      totalPayablePaise: Math.max(0, Math.round(Number(req.body.totalPayablePaise) || Math.abs(amt))),
      amountReceivedPaise: amt,
      remainingPaise: Math.max(0, Math.round((Number(req.body.totalPayablePaise) || amt) - amt)),
      method,
      referenceNumber: String(req.body.referenceNumber || '').trim(),
      paymentDate: req.body.paymentDate ? new Date(req.body.paymentDate) : new Date(),
      proofUrl: req.body.proofUrl || '',
      verificationStatus: 'PENDING_VERIFICATION',
      isAdjustment: Boolean(req.body.isAdjustment),
      recordedBy: req.user._id,
      remarks: String(req.body.remarks || ''),
    });

    await recordAuditLog({
      actorId: req.user._id,
      action: 'MANUAL_PAYMENT_RECORDED',
      entityType: 'ManualPayment',
      entityId: doc._id,
      newState: { paymentCode: doc.paymentCode, amountReceivedPaise: amt, method },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, doc, 'मैनुअल भुगतान प्रविष्टि दर्ज की गई। सत्यापन लंबित है।', 201);
  })
);

router.post(
  '/payments/:id/verify',
  asyncHandler(async (req, res) => {
    const payment = await ManualPayment.findById(req.params.id);
    if (!payment) throw notFound('भुगतान प्रविष्टि नहीं मिली।');
    if (payment.verificationStatus !== 'PENDING_VERIFICATION') {
      throw badRequest('केवल लंबित भुगतान ही सत्यापित या अस्वीकार किए जा सकते हैं।');
    }
    const action = req.body?.action === 'REJECT' ? 'REJECTED' : 'VERIFIED';
    payment.verificationStatus = action;
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    if (req.body?.remarks) payment.remarks = `${payment.remarks} | ${req.body.remarks}`.trim();
    await payment.save();

    if (action === 'VERIFIED') {
      await recomputeCampaignAndInvoice(payment.campaignId, payment.invoiceId);
    }

    await recordAuditLog({
      actorId: req.user._id,
      action: `PAYMENT_${action}`,
      entityType: 'ManualPayment',
      entityId: payment._id,
      newState: { paymentCode: payment.paymentCode, verificationStatus: action },
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    return sendSuccess(res, payment, `भुगतान ${action === 'VERIFIED' ? 'सत्यापित' : 'अस्वीकार'} किया गया।`);
  })
);

router.post(
  '/payments/:id/reverse',
  asyncHandler(async (req, res) => {
    const original = await ManualPayment.findById(req.params.id);
    if (!original) throw notFound('मूल भुगतान प्रविष्टि नहीं मिली।');
    if (original.verificationStatus !== 'VERIFIED') {
      throw badRequest('केवल सत्यापित भुगतान ही रिवर्स किए जा सकते हैं।');
    }
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) throw badRequest('रिवर्सल के लिए कारण दर्ज करना अनिवार्य है।');

    original.verificationStatus = 'REVERSED';
    await original.save();

    const reversal = await ManualPayment.create({
      paymentCode: makeCode('SB-REV'),
      category: original.category,
      advertiserId: original.advertiserId,
      campaignId: original.campaignId,
      invoiceId: original.invoiceId,
      payerName: original.payerName,
      amountReceivedPaise: -Math.abs(original.amountReceivedPaise),
      method: original.method,
      referenceNumber: `REV:${original.paymentCode}`,
      verificationStatus: 'VERIFIED',
      isAdjustment: true,
      parentPaymentId: original._id,
      recordedBy: req.user._id,
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
      remarks: `Reversal of ${original.paymentCode}: ${reason}`,
    });

    await recomputeCampaignAndInvoice(original.campaignId, original.invoiceId);
    await recordAuditLog({
      actorId: req.user._id,
      action: 'PAYMENT_REVERSED',
      entityType: 'ManualPayment',
      entityId: original._id,
      newState: { reversalCode: reversal.paymentCode, reason },
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, reversal, 'भुगतान रिवर्सल प्रविष्टि दर्ज की गई।');
  })
);

router.get(
  '/payments/export',
  asyncHandler(async (_req, res) => {
    const payments = await ManualPayment.find().sort({ createdAt: -1 }).lean();
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['PaymentCode', 'Category', 'Payer', 'AmountINR', 'Method', 'Reference', 'VerificationStatus', 'Date'].join(','),
      ...payments.map((p) =>
        [
          p.paymentCode,
          p.category,
          p.payerName,
          (p.amountReceivedPaise / 100).toFixed(2),
          p.method,
          p.referenceNumber,
          p.verificationStatus,
          p.paymentDate ? new Date(p.paymentDate).toISOString() : '',
        ]
          .map(esc)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="shabdban-payments.csv"');
    return res.send(rows.join('\n'));
  })
);

// =========================================================================
// 8. REPORTER EARNINGS & PAYOUTS
// =========================================================================
router.get(
  '/earning-rules',
  asyncHandler(async (_req, res) => {
    const items = await ReporterEarningRule.find().sort({ createdAt: -1 }).populate('categoryId', 'nameHindi').lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/earning-rules',
  asyncHandler(async (req, res) => {
    const { name, earningType, amountPaise } = req.body || {};
    if (!name || !earningType || amountPaise === undefined) {
      throw badRequest('नियम नाम, प्रकार और राशि आवश्यक हैं।');
    }
    const doc = await ReporterEarningRule.create({
      name: String(name).trim(),
      earningType,
      amountPaise: Math.max(0, Math.round(Number(amountPaise))),
      categoryId: req.body.categoryId || null,
      isEnabled: req.body.isEnabled !== false,
      createdBy: req.user._id,
    });
    return sendSuccess(res, doc, 'कमाई नियम बनाया गया।', 201);
  })
);

router.get(
  '/earnings',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.reporterId) filter.reporterId = req.query.reporterId;
    const items = await ReporterEarning.find(filter)
      .sort({ createdAt: -1 })
      .populate('reporterId', 'fullName email')
      .populate('articleId', 'slug status')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/earnings',
  asyncHandler(async (req, res) => {
    const { reporterId, earningType = 'MANUAL', amountPaise, articleId, description = '' } = req.body || {};
    if (!reporterId || !amountPaise) throw badRequest('संवाददाता और राशि आवश्यक हैं।');
    const reporter = await User.findById(reporterId);
    if (!reporter) throw notFound('संवाददाता नहीं मिला।');

    if (articleId) {
      const art = await Article.findOne({ _id: articleId, status: ARTICLE_STATUS.PUBLISHED });
      if (!art) throw badRequest('केवल प्रकाशित समाचार ही कमाई के लिए पात्र हैं।');
    }

    const amt = Math.max(1, Math.round(Number(amountPaise)));
    let doc;
    try {
      doc = await ReporterEarning.create({
        reporterId,
        articleId: articleId || null,
        earningType,
        amountPaise: amt,
        status: req.body.autoApprove ? 'APPROVED' : 'PENDING',
        approvedBy: req.body.autoApprove ? req.user._id : null,
        approvedAt: req.body.autoApprove ? new Date() : null,
        description: String(description).trim(),
        createdBy: req.user._id,
      });
    } catch (err) {
      if (err.code === 11000) throw conflict('इस समाचार के लिए पहले से कमाई प्रविष्टि मौजूद है।');
      throw err;
    }

    if (doc.status === 'APPROVED') {
      await ReporterFinancialLedger.create({
        reporterId,
        entryType: 'EARNING_CREDIT',
        amountPaise: amt,
        referenceModel: 'ReporterEarning',
        referenceId: doc._id,
        note: description || `Approved ${earningType}`,
        createdBy: req.user._id,
      });
    }

    return sendSuccess(res, doc, 'संवाददाता कमाई प्रविष्टि जोड़ी गई।', 201);
  })
);

router.post(
  '/earnings/:id/decision',
  asyncHandler(async (req, res) => {
    const earning = await ReporterEarning.findById(req.params.id);
    if (!earning) throw notFound('कमाई प्रविष्टि नहीं मिली।');
    if (earning.status !== 'PENDING') throw badRequest('केवल लंबित कमाई पर ही निर्णय लिया जा सकता है।');

    const decision = req.body?.decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
    earning.status = decision;
    earning.approvedBy = req.user._id;
    earning.approvedAt = new Date();
    await earning.save();

    if (decision === 'APPROVED') {
      await ReporterFinancialLedger.create({
        reporterId: earning.reporterId,
        entryType: 'EARNING_CREDIT',
        amountPaise: earning.amountPaise,
        referenceModel: 'ReporterEarning',
        referenceId: earning._id,
        note: earning.description || `Approved ${earning.earningType}`,
        createdBy: req.user._id,
      });
      await Notification.create({
        userId: earning.reporterId,
        title: 'कमाई स्वीकृत',
        message: `₹${(earning.amountPaise / 100).toFixed(2)} की आपकी कमाई स्वीकृत कर दी गई है।`,
        type: 'EARNING_APPROVED',
        link: '/reporter/finance',
      });
    }

    return sendSuccess(res, earning, `कमाई ${decision === 'APPROVED' ? 'स्वीकृत' : 'अस्वीकार'} की गई।`);
  })
);

router.get(
  '/payouts',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const items = await PayoutRequest.find(filter)
      .sort({ createdAt: -1 })
      .populate('reporterId', 'fullName email')
      .populate('processedBy', 'fullName')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/payouts/:id/process',
  asyncHandler(async (req, res) => {
    const payout = await PayoutRequest.findById(req.params.id);
    if (!payout) throw notFound('निकासी अनुरोध नहीं मिला।');
    if (['PAID', 'REJECTED', 'CANCELLED'].includes(payout.status)) {
      throw badRequest('इस निकासी अनुरोध पर पहले ही अंतिम निर्णय हो चुका है।');
    }

    const nextStatus = req.body?.status;
    if (!['UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'ON_HOLD', 'PAID', 'REJECTED'].includes(nextStatus)) {
      throw badRequest('अमान्य भुगतान स्थिति।');
    }

    if (nextStatus === 'PAID' && !req.body?.referenceNumber) {
      throw badRequest('भुगतान पूर्ण चिह्नित करने के लिए लेन-देन संदर्भ संख्या (UTR/Reference) आवश्यक है।');
    }

    payout.status = nextStatus;
    payout.processedBy = req.user._id;
    if (req.body?.method) payout.method = req.body.method;
    if (req.body?.referenceNumber) payout.referenceNumber = String(req.body.referenceNumber).trim();
    if (req.body?.remarks) payout.remarks = String(req.body.remarks).trim();

    if (nextStatus === 'REJECTED') {
      // Release reserved funds back to reporter available balance
      await ReporterFinancialLedger.create({
        reporterId: payout.reporterId,
        entryType: 'PAYOUT_RELEASE',
        amountPaise: payout.requestedPaise,
        referenceModel: 'PayoutRequest',
        referenceId: payout._id,
        note: `Released rejected payout ${payout.payoutCode}`,
        createdBy: req.user._id,
      });
    }

    if (nextStatus === 'PAID') {
      payout.paidAt = new Date();
      // Auto-record linked operational expense without double counting
      await BusinessExpense.create({
        expenseCode: makeCode('SB-EXP'),
        category: 'REPORTER_PAYMENTS',
        amountPaise: payout.requestedPaise,
        expenseDate: new Date(),
        method: payout.method,
        referenceNumber: payout.referenceNumber,
        description: `Reporter Payout ${payout.payoutCode}`,
        linkedPayoutId: payout._id,
        approvalStatus: 'APPROVED',
        recordedBy: req.user._id,
      });
    }

    await payout.save();

    await Notification.create({
      userId: payout.reporterId,
      title: 'भुगतान अनुरोध अपडेट',
      message: `आपका निकासी अनुरोध (${payout.payoutCode}) अब ${payout.status} स्थिति में है।`,
      type: 'PAYOUT_STATUS',
      link: '/reporter/finance',
    });

    await recordAuditLog({
      actorId: req.user._id,
      action: `PAYOUT_${nextStatus}`,
      entityType: 'PayoutRequest',
      entityId: payout._id,
      newState: { payoutCode: payout.payoutCode, status: nextStatus, referenceNumber: payout.referenceNumber },
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    return sendSuccess(res, payout, 'भुगतान अनुरोध अपडेट किया गया।');
  })
);

// =========================================================================
// 9. BUSINESS EXPENSES & FINANCIAL SETTINGS
// =========================================================================
router.get(
  '/expenses',
  asyncHandler(async (_req, res) => {
    const items = await BusinessExpense.find()
      .sort({ expenseDate: -1, createdAt: -1 })
      .populate('recordedBy', 'fullName')
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/expenses',
  asyncHandler(async (req, res) => {
    const { category, amountPaise, description } = req.body || {};
    if (!category || !amountPaise || !description) {
      throw badRequest('व्यय श्रेणी, राशि और विवरण आवश्यक हैं।');
    }
    const doc = await BusinessExpense.create({
      expenseCode: makeCode('SB-EXP'),
      category,
      amountPaise: Math.max(1, Math.round(Number(amountPaise))),
      expenseDate: req.body.expenseDate ? new Date(req.body.expenseDate) : new Date(),
      method: req.body.method || 'BANK_TRANSFER',
      referenceNumber: String(req.body.referenceNumber || '').trim(),
      description: String(description).trim(),
      recordedBy: req.user._id,
    });
    return sendSuccess(res, doc, 'व्यय दर्ज किया गया।', 201);
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const doc = await getSettingsDoc();
    return sendSuccess(res, doc);
  })
);

router.patch(
  '/settings',
  asyncHandler(async (req, res) => {
    const allowed = [
      'businessName',
      'businessAddress',
      'gstin',
      'invoicePrefix',
      'defaultTaxRateBps',
      'minWithdrawalPaise',
      'defaultPerArticlePaise',
    ];
    const update = { updatedBy: req.user._id };
    for (const k of allowed) {
      if (req.body?.[k] !== undefined) update[k] = req.body[k];
    }
    const doc = await FinancialSetting.findOneAndUpdate(
      { key: 'main' },
      { $set: update },
      { upsert: true, new: true }
    );
    await recordAuditLog({
      actorId: req.user._id,
      action: 'FINANCIAL_SETTINGS_UPDATED',
      entityType: 'FinancialSetting',
      entityId: doc._id,
      newState: update,
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    return sendSuccess(res, doc, 'वित्तीय सेटिंग्स सहेजी गईं।');
  })
);

export default router;
