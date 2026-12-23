import { Router } from 'express';
import { authService } from '../services/authService.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/schemas.js';
import { COOKIE_NAMES } from '../constants/index.js';
import { env } from '../config/env.js';
import { asyncHandler, sendSuccess } from '../utils/http.js';
import { parseDurationMs } from '../utils/strings.js';

const router = Router();

const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: parseDurationMs(env.accessTokenExpiry, 15 * 60 * 1000),
    path: '/',
  });
  res.cookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: parseDurationMs(env.refreshTokenExpiry, 7 * 24 * 3600 * 1000),
    path: '/api/v1/auth',
  });
};

const clearAuthCookies = (res) => {
  res.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, { path: '/' });
  res.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, { path: '/api/v1/auth' });
};

const reqMeta = (req) => ({
  userAgent: req.headers['user-agent'] || '',
  ipAddress: req.ip || '',
  requestId: req.requestId || '',
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req.body, reqMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(
      res,
      {
        user: result.user,
        ...(result.devVerificationToken
          ? { devVerificationToken: result.devVerificationToken }
          : {}),
      },
      'पंजीकरण सफल रहा। कृपया अपना ईमेल सत्यापित करें।',
      201
    );
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body, reqMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, { user: result.user }, 'लॉगिन सफल रहा।');
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
    const result = await authService.refresh(rawRefresh, reqMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, { user: result.user }, 'सत्र नवीनीकृत किया गया।');
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
    await authService.logout(rawRefresh, req.user?._id || null, reqMeta(req));
    clearAuthCookies(res);
    return sendSuccess(res, null, 'लॉगआउट सफल रहा।');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const profile = await authService.getCurrentUser(req.user._id);
    return sendSuccess(res, profile);
  })
);

router.post(
  '/verify-email',
  authLimiter,
  validate(verifyEmailSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.verifyEmail(req.body.token);
    return sendSuccess(res, result, 'ईमेल सफलतापूर्वक सत्यापित हो गया।');
  })
);

router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body.email);
    return sendSuccess(
      res,
      result,
      'यदि यह ईमेल पंजीकृत है, तो रीसेट निर्देश भेजे गए हैं।'
    );
  })
);

router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(
      req.body.token,
      req.body.password,
      reqMeta(req)
    );
    clearAuthCookies(res);
    return sendSuccess(res, result, 'पासवर्ड सफलतापूर्वक रीसेट हो गया। कृपया लॉगिन करें।');
  })
);

export default router;
