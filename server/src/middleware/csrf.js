import crypto from 'crypto';
import { COOKIE_NAMES } from '../constants/index.js';
import { env } from '../config/env.js';
import { forbidden } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const ensureCsrfCookie = (req, res, next) => {
  if (!req.cookies || !req.cookies[COOKIE_NAMES.CSRF_TOKEN]) {
    const token = crypto.randomBytes(24).toString('hex');
    res.cookie(COOKIE_NAMES.CSRF_TOKEN, token, {
      httpOnly: false, // readable by SPA to mirror in X-CSRF-Token header
      secure: env.cookieSecure,
      sameSite: env.cookieSameSite,
      path: '/',
    });
  }
  next();
};

export const csrfProtection = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  // Origin check when present
  const origin = req.headers.origin;
  if (origin && env.isProd && origin !== env.clientUrl) {
    return next(forbidden('अमान्य अनुरोध स्रोत (CSRF सुरक्षा)।', 'CSRF_ORIGIN_MISMATCH'));
  }

  // Double-submit cookie check if session cookie is present
  const hasAuthCookie =
    Boolean(req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN]) ||
    Boolean(req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN]);

  if (!hasAuthCookie) {
    return next();
  }

  const cookieToken = req.cookies?.[COOKIE_NAMES.CSRF_TOKEN];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(forbidden('CSRF टोकन सत्यापन विफल।', 'CSRF_INVALID'));
  }

  return next();
};
