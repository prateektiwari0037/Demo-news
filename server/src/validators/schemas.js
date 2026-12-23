import { z } from 'zod';
import { isYouTubeVideoUrl } from '../utils/youtube.js';
import {
  ACCOUNT_STATUS,
  ARTICLE_STATUS_LIST,
  CO_ADMIN_PERMISSION_LIST,
  COMPLAINT_STATUS,
  ROLES,
} from '../constants/index.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'अमान्य पहचानकर्ता (ID)');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'नाम कम से कम 2 अक्षरों का हो').max(120),
  email: z.string().trim().email('अमान्य ईमेल पता'),
  password: z
    .string()
    .min(8, 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए')
    .max(128),
  phone: z.string().trim().max(20).optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().email('अमान्य ईमेल पता'),
  password: z.string().min(1, 'पासवर्ड आवश्यक है'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10, 'अमान्य टोकन'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('अमान्य ईमेल पता'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'अमान्य टोकन'),
  password: z.string().min(8, 'नया पासवर्ड कम से कम 8 अक्षरों का हो').max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional(),
  bio: z.string().trim().max(500).optional(),
});

export const newsPreferencesSchema = z.object({
  language: z.enum(['hi', 'en']),
  stateId: objectId.transform((value) => value.toLowerCase()),
  districtId: objectId.transform((value) => value.toLowerCase()),
  categoryIds: z.array(objectId.transform((value) => value.toLowerCase()))
    .refine((ids) => new Set(ids).size === ids.length, 'Choose different categories.'),
});

export const ekVichaarSchema = z.object({
  title: z.string().trim().min(5).max(140),
  thought: z.string().trim().min(10).max(3000),
});

export const ekVichaarReviewSchema = z.object({
  reviewNote: z.string().trim().max(1000).optional().default(''),
});

export const sourceRefSchema = z.object({
  title: z.string().trim().max(200).optional().default(''),
  url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine(
      (v) => !v || v.startsWith('http://') || v.startsWith('https://'),
      'स्रोत URL http/https से शुरू होना चाहिए'
    ),
  note: z.string().trim().max(400).optional().default(''),
});

export const articleDraftSchema = z.object({
  headline: z.string().trim().min(5, 'शीर्षक कम से कम 5 अक्षरों का हो').max(220),
  slug: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(600).optional().default(''),
  content: z.string().min(1, 'समाचार सामग्री आवश्यक है'),
  categoryId: objectId,
  stateId: objectId.nullable().optional(),
  locationId: objectId.nullable().optional(),
  reportingLocation: z.string().trim().max(120).optional().default(''),
  featuredImageId: objectId.nullable().optional(),
  additionalMediaIds: z.array(objectId).max(10).optional().default([]),
  youtubeVideoUrl: z.string().trim().max(500).refine(isYouTubeVideoUrl, 'मान्य HTTPS YouTube वीडियो लिंक दर्ज करें।').optional().default(''),
  sourceReferences: z.array(sourceRefSchema).max(10).optional().default([]),
  confidentialNotes: z.string().max(2000).optional().default(''),
  tags: z.array(z.string().trim().max(50)).max(15).optional().default([]),
  priorityRequest: z.enum(['NORMAL', 'HIGH', 'BREAKING']).optional().default('NORMAL'),
  correctionReason: z.string().trim().max(500).optional().default(''),
  language: z.enum(['hi', 'en']).optional().default('hi'),
  translations: z
    .object({
      hi: z
        .object({
          headline: z.string().trim().max(220).optional().default(''),
          subheadline: z.string().trim().max(250).optional().default(''),
          content: z.string().optional().default(''),
        })
        .optional(),
      en: z
        .object({
          headline: z.string().trim().max(220).optional().default(''),
          subheadline: z.string().trim().max(250).optional().default(''),
          content: z.string().optional().default(''),
        })
        .optional(),
    })
    .optional(),
});

export const articleUpdateSchema = articleDraftSchema.partial();

export const reviewDecisionSchema = z.object({
  verificationChecklist: z
    .object({
      headlineAccuracy: z.boolean().optional(),
      factualConsistency: z.boolean().optional(),
      sourceCredibility: z.boolean().optional(),
      reportingLocation: z.boolean().optional(),
      categoryRelevance: z.boolean().optional(),
      writingQuality: z.boolean().optional(),
      mediaAuthenticityAndRights: z.boolean().optional(),
      noDuplicateContent: z.boolean().optional(),
      noMisleadingClaims: z.boolean().optional(),
      noSensitivePersonalInfo: z.boolean().optional(),
      noDefamatoryAllegations: z.boolean().optional(),
    })
    .optional()
    .default({}),
  internalNotes: z.string().max(2000).optional().default(''),
  reporterFeedback: z.string().max(2000).optional().default(''),
});

export const publishArticleSchema = z.object({
  isBreaking: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  priority: z.number().int().min(0).max(100).optional(),
  breakingPriority: z.number().int().min(0).max(100).optional(),
  publicCorrectionNotice: z.string().max(1000).optional(),
});

