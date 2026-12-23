import { badRequest } from '../utils/errors.js';

export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(badRequest('इनपुट सत्यापन विफल रहा।', details, 'VALIDATION_ERROR'));
    }
    req[source] = result.data;
    return next();
  };
