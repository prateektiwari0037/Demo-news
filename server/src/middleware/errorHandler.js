import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    requestId: req.requestId,
  });
};

export const errorHandler = (err, req, res, _next) => {
  let statusCode = err instanceof AppError ? err.statusCode : err.status || 500;
  let code = err instanceof AppError ? err.code : err.code || 'INTERNAL_ERROR';
  let message = err.message || 'आंतरिक सर्वर त्रुटि।';
  let details = err instanceof AppError ? err.details : null;

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `यह ${field} पहले से मौजूद है।`;
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'अमान्य संसाधन पहचानकर्ता (ID)।';
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(', ');
  }

  // Multer file size error
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    code = 'FILE_TOO_LARGE';
    message = 'फ़ाइल का आकार निर्धारित सीमा से अधिक है।';
  }

  // JSON parse error
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'अमान्य JSON अनुरोध।';
  }

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      error: err.message,
      stack: env.isProd ? undefined : err.stack,
    });
    if (env.isProd) {
      message = 'कुछ गलत हो गया। कृपया बाद में पुनः प्रयास करें।';
    }
  }

  const body = {
    success: false,
    code,
    message,
    requestId: req.requestId,
  };
  if (details) body.details = details;
  if (!env.isProd && statusCode >= 500) body.stack = err.stack;

  res.status(statusCode).json(body);
};
