import { ROLES } from './constants';

export const CO_ADMIN_FEATURES = [
  { id: 'REVIEW_ARTICLES', label: 'समाचार एवं पाठक विचार समीक्षा', labelEn: 'News & reader contribution review', description: 'समाचार और Ek Vichaar योगदान जांचें, सत्यापित करें और संशोधन मांगें।', descriptionEn: 'Review, verify or reject articles and Ek Vichaar reader contributions.', to: '/editorial/submissions' },
  { id: 'MANAGE_REPORTERS', label: 'संवाददाता प्रबंधन', labelEn: 'Reporter management', description: 'आवेदन, निजी दस्तावेज़ और संवाददाता प्रोफ़ाइल प्रबंधित करें।', descriptionEn: 'Review applications and private documents, and manage reporter profiles.', to: '/editorial/reporters' },
  { id: 'MANAGE_CATEGORIES_TAGS', label: 'श्रेणियां और टैग', labelEn: 'Categories & tags', description: 'समाचार की श्रेणियां और टैग प्रबंधित करें।', descriptionEn: 'Create and manage news categories and tags.', to: '/editorial/categories' },
  { id: 'MANAGE_COMPLAINTS', label: 'शिकायत प्रबंधन', labelEn: 'Complaints', description: 'शिकायतें पढ़ें और उनका समाधान करें।', descriptionEn: 'Read, update and resolve complaints.', to: '/editorial/complaints' },
  { id: 'VIEW_ANALYTICS', label: 'एनालिटिक्स और रिपोर्ट्स', labelEn: 'Analytics & reports', description: 'आंकड़े देखें और रिपोर्ट डाउनलोड करें।', descriptionEn: 'View analytics and export reports.', to: '/editorial/analytics' },
  { id: 'MANAGE_ADS_FINANCE', label: 'विज्ञापन और वित्त', labelEn: 'Ads & finance', description: 'विज्ञापन, भुगतान, कमाई और खर्च प्रबंधित करें।', descriptionEn: 'Manage ads, invoices, payments, earnings, payouts and expenses.', to: '/editorial/finance' },
  { id: 'MANAGE_LIVE_NEWS', label: 'लाइव समाचार', labelEn: 'Live news', description: 'लैंडिंग पेज के YouTube लाइव वीडियो लिंक को प्रबंधित करें।', descriptionEn: 'Manage the landing page YouTube live video link.', to: '/editorial/live-news' },
];

export const hasPermission = (user, permission) =>
  user?.role === ROLES.ADMIN ||
  (user?.role === ROLES.CO_ADMIN && user.permissions?.includes(permission) === true);
