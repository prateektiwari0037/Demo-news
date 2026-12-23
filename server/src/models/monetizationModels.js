import mongoose from 'mongoose';

// All monetary values are stored in INTEGER PAISE (1 INR = 100 paise)

const advertiserSchema = new mongoose.Schema(
  {
    advertiserCode: { type: String, required: true, unique: true, uppercase: true },
    businessName: { type: String, required: true, trim: true, maxlength: 160 },
    contactPerson: { type: String, trim: true, maxlength: 120, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, maxlength: 25, default: '' },
    address: { type: String, trim: true, maxlength: 400, default: '' },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
    businessCategory: { type: String, trim: true, maxlength: 100, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    notes: { type: String, maxlength: 1000, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const campaignSchema = new mongoose.Schema(
  {
    campaignCode: { type: String, required: true, unique: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Advertiser',
      required: true,
      index: true,
    },
    adType: {
      type: String,
      enum: [
        'HOMEPAGE_BANNER',
        'HEADER',
        'SIDEBAR',
        'IN_ARTICLE',
        'FOOTER',
        'DISTRICT_SPECIFIC',
        'CATEGORY_SPECIFIC',
        'MOBILE',
        'SPONSORED_NEWS',
      ],
      default: 'HOMEPAGE_BANNER',
    },
    placement: {
      type: String,
      enum: ['HEADER', 'HOMEPAGE_TOP', 'SIDEBAR', 'IN_ARTICLE', 'FOOTER', 'MOBILE_STICKY'],
      default: 'SIDEBAR',
    },
    billingCycle: {
      type: String,
      enum: ['FIXED', 'DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'],
      default: 'MONTHLY',
    },
    targetCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    targetStateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    targetDistrictId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    agreedAmountPaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    taxPaise: { type: Number, default: 0, min: 0 },
    payableAmountPaise: { type: Number, required: true, min: 0 },
    receivedPaise: { type: Number, default: 0, min: 0 },
    outstandingPaise: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
      default: 'UNPAID',
      index: true,
    },
    campaignStatus: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'],
      default: 'DRAFT',
      index: true,
    },
    remarks: { type: String, maxlength: 1000, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const advertisementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Advertiser',
      required: true,
      index: true,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdvertisementCampaign',
      default: null,
      index: true,
    },
    adType: {
      type: String,
      enum: [
        'HOMEPAGE_BANNER',
        'HEADER',
        'SIDEBAR',
        'IN_ARTICLE',
        'FOOTER',
        'DISTRICT_SPECIFIC',
        'CATEGORY_SPECIFIC',
        'MOBILE',
        'SPONSORED_NEWS',
      ],
      default: 'SIDEBAR',
    },
    placement: {
      type: String,
      enum: ['HEADER', 'HOMEPAGE_TOP', 'SIDEBAR', 'IN_ARTICLE', 'FOOTER', 'MOBILE_STICKY'],
      required: true,
      index: true,
    },
    desktopImageUrl: { type: String, default: '' },
    mobileImageUrl: { type: String, default: '' },
    destinationUrl: { type: String, required: true, trim: true, maxlength: 500 },
    altText: { type: String, trim: true, maxlength: 200, default: 'विज्ञापन' },
    priority: { type: Number, default: 10 },
    displayOrder: { type: Number, default: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    targetCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    targetStateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    targetDistrictId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    pricingPaise: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['DRAFT', 'PENDING_APPROVAL', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED', 'REJECTED', 'ARCHIVED'],
      default: 'DRAFT',
      index: true,
    },
    impressionCount: { type: Number, default: 0 },
    clickCount: { type: Number, default: 0 },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

advertisementSchema.index({ status: 1, placement: 1, startDate: 1, endDate: 1 });

const adEventLogSchema = new mongoose.Schema(
  {
    adId: { type: mongoose.Schema.Types.ObjectId, ref: 'Advertisement', required: true },
    eventType: { type: String, enum: ['IMPRESSION', 'CLICK'], required: true },
    dedupeKey: { type: String, required: true, unique: true },
    createdAt: { type: Date, default: Date.now, index: { expires: 86400 } },
  },
  { versionKey: false }
);

const sponsoredContentSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      required: true,
      unique: true,
      index: true,
    },
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Advertiser',
      required: true,
    },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdvertisementCampaign', default: null },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    sponsorshipAmountPaise: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'],
      default: 'UNPAID',
    },
    disclosureLabel: {
      type: String,
      default: 'प्रायोजित सामग्री / Sponsored Content',
    },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['ACTIVE', 'PAUSED', 'ENDED'],
      default: 'ACTIVE',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true },
    invoiceType: {
      type: String,
      enum: ['ADVERTISEMENT', 'SPONSORED_CONTENT', 'OTHER'],
      default: 'ADVERTISEMENT',
    },
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Advertiser',
      required: true,
      index: true,
    },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdvertisementCampaign', default: null },
    description: { type: String, required: true, maxlength: 500 },
    baseAmountPaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    taxRateBps: { type: Number, default: 0, min: 0 },
    taxAmountPaise: { type: Number, default: 0, min: 0 },
    totalPayablePaise: { type: Number, required: true, min: 0 },
    verifiedPaidPaise: { type: Number, default: 0, min: 0 },
    outstandingPaise: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
      default: 'UNPAID',
    },
    invoiceDate: { type: Date, default: Date.now },
    dueDate: { type: Date, default: null },
    status: { type: String, enum: ['ISSUED', 'CANCELLED'], default: 'ISSUED' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const manualPaymentSchema = new mongoose.Schema(
  {
    paymentCode: { type: String, required: true, unique: true, uppercase: true },
    category: {
      type: String,
      enum: ['ADVERTISEMENT', 'SPONSORED_NEWS', 'OTHER_INCOME'],
      default: 'ADVERTISEMENT',
    },
    advertiserId: { type: mongoose.Schema.Types.ObjectId, ref: 'Advertiser', default: null, index: true },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdvertisementCampaign', default: null, index: true },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null, index: true },
    payerName: { type: String, required: true, trim: true, maxlength: 160 },
    totalPayablePaise: { type: Number, default: 0, min: 0 },
    amountReceivedPaise: { type: Number, required: true }, // can be negative for refund/adjustment
    remainingPaise: { type: Number, default: 0, min: 0 },
    method: {
      type: String,
      enum: ['CASH', 'UPI', 'BANK_TRANSFER', 'NEFT', 'RTGS', 'IMPS', 'CHEQUE', 'OTHER'],
      required: true,
    },
    referenceNumber: { type: String, trim: true, maxlength: 120, default: '' },
    paymentDate: { type: Date, default: Date.now },
    proofUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'REVERSED'],
      default: 'PENDING_VERIFICATION',
      index: true,
    },
    isAdjustment: { type: Boolean, default: false },
    parentPaymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'ManualPayment', default: null },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    remarks: { type: String, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

const reporterEarningRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    earningType: {
      type: String,
      enum: [
        'PER_ARTICLE',
        'PERFORMANCE',
        'MONTHLY_FIXED',
        'SPECIAL_ASSIGNMENT',
        'BREAKING_BONUS',
        'PERFORMANCE_BONUS',
        'MANUAL',
        'OTHER',
      ],
      required: true,
    },
    amountPaise: { type: Number, required: true, min: 0 },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    isEnabled: { type: Boolean, default: true },
    version: { type: Number, default: 1 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const reporterEarningSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    articleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Article', default: null },
    ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReporterEarningRule', default: null },
    earningType: {
      type: String,
      enum: [
        'PER_ARTICLE',
        'PERFORMANCE',
        'MONTHLY_FIXED',
        'SPECIAL_ASSIGNMENT',
        'BREAKING_BONUS',
        'PERFORMANCE_BONUS',
        'MANUAL',
        'OTHER',
      ],
      required: true,
    },
    amountPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'PAID'],
      default: 'PENDING',
      index: true,
    },
    description: { type: String, maxlength: 400, default: '' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// Prevent duplicate PER_ARTICLE earning for the same article
reporterEarningSchema.index(
  { reporterId: 1, articleId: 1, earningType: 1 },
  {
    unique: true,
    partialFilterExpression: {
      articleId: { $type: 'objectId' },
      earningType: 'PER_ARTICLE',
    },
  }
);

const reporterPayoutAccountSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    accountHolderName: { type: String, required: true, trim: true, maxlength: 140 },
    bankName: { type: String, trim: true, maxlength: 120, default: '' },
    accountLast4: { type: String, trim: true, maxlength: 4, default: '' },
    accountNumberMasked: { type: String, trim: true, maxlength: 30, default: '' },
    ifscCode: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
    upiId: { type: String, trim: true, maxlength: 120, default: '' },
    preferredMethod: { type: String, enum: ['BANK_TRANSFER', 'UPI'], default: 'UPI' },
  },
  { timestamps: true }
);

