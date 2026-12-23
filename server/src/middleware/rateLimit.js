import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isProd ? 400 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'बहुत अधिक अनुरोध भेजे गए हैं। कृपया कुछ समय बाद प्रयास करें।',
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'बहुत अधिक लॉगिन/प्रमाणीकरण प्रयास। कृपया 15 मिनट बाद पुनः प्रयास करें।',
  },
});
