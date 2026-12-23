import { AuditLog } from '../models/index.js';
import { logger } from '../utils/logger.js';

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'refreshToken',
  'refreshTokenHash',
  'accessToken',
  'token',
  'tokenHash',
  'confidentialNotes',
]);

const redactObject = (value) => {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redactObject);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = REDACTED_KEYS.has(k) ? '[REDACTED]' : redactObject(v);
  }
  return out;
};

export const recordAuditLog = async (
  {
    actorId = null,
    action,
    entityType,
    entityId = '',
    previousState = null,
    newState = null,
    requestId = '',
    ipAddress = '',
  },
  session = null
) => {
  try {
    const doc = {
      actorId,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      previousState: redactObject(previousState),
      newState: redactObject(newState),
      requestId,
      ipAddress,
    };
    if (session) {
      await AuditLog.create([doc], { session });
    } else {
      await AuditLog.create(doc);
    }
  } catch (err) {
    logger.error('Failed to record audit log', {
      action,
      entityType,
      error: err.message,
    });
  }
};
