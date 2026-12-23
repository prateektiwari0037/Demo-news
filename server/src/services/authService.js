import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import {
  User,
  Session,
  AuthToken,
  ReporterProfile,
} from '../models/index.js';
import {
  ACCOUNT_STATUS,
  AUTH_TOKEN_TYPE,
  ROLES,
} from '../constants/index.js';
import { env } from '../config/env.js';
import {
  badRequest,
  conflict,
  forbidden,
  unauthorized,
} from '../utils/errors.js';
import {
  hashToken,
  normalizeEmail,
  parseDurationMs,
  randomToken,
} from '../utils/strings.js';
import { recordAuditLog } from './auditService.js';
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './emailService.js';

const BCRYPT_ROUNDS = 12;

export const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    env.jwtAccessSecret,
    { expiresIn: env.accessTokenExpiry }
  );

export const signRefreshToken = (user, familyId, jti) =>
  jwt.sign(
    {
      sub: String(user._id),
      fid: familyId,
      jti,
    },
    env.jwtRefreshSecret,
    { expiresIn: env.refreshTokenExpiry }
  );

const createSessionTokens = async (user, { userAgent = '', ipAddress = '' }, existingFamilyId = null) => {
  const familyId = existingFamilyId || crypto.randomUUID();
  const jti = randomToken(16);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, familyId, jti);
  const refreshTokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + parseDurationMs(env.refreshTokenExpiry));

  await Session.create({
    userId: user._id,
    familyId,
    refreshTokenHash,
    userAgent: String(userAgent || '').slice(0, 300),
    ipAddress: String(ipAddress || '').slice(0, 64),
    expiresAt,
  });

  return { accessToken, refreshToken, refreshTokenHash, expiresAt };
};

