import crypto from 'crypto';
import sanitizeHtml from 'sanitize-html';

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

export const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

export const escapeRegex = (str) =>
  String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createSlug = (text, fallbackPrefix = 'news') => {
  const raw = String(text || '')
    .trim()
    .toLowerCase()
    .normalize('NFKC')
    // Keep ASCII letters/digits, Devanagari letters/marks, hyphens and spaces
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);

  return raw || `${fallbackPrefix}-${Date.now()}`;
};

export const normalizeSearchText = (text) =>
  String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const sanitizeRichText = (html) =>
  sanitizeHtml(String(html || ''), {
    allowedTags: [
      'h2',
      'h3',
      'h4',
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      'ul',
      'ol',
      'li',
      'blockquote',
      'a',
      'img',
      'hr',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https'],
    },
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {
        rel: 'noopener noreferrer nofollow',
        target: '_blank',
      }),
    },
  });

export const parsePagination = (query, defaultLimit = 12, maxLimit = 50) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

export const parseDurationMs = (durationStr, fallbackMs = 7 * 24 * 3600 * 1000) => {
  const match = String(durationStr || '').trim().match(/^(\d+)([smhd])$/);
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2];
  const map = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * map[unit];
};
