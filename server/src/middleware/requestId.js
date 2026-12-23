import crypto from 'crypto';

export const requestIdMiddleware = (req, res, next) => {
  const id = req.headers['x-request-id'] || crypto.randomUUID();
  req.requestId = String(id).slice(0, 100);
  res.setHeader('X-Request-Id', req.requestId);
  next();
};
