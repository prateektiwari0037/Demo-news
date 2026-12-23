export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const badRequest = (message, details = null, code = 'BAD_REQUEST') =>
  new AppError(message, 400, code, details);

export const unauthorized = (message = 'Authentication required', code = 'UNAUTHORIZED') =>
  new AppError(message, 401, code);

export const forbidden = (message = 'Insufficient permissions', code = 'FORBIDDEN') =>
  new AppError(message, 403, code);

export const notFound = (message = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(message, 404, code);

export const conflict = (message = 'Resource conflict', code = 'CONFLICT') =>
  new AppError(message, 409, code);

export const tooManyRequests = (message = 'Too many requests', code = 'RATE_LIMITED') =>
  new AppError(message, 429, code);
