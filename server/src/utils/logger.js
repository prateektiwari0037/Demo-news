import { env } from '../config/env.js';

const formatLog = (level, message, meta = {}) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
  return env.isProd
    ? JSON.stringify(entry)
    : `[${entry.timestamp}] ${level.toUpperCase()}: ${message}${
        Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : ''
      }`;
};

export const logger = {
  info: (message, meta) => console.log(formatLog('info', message, meta)),
  warn: (message, meta) => console.warn(formatLog('warn', message, meta)),
  error: (message, meta) => console.error(formatLog('error', message, meta)),
  debug: (message, meta) => {
    if (!env.isProd) console.debug(formatLog('debug', message, meta));
  },
};