export const authService = {
  async register({ fullName, email, password, phone = '' }, meta = {}) {
    const normalized = normalizeEmail(email);
    const existing = await User.findOne({ email: normalized });
    if (existing) {
      throw conflict('इस ईमेल से पहले से खाता मौजूद है।');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    // Public registration strictly assigns READER role
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalized,
      passwordHash,
      phone: phone.trim(),
      role: ROLES.READER,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: false,
    });

    const rawVerifyToken = randomToken(32);
    await AuthToken.create({
      userId: user._id,
      type: AUTH_TOKEN_TYPE.EMAIL_VERIFICATION,
      tokenHash: hashToken(rawVerifyToken),
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    });

    await sendVerificationEmail(user.email, user.fullName, rawVerifyToken);
    const tokens = await createSessionTokens(user, meta);

    await recordAuditLog({
      actorId: user._id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id,
      newState: { email: user.email, role: user.role },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return {
      user: user.toJSON(),
      ...tokens,
      ...(env.isProd ? {} : { devVerificationToken: rawVerifyToken }),
    };
  },

  async login({ email, password }, meta = {}) {
    const normalized = normalizeEmail(email);
    const user = await User.findOne({ email: normalized }).select('+passwordHash');
    if (!user) {
      throw unauthorized('ईमेल या पासवर्ड गलत है।');
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      throw unauthorized('ईमेल या पासवर्ड गलत है।');
    }

    if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
      throw forbidden('आपका खाता निलंबित कर दिया गया है। कृपया संपादक से संपर्क करें।', 'ACCOUNT_SUSPENDED');
    }
    if (user.accountStatus === ACCOUNT_STATUS.REVOKED) {
      throw forbidden('आपके खाते की पहुँच रद्द कर दी गई है।', 'ACCOUNT_REVOKED');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await createSessionTokens(user, meta);

    await recordAuditLog({
      actorId: user._id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return { user: user.toJSON(), ...tokens };
  },

  async refresh(rawRefreshToken, meta = {}) {
    if (!rawRefreshToken) {
      throw unauthorized('सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
    }

    let payload;
    try {
      payload = jwt.verify(rawRefreshToken, env.jwtRefreshSecret);
    } catch {
      throw unauthorized('अमान्य या समाप्त सत्र टोकन।');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const session = await Session.findOne({ refreshTokenHash: tokenHash });

    if (!session) {
      throw unauthorized('सत्र नहीं मिला। कृपया पुनः लॉगिन करें।');
    }

    // Reuse detection: if token was already rotated/revoked, invalidate entire family
    if (session.revokedAt) {
      await Session.updateMany(
        { familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      await recordAuditLog({
        actorId: session.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entityType: 'Session',
        entityId: session._id,
        newState: { familyId: session.familyId },
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
      });
      throw unauthorized('संदिग्ध सत्र गतिविधि का पता चला। कृपया पुनः लॉगिन करें।');
    }

    if (session.expiresAt < new Date()) {
      session.revokedAt = new Date();
      await session.save();
      throw unauthorized('सत्र की समय सीमा समाप्त हो गई है।');
    }

    const user = await User.findById(payload.sub);
    if (!user || user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
      session.revokedAt = new Date();
      await session.save();
      throw forbidden('खाता सक्रिय नहीं है।', 'ACCOUNT_INACTIVE');
    }

    const next = await createSessionTokens(user, meta, session.familyId);
    session.revokedAt = new Date();
    session.replacedByTokenHash = next.refreshTokenHash;
    await session.save();

    return { user: user.toJSON(), ...next };
  },

  async logout(rawRefreshToken, userId = null, meta = {}) {
    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await Session.updateOne(
        { refreshTokenHash: tokenHash },
        { $set: { revokedAt: new Date() } }
      );
    }
    if (userId) {
      await recordAuditLog({
        actorId: userId,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: userId,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
      });
    }
  },

  async revokeAllUserSessions(userId) {
    await Session.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  },

  async verifyEmail(rawToken) {
    if (!rawToken) throw badRequest('सत्यापन टोकन आवश्यक है।');
    const tokenDoc = await AuthToken.findOne({
      tokenHash: hashToken(rawToken),
      type: AUTH_TOKEN_TYPE.EMAIL_VERIFICATION,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!tokenDoc) {
      throw badRequest('अमान्य या समाप्त सत्यापन टोकन।');
    }

    tokenDoc.usedAt = new Date();
    await tokenDoc.save();
    await User.findByIdAndUpdate(tokenDoc.userId, { emailVerified: true });
    return { verified: true };
  },

  async forgotPassword(email) {
    const normalized = normalizeEmail(email);
    const user = await User.findOne({ email: normalized });
    // Always return neutral response to prevent email enumeration
    if (!user) return { sent: true };

    const rawResetToken = randomToken(32);
    await AuthToken.create({
      userId: user._id,
      type: AUTH_TOKEN_TYPE.PASSWORD_RESET,
      tokenHash: hashToken(rawResetToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    await sendPasswordResetEmail(user.email, user.fullName, rawResetToken);
    return {
      sent: true,
      ...(env.isProd ? {} : { devResetToken: rawResetToken }),
    };
  },

  async resetPassword(rawToken, newPassword, meta = {}) {
    if (!rawToken) throw badRequest('रीसेट टोकन आवश्यक है।');
    const tokenDoc = await AuthToken.findOne({
      tokenHash: hashToken(rawToken),
      type: AUTH_TOKEN_TYPE.PASSWORD_RESET,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!tokenDoc) {
      throw badRequest('अमान्य या समाप्त रीसेट टोकन।');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await User.findByIdAndUpdate(tokenDoc.userId, { passwordHash });
    tokenDoc.usedAt = new Date();
    await tokenDoc.save();

    // Revoke all active sessions after password reset
    await this.revokeAllUserSessions(tokenDoc.userId);

    await recordAuditLog({
      actorId: tokenDoc.userId,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: tokenDoc.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return { reset: true };
  },

  async getCurrentUser(userId) {
    const user = await User.findById(userId);
    if (!user) throw unauthorized('उपयोगकर्ता नहीं मिला।');
    let reporterProfile = null;
    if (user.role === ROLES.REPORTER) {
      reporterProfile = await ReporterProfile.findOne({ userId: user._id })
        .populate('stateId', 'name nameHindi slug')
        .populate('districtId', 'name nameHindi slug');
    }
    return {
      ...user.toJSON(),
      reporterProfile,
    };
  },
};