const payoutRequestSchema = new mongoose.Schema(
  {
    payoutCode: { type: String, required: true, unique: true, uppercase: true },
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedPaise: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'PAID', 'REJECTED', 'ON_HOLD', 'CANCELLED'],
      default: 'REQUESTED',
      index: true,
    },
    method: { type: String, enum: ['BANK_TRANSFER', 'UPI', 'NEFT', 'IMPS', 'CASH', 'OTHER'], default: 'UPI' },
    referenceNumber: { type: String, trim: true, maxlength: 120, default: '' },
    proofUrl: { type: String, default: '' },
    remarks: { type: String, maxlength: 500, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const reporterLedgerSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    entryType: {
      type: String,
      enum: ['EARNING_CREDIT', 'PAYOUT_RESERVE', 'PAYOUT_RELEASE', 'PAYOUT_DEBIT'],
      required: true,
    },
    amountPaise: { type: Number, required: true }, // + for credit/release, - for reserve/debit
    referenceModel: { type: String, default: '' },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    note: { type: String, maxlength: 300, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const businessExpenseSchema = new mongoose.Schema(
  {
    expenseCode: { type: String, required: true, unique: true, uppercase: true },
    category: {
      type: String,
      enum: [
        'REPORTER_PAYMENTS',
        'EMPLOYEE_REMUNERATION',
        'HOSTING_SERVER',
        'MARKETING',
        'TRAVEL',
        'EQUIPMENT',
        'OFFICE',
        'MISCELLANEOUS',
      ],
      required: true,
      index: true,
    },
    amountPaise: { type: Number, required: true, min: 1 },
    expenseDate: { type: Date, default: Date.now },
    method: {
      type: String,
      enum: ['CASH', 'UPI', 'BANK_TRANSFER', 'NEFT', 'RTGS', 'IMPS', 'CHEQUE', 'OTHER'],
      default: 'BANK_TRANSFER',
    },
    referenceNumber: { type: String, trim: true, maxlength: 120, default: '' },
    description: { type: String, required: true, maxlength: 500 },
    linkedPayoutId: { type: mongoose.Schema.Types.ObjectId, ref: 'PayoutRequest', default: null },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'APPROVED',
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

const financialSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'main' },
    businessName: { type: String, default: 'ShabdBan Media (शब्दबाण)' },
    businessAddress: { type: String, default: 'लखनऊ, उत्तर प्रदेश, भारत' },
    gstin: { type: String, default: '' },
    invoicePrefix: { type: String, default: 'SB-INV' },
    defaultTaxRateBps: { type: Number, default: 0, min: 0, max: 5000 }, // 0 = no GST hardcoded
    minWithdrawalPaise: { type: Number, default: 50000, min: 100 }, // ₹500 default
    defaultPerArticlePaise: { type: Number, default: 25000, min: 0 }, // ₹250 default
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Advertiser = mongoose.model('Advertiser', advertiserSchema);
export const AdvertisementCampaign = mongoose.model('AdvertisementCampaign', campaignSchema);
export const Advertisement = mongoose.model('Advertisement', advertisementSchema);
export const AdEventLog = mongoose.model('AdEventLog', adEventLogSchema);
export const SponsoredContent = mongoose.model('SponsoredContent', sponsoredContentSchema);
export const Invoice = mongoose.model('Invoice', invoiceSchema);
export const ManualPayment = mongoose.model('ManualPayment', manualPaymentSchema);
export const ReporterEarningRule = mongoose.model('ReporterEarningRule', reporterEarningRuleSchema);
export const ReporterEarning = mongoose.model('ReporterEarning', reporterEarningSchema);
export const ReporterPayoutAccount = mongoose.model('ReporterPayoutAccount', reporterPayoutAccountSchema);
export const PayoutRequest = mongoose.model('PayoutRequest', payoutRequestSchema);
export const ReporterFinancialLedger = mongoose.model('ReporterFinancialLedger', reporterLedgerSchema);
export const BusinessExpense = mongoose.model('BusinessExpense', businessExpenseSchema);
export const FinancialSetting = mongoose.model('FinancialSetting', financialSettingSchema);
