import { Router } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import {
  FinancialSetting,
  Notification,
  PayoutRequest,
  ReporterEarning,
  ReporterFinancialLedger,
  ReporterPayoutAccount,
} from '../models/index.js';
import { ROLES } from '../constants/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { badRequest, conflict } from '../utils/errors.js';
import { asyncHandler, sendSuccess } from '../utils/http.js';

const router = Router();
router.use(authenticate, authorize(ROLES.REPORTER, ROLES.ADMIN));

const payoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const getReporterBalances = async (reporterId) => {
  const [ledgerAgg, earningsAgg, payoutsAgg] = await Promise.all([
    ReporterFinancialLedger.aggregate([
      { $match: { reporterId } },
      { $group: { _id: null, balance: { $sum: '$amountPaise' } } },
    ]),
    ReporterEarning.aggregate([
      { $match: { reporterId } },
      { $group: { _id: '$status', total: { $sum: '$amountPaise' } } },
    ]),
    PayoutRequest.aggregate([
      { $match: { reporterId } },
      { $group: { _id: '$status', total: { $sum: '$requestedPaise' } } },
    ]),
  ]);

  const earnMap = Object.fromEntries(earningsAgg.map((e) => [e._id, e.total]));
  const payMap = Object.fromEntries(payoutsAgg.map((p) => [p._id, p.total]));
  const availableBalancePaise = Math.max(0, ledgerAgg[0]?.balance || 0);
  const processingPaise =
    (payMap.REQUESTED || 0) +
    (payMap.UNDER_REVIEW || 0) +
    (payMap.APPROVED || 0) +
    (payMap.PROCESSING || 0) +
    (payMap.ON_HOLD || 0);
  const paidPaise = payMap.PAID || 0;

  return {
    availableBalancePaise,
    pendingEarningsPaise: earnMap.PENDING || 0,
    approvedEarningsPaise: (earnMap.APPROVED || 0) + (earnMap.PAID || 0),
    processingPaise,
    paidPaise,
    lifetimeEarningsPaise: (earnMap.PENDING || 0) + (earnMap.APPROVED || 0) + (earnMap.PAID || 0),
  };
};

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [balances, monthAgg, settings] = await Promise.all([
      getReporterBalances(req.user._id),
      ReporterEarning.aggregate([
        {
          $match: {
            reporterId: req.user._id,
            status: { $in: ['APPROVED', 'PAID'] },
            createdAt: { $gte: monthStart },
          },
        },
        { $group: { _id: null, total: { $sum: '$amountPaise' } } },
      ]),
      FinancialSetting.findOne({ key: 'main' }).lean(),
    ]);

    return sendSuccess(res, {
      ...balances,
      currentMonthEarningsPaise: monthAgg[0]?.total || 0,
      minWithdrawalPaise: settings?.minWithdrawalPaise || 50000,
    });
  })
);

router.get(
  '/earnings',
  asyncHandler(async (req, res) => {
    const filter = { reporterId: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.earningType) filter.earningType = req.query.earningType;
    const items = await ReporterEarning.find(filter)
      .sort({ createdAt: -1 })
      .populate('articleId', 'slug publishedAt')
      .lean();
    return sendSuccess(res, items);
  })
);

router.get(
  '/payout-account',
  asyncHandler(async (req, res) => {
    const doc = await ReporterPayoutAccount.findOne({ reporterId: req.user._id }).lean();
    return sendSuccess(res, doc || null);
  })
);

router.put(
  '/payout-account',
  asyncHandler(async (req, res) => {
    const { accountHolderName, bankName = '', accountNumber = '', ifscCode = '', upiId = '', preferredMethod = 'UPI' } = req.body || {};
    if (!accountHolderName) throw badRequest('खाताधारक का नाम आवश्यक है।');
    if (preferredMethod === 'UPI' && !upiId) throw badRequest('UPI ID दर्ज करें।');
    if (preferredMethod === 'BANK_TRANSFER' && (!accountNumber || !ifscCode)) {
      throw badRequest('बैंक खाता संख्या और IFSC कोड आवश्यक हैं।');
    }

    const cleanAcc = String(accountNumber).replace(/\s+/g, '');
    const last4 = cleanAcc ? cleanAcc.slice(-4) : '';
    const masked = last4 ? `XXXX-XXXX-${last4}` : '';

    const doc = await ReporterPayoutAccount.findOneAndUpdate(
      { reporterId: req.user._id },
      {
        $set: {
          accountHolderName: String(accountHolderName).trim(),
          bankName: String(bankName).trim(),
          accountLast4: last4,
          accountNumberMasked: masked,
          ifscCode: String(ifscCode).trim().toUpperCase(),
          upiId: String(upiId).trim(),
          preferredMethod,
        },
      },
      { upsert: true, new: true }
    );
    return sendSuccess(res, doc, 'भुगतान खाता विवरण सहेजा गया।');
  })
);

router.get(
  '/payouts',
  asyncHandler(async (req, res) => {
    const items = await PayoutRequest.find({ reporterId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/payouts',
  payoutLimiter,
  asyncHandler(async (req, res) => {
    const requestedPaise = Math.round(Number(req.body?.requestedPaise) || 0);
    if (requestedPaise <= 0) throw badRequest('मान्य निकासी राशि दर्ज करें।');

    const settings = await FinancialSetting.findOne({ key: 'main' }).lean();
    const minPaise = settings?.minWithdrawalPaise || 50000;
    if (requestedPaise < minPaise) {
      throw badRequest(`न्यूनतम निकासी राशि ₹${(minPaise / 100).toFixed(2)} है।`);
    }

    const account = await ReporterPayoutAccount.findOne({ reporterId: req.user._id }).lean();
    if (!account) {
      throw badRequest('कृपया पहले अपना बैंक या UPI भुगतान खाता विवरण सहेजें।');
    }

    // Prevent concurrent withdrawal race conditions
    const activePending = await PayoutRequest.exists({
      reporterId: req.user._id,
      status: { $in: ['REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING'] },
    });
    if (activePending) {
      throw conflict('आपका एक निकासी अनुरोध पहले से प्रक्रियाधीन है।');
    }

    const balances = await getReporterBalances(req.user._id);
    if (requestedPaise > balances.availableBalancePaise) {
      throw badRequest('अनुरोधित राशि आपके उपलब्ध स्वीकृत बैलेंस से अधिक है।');
    }

    const payoutCode = `SB-PO-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const payout = await PayoutRequest.create({
      payoutCode,
      reporterId: req.user._id,
      requestedPaise,
      status: 'REQUESTED',
      method: account.preferredMethod,
      remarks: String(req.body?.remarks || '').slice(0, 400),
    });

    // Reserve funds in immutable ledger
    await ReporterFinancialLedger.create({
      reporterId: req.user._id,
      entryType: 'PAYOUT_RESERVE',
      amountPaise: -requestedPaise,
      referenceModel: 'PayoutRequest',
      referenceId: payout._id,
      note: `Reserved for payout ${payoutCode}`,
      createdBy: req.user._id,
    });

    await Notification.create({
      userId: req.user._id,
      title: 'निकासी अनुरोध प्राप्त',
      message: `₹${(requestedPaise / 100).toFixed(2)} का निकासी अनुरोध (${payoutCode}) दर्ज कर लिया गया है।`,
      type: 'PAYOUT_REQUESTED',
      link: '/reporter/finance',
    });

    return sendSuccess(res, payout, 'निकासी अनुरोध सफलतापूर्वक जमा किया गया।', 201);
  })
);

export default router;
