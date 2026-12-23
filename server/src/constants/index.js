export const ROLES = Object.freeze({
  READER: 'READER',
  REPORTER: 'REPORTER',
  CO_ADMIN: 'CO_ADMIN',
  ADMIN: 'ADMIN',
});

export const ROLE_LIST = Object.values(ROLES);

export const CO_ADMIN_PERMISSIONS = Object.freeze({
  REVIEW_ARTICLES: 'REVIEW_ARTICLES',
  MANAGE_REPORTERS: 'MANAGE_REPORTERS',
  MANAGE_CATEGORIES_TAGS: 'MANAGE_CATEGORIES_TAGS',
  MANAGE_COMPLAINTS: 'MANAGE_COMPLAINTS',
  VIEW_ANALYTICS: 'VIEW_ANALYTICS',
  MANAGE_ADS_FINANCE: 'MANAGE_ADS_FINANCE',
  MANAGE_LIVE_NEWS: 'MANAGE_LIVE_NEWS',
});

export const CO_ADMIN_PERMISSION_LIST = Object.values(CO_ADMIN_PERMISSIONS);

export const ACCOUNT_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  REVOKED: 'REVOKED',
  BANNED: 'BANNED',
});

export const ARTICLE_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  VERIFIED: 'VERIFIED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SCHEDULED: 'SCHEDULED',
  PUBLISHED: 'PUBLISHED',
  UNPUBLISHED: 'UNPUBLISHED',
  ARCHIVED: 'ARCHIVED',
});

export const ARTICLE_STATUS_LIST = Object.values(ARTICLE_STATUS);

export const ARTICLE_TYPES = Object.freeze([
  'STANDARD_NEWS',
  'BREAKING_NEWS',
  'LIVE_UPDATE',
  'EXCLUSIVE',
  'INTERVIEW',
  'OPINION',
  'EDITORIAL',
  'PHOTO_STORY',
  'VIDEO_NEWS',
  'PRESS_RELEASE',
  'FACT_CHECK',
]);

export const ARTICLE_LANGUAGES = Object.freeze(['hi', 'en']);

export const SOURCE_TYPES = Object.freeze([
  'ON_GROUND_REPORTING',
  'OFFICIAL_STATEMENT',
  'INTERVIEW',
  'PUBLIC_DOCUMENT',
  'PRESS_RELEASE',
  'EXTERNAL_WEBSITE',
  'CONFIDENTIAL_SOURCE',
  'LICENSED_NEWS_FEED',
  'OTHER',
]);

export const CONFIDENTIALITY_LEVELS = Object.freeze([
  'PUBLIC',
  'INTERNAL',
  'CONFIDENTIAL',
  'STRICTLY_CONFIDENTIAL',
]);

export const MEDIA_VISIBILITY = Object.freeze({
  PUBLIC: 'PUBLIC',
  PRIVATE: 'PRIVATE',
  EDITORIAL: 'EDITORIAL',
  EVIDENCE: 'EVIDENCE',
});

export const MEDIA_TYPES = Object.freeze(['IMAGE', 'VIDEO', 'DOCUMENT']);

export const MEDIA_PROCESSING_STATUS = Object.freeze([
  'UPLOADED',
  'PROCESSING',
  'READY',
  'FAILED',
  'QUARANTINED',
]);

export const REPORTER_APP_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
});

export const REVIEW_DECISION = Object.freeze({
  VERIFIED: 'VERIFIED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  REJECTED: 'REJECTED',
});

export const COMPLAINT_STATUS = Object.freeze({
  OPEN: 'OPEN',
  UNDER_REVIEW: 'UNDER_REVIEW',
  ESCALATED: 'ESCALATED',
  RESOLVED: 'RESOLVED',
  REJECTED: 'REJECTED',
  DISMISSED: 'DISMISSED',
  CLOSED: 'CLOSED',
});

export const AUTH_TOKEN_TYPE = Object.freeze({
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  PASSWORD_RESET: 'PASSWORD_RESET',
});

export const COOKIE_NAMES = Object.freeze({
  ACCESS_TOKEN: 'sb_access_token',
  REFRESH_TOKEN: 'sb_refresh_token',
  CSRF_TOKEN: 'sb_csrf_token',
});

export const VERIFICATION_CHECKLIST_ITEMS = Object.freeze([
  'headlineAccuracy',
  'factualConsistency',
  'sourceCredibility',
  'reportingLocation',
  'categoryRelevance',
  'writingQuality',
  'mediaAuthenticityAndRights',
  'noDuplicateContent',
  'noMisleadingClaims',
  'noSensitivePersonalInfo',
  'noDefamatoryAllegations',
]);
