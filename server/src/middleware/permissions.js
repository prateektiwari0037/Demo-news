import { ROLES } from '../constants/index.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export const hasPermission = (user, permission) =>
  user?.role === ROLES.ADMIN ||
  (user?.role === ROLES.CO_ADMIN && user.permissions?.includes(permission) === true);

// Admins retain full access. Co-admins must have an explicit grant.
export const requirePermission = (...permissions) => (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (!permissions.some((permission) => hasPermission(req.user, permission))) {
    return next(forbidden('Your admin has not enabled this feature for your account.'));
  }
  return next();
};

// Shared CMS routes keep their existing role/ownership checks for reporters.
export const requireCoAdminPermission = (...permissions) => (req, res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== ROLES.CO_ADMIN) return next();
  return requirePermission(...permissions)(req, res, next);
};