export const reporterApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7, 'मान्य फ़ोन नंबर दर्ज करें').max(20),
  address: z.string().trim().max(500).optional().default(''),
  education: z.string().trim().max(400).optional().default(''),
  aadhaarNumber: z.string().trim().max(20).optional().default(''),
  panNumber: z.string().trim().max(20).optional().default(''),
  stateId: objectId.nullable().optional(),
  districtId: objectId.nullable().optional(),
  reportingArea: z.string().trim().max(150).optional().default(''),
  experience: z.string().trim().max(1500).optional().default(''),
  biography: z.string().trim().max(1500).optional().default(''),
  supportingInfo: z.string().trim().max(1500).optional().default(''),
  documentIds: z.array(objectId).max(12).optional().default([]),
});

export const complaintSchema = z.object({
  articleId: objectId.nullable().optional(),
  category: z
    .enum([
      'INACCURACY',
      'FAKE_NEWS',
      'DEFAMATION',
      'PRIVACY',
      'COPYRIGHT',
      'REPORTER_MISCONDUCT',
      'TECHNICAL_ISSUE',
      'ABUSE',
      'INAPPROPRIATE',
      'GENERAL',
      'OTHER',
    ])
    .optional()
    .default('INACCURACY'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('MEDIUM'),
  subject: z.string().trim().min(5).max(200),
  description: z.string().trim().min(10).max(2500),
  reporterName: z.string().trim().max(120).optional().default(''),
  reporterEmail: z.string().trim().email().optional().or(z.literal('')),
});

export const updateComplaintSchema = z.object({
  status: z.enum(Object.values(COMPLAINT_STATUS)).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  assignedTo: objectId.nullable().optional(),
  internalNotes: z.string().trim().max(2000).optional(),
  resolutionNote: z.string().trim().max(1500).optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(Object.values(ROLES)),
});

export const createCoAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'नाम कम से कम 2 अक्षरों का हो').max(120),
  staffId: z
    .string()
    .trim()
    .max(40)
    .optional()
    .default(''),
  email: z
    .string()
    .trim()
    .email('अमान्य ईमेल पता')
    .optional()
    .or(z.literal('')),
  phone: z.string().trim().max(20).optional().default(''),
  password: z
    .string()
    .min(8, 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए')
    .max(128)
    .optional()
    .or(z.literal('')),
  permissions: z
    .array(z.enum(CO_ADMIN_PERMISSION_LIST))
    .optional()
    .default([]),
});

export const updateUserPermissionsSchema = z.object({
  permissions: z.array(z.enum(CO_ADMIN_PERMISSION_LIST)),
});

export const updateUserStatusSchema = z.object({
  accountStatus: z.enum(Object.values(ACCOUNT_STATUS)),
  reason: z.string().trim().max(500).optional().default(''),
});

export const updateReporterProfileAdminSchema = z.object({
  designation: z.string().trim().max(100).optional(),
  reportingArea: z.string().trim().max(150).optional(),
  stateId: objectId.nullable().optional(),
  districtId: objectId.nullable().optional(),
  status: z.enum(Object.values(ACCOUNT_STATUS)).optional(),
  statusReason: z.string().trim().max(500).optional().default(''),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  nameHindi: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional().default(''),
  displayOrder: z.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
  showInNavigation: z.boolean().optional().default(true),
});

export const locationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  nameHindi: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(2).max(100).optional(),
  type: z.enum(['STATE', 'DISTRICT']),
  parentId: objectId.nullable().optional(),
  isActive: z.boolean().optional().default(true),
  displayOrder: z.number().int().min(0).max(999).optional().default(0),
});

export const settingsSchema = z.object({
  publicationName: z.string().trim().min(1).max(100).optional(),
  publicationNameEn: z.string().trim().min(1).max(100).optional(),
  tagline: z.string().trim().max(250).optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().max(30).optional(),
  officeAddress: z.string().trim().max(300).optional(),
  grievanceOfficerName: z.string().trim().max(120).optional(),
  grievanceOfficerEmail: z.string().trim().email().optional(),
  socialLinks: z
    .object({
      facebook: z.string().max(300).optional(),
      twitter: z.string().max(300).optional(),
      youtube: z.string().max(300).optional(),
      instagram: z.string().max(300).optional(),
    })
    .optional(),
  showDemoBanner: z.boolean().optional(),
  announcementEnabled: z.boolean().optional(),
  announcementBanner: z.string().trim().max(500).optional(),
  breakingTickerEnabled: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().max(500).optional(),
  seoDefaultTitle: z.string().trim().max(120).optional(),
  seoDefaultDescription: z.string().trim().max(300).optional(),
  adsEnabled: z.boolean().optional(),
  commentsEnabled: z.boolean().optional(),
});

export const liveNewsSettingsSchema = z.object({
  youtubeLiveUrl: z.string().trim().max(500).refine(isYouTubeVideoUrl, 'मान्य HTTPS YouTube लाइव वीडियो लिंक दर्ज करें।'),
});

export const articleStatusQuerySchema = z.object({
  status: z.enum(ARTICLE_STATUS_LIST).optional(),
});
