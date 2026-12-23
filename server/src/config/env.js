import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

const isProd = process.env.NODE_ENV === 'production';

const mongodbDnsServers = (
  process.env.MONGODB_DNS_SERVERS || '1.1.1.1,1.0.0.1'
)
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 5000),
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shabdban',
  mongodbDnsServers,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET ||
    'dev-only-insecure-access-secret-change-in-env-32chars',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    'dev-only-insecure-refresh-secret-change-in-env-32chars',
  accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || '15m',
  refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d',
  mediaStoragePath: path.resolve(
    SERVER_ROOT,
    process.env.MEDIA_STORAGE_PATH || './storage/public-media'
  ),
  privateStoragePath: path.resolve(
    SERVER_ROOT,
    process.env.PRIVATE_STORAGE_PATH || './storage/private-documents'
  ),
  maxImageSizeMb: Number(process.env.MAX_IMAGE_SIZE_MB || 5),
  maxDocumentSizeMb: Number(process.env.MAX_DOCUMENT_SIZE_MB || 10),
  maxEkVichaarMediaSizeMb: Number(process.env.MAX_EK_VICHAAR_MEDIA_SIZE_MB || 50),
  maxReelVideoSizeMb: Number(process.env.MAX_REEL_VIDEO_SIZE_MB || 100),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: process.env.EMAIL_FROM || 'noreply@shabdban.local',
};

if (isProd) {
  if (
    env.jwtAccessSecret.startsWith('dev-only') ||
    env.jwtRefreshSecret.startsWith('dev-only')
  ) {
    throw new Error(
      'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production.'
    );
  }
}
