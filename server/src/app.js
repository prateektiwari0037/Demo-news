import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import { env } from './config/env.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { csrfProtection, ensureCsrfCookie } from './middleware/csrf.js';
import {
  apiRouter,
  newsSitemapHandler,
  robotsHandler,
  sitemapHandler,
} from './routes/index.js';

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-Id'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use(ensureCsrfCookie);

  // Public media directory ONLY (private verification documents are never mounted statically)
  fs.mkdirSync(env.mediaStoragePath, { recursive: true });
  fs.mkdirSync(env.privateStoragePath, { recursive: true });
  app.use(
    '/media',
    express.static(env.mediaStoragePath, {
      dotfiles: 'deny',
      index: false,
      maxAge: '7d',
    })
  );

  // SEO endpoints
  app.get('/sitemap.xml', sitemapHandler);
  app.get('/news-sitemap.xml', newsSitemapHandler);
  app.get('/robots.txt', robotsHandler);

  // API
  app.use('/api/v1', apiLimiter, csrfProtection, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
