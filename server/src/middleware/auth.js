import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { ACCOUNT_STATUS, COOKIE_NAMES } from '../constants/index.js';
import { env } from '../config/env.js';
import { forbidden, unauthorized } from '../utils/errors.js';

const extractAccessToken = (req) => {
  if (req.cookies && req.cookies[COOKIE_NAMES.ACCESS_TOKEN]) {
    return req.cookies[COOKIE_NAMES.ACCESS_TOKEN];
  }
  return null;
};

/**
 * Verifies JWT signature AND fetches current User record from MongoDB so that
 * role changes, revocations, or suspensions take immediate effect.
 */
export const authenticate = async (req, _res, next) => {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      return next(unauthorized('कृपया जारी रखने के लिए लॉगिन करें।'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtAccessSecret);
    } catch {
      return next(unauthorized('सत्र टोकन अमान्य या समाप्त हो गया है।', 'TOKEN_EXPIRED'));
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return next(unauthorized('उपयोगकर्ता खाता उपलब्ध नहीं है।'));
    }

    if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
      return next(
        forbidden('आपका खाता सक्रिय नहीं है या निलंबित कर दिया गया है।', 'ACCOUNT_INACTIVE')
      );
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

export const optionalAuth = async (req, _res, next) => {
  try {
    const token = extractAccessToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub);
    if (user && user.accountStatus === ACCOUNT_STATUS.ACTIVE) {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional tokens
  }
  return next();
};

export const authorize =
  (...allowedRoles) =>
  (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized('प्रमाणीकरण आवश्यक है।'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(forbidden('आपको इस कार्य को करने की अनुमति नहीं है।'));
    }
    return next();
  };
