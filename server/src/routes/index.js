import { Router } from 'express';
import authRoutes from './authRoutes.js';
import publicRoutes from './publicRoutes.js';
import readerRoutes from './readerRoutes.js';
import reporterRoutes from './reporterRoutes.js';
import editorialRoutes from './editorialRoutes.js';
import adminRoutes from './adminRoutes.js';
import cmsRoutes from './cmsRoutes.js';
import engagementRoutes from './engagementRoutes.js';
import monetizationAdminRoutes from './monetizationAdminRoutes.js';
import reporterFinanceRoutes from './reporterFinanceRoutes.js';
import publicAdsRoutes from './publicAdsRoutes.js';
import ekVichaarRoutes from './ekVichaarRoutes.js';
import { Article, Category, Location } from '../models/index.js';
import { ARTICLE_STATUS } from '../constants/index.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/http.js';

const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'shabdban-api',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/public', publicRoutes);
apiRouter.use('/', publicRoutes);
apiRouter.use('/', readerRoutes);
apiRouter.use('/', engagementRoutes);
apiRouter.use('/reporter/finance', reporterFinanceRoutes);
apiRouter.use('/reporter', reporterRoutes);
apiRouter.use('/editorial', editorialRoutes);
apiRouter.use('/admin/finance', monetizationAdminRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/public/ads', publicAdsRoutes);
apiRouter.use('/', ekVichaarRoutes);
apiRouter.use('/', cmsRoutes);

export { apiRouter };

export const sitemapHandler = asyncHandler(async (_req, res) => {
  const [articles, categories, locations] = await Promise.all([
    Article.find({
      status: ARTICLE_STATUS.PUBLISHED,
      deletedAt: null,
      publishedAt: { $lte: new Date() },
    })
      .sort({ publishedAt: -1 })
      .limit(500)
      .select('slug updatedAt publishedAt')
      .lean(),
    Category.find({ isActive: true }).select('slug updatedAt').lean(),
    Location.find({ isActive: true })
      .populate('parentId', 'slug')
      .select('slug type parentId updatedAt')
      .lean(),
  ]);

  const base = env.clientUrl.replace(/\/$/, '');
  const urls = [
    `<url><loc>${base}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${base}/latest</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
    `<url><loc>${base}/breaking</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
    ...categories.map(
      (c) =>
        `<url><loc>${base}/category/${encodeURIComponent(c.slug)}</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`
    ),
    ...locations
      .filter((l) => l.type === 'STATE')
      .map(
        (s) =>
          `<url><loc>${base}/state/${encodeURIComponent(s.slug)}</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`
      ),
    ...locations
      .filter((l) => l.type === 'DISTRICT' && l.parentId?.slug)
      .map(
        (d) =>
          `<url><loc>${base}/district/${encodeURIComponent(d.parentId.slug)}/${encodeURIComponent(d.slug)}</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`
      ),
    ...articles.map(
      (a) =>
        `<url><loc>${base}/news/${encodeURIComponent(a.slug)}</loc><lastmod>${new Date(
          a.updatedAt || a.publishedAt || Date.now()
        ).toISOString()}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  return res.send(xml);
});

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Google News Sitemap (48-hour window per Google News guidelines)
export const newsSitemapHandler = asyncHandler(async (_req, res) => {
  const twoDaysAgo = new Date(Date.now() - 48 * 3600 * 1000);
  const articles = await Article.find({
    status: ARTICLE_STATUS.PUBLISHED,
    deletedAt: null,
    publishedAt: { $gte: twoDaysAgo, $lte: new Date() },
    publishedRevisionId: { $ne: null },
  })
    .sort({ publishedAt: -1 })
    .limit(1000)
    .populate('publishedRevisionId', 'headline language')
    .lean();

  const base = env.clientUrl.replace(/\/$/, '');
  const items = articles
    .filter((a) => a.publishedRevisionId?.headline)
    .map((a) => {
      const lang = a.language === 'en' ? 'en' : 'hi';
      return `  <url>
    <loc>${base}/news/${encodeURIComponent(a.slug)}</loc>
    <news:news>
      <news:publication>
        <news:name>ShabdBan</news:name>
        <news:language>${lang}</news:language>
      </news:publication>
      <news:publication_date>${new Date(a.publishedAt).toISOString()}</news:publication_date>
      <news:title>${escapeXml(a.publishedRevisionId.headline)}</news:title>
    </news:news>
  </url>`;
    });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${items.join('\n')}\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  return res.send(xml);
});

export const robotsHandler = (_req, res) => {
  const base = env.clientUrl.replace(/\/$/, '');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /editorial',
      'Disallow: /reporter',
      'Disallow: /reader',
      'Disallow: /api/',
      'Disallow: /search',
      `Sitemap: ${base}/sitemap.xml`,
      `Sitemap: ${base}/news-sitemap.xml`,
    ].join('\n')
  );
};
