export const ROLES = {
  READER: 'READER',
  REPORTER: 'REPORTER',
  CO_ADMIN: 'CO_ADMIN',
  ADMIN: 'ADMIN',
};

export const ROLE_LABELS = {
  READER: 'पाठक',
  REPORTER: 'संवाददाता',
  CO_ADMIN: 'सह-संपादक (Co-Admin)',
  ADMIN: 'मुख्य संपादक (Admin)',
};

export const ARTICLE_STATUS_LABELS = {
  DRAFT: 'ड्राफ्ट',
  SUBMITTED: 'जमा किया गया',
  UNDER_REVIEW: 'समीक्षाधीन',
  CHANGES_REQUESTED: 'संशोधन अपेक्षित',
  VERIFIED: 'सत्यापित',
  REJECTED: 'अस्वीकृत',
  PUBLISHED: 'प्रकाशित',
  UNPUBLISHED: 'अप्रकाशित',
  ARCHIVED: 'संग्रहीत',
};

export const ARTICLE_STATUS_COLORS = {
  DRAFT: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-300',
  UNDER_REVIEW: 'bg-blue-50 text-blue-800 border-blue-300',
  CHANGES_REQUESTED: 'bg-orange-50 text-orange-800 border-orange-300',
  VERIFIED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  REJECTED: 'bg-red-50 text-red-800 border-red-300',
  PUBLISHED: 'bg-green-50 text-green-900 border-green-400',
  UNPUBLISHED: 'bg-stone-100 text-stone-700 border-stone-300',
  ARCHIVED: 'bg-zinc-100 text-zinc-700 border-zinc-300',
};

export const CHECKLIST_LABELS = {
  headlineAccuracy: 'शीर्षक सटीक और भ्रामक नहीं है',
  factualConsistency: 'तथ्यात्मक संगति की जांच की गई',
  sourceCredibility: 'स्रोत विश्वसनीय और दर्ज हैं',
  reportingLocation: 'रिपोर्टिंग स्थान सही है',
  categoryRelevance: 'श्रेणी चयन उपयुक्त है',
  writingQuality: 'भाषा, वर्तनी और पत्रकारिता गुणवत्ता उचित है',
  mediaAuthenticityAndRights: 'चित्र/मीडिया प्रामाणिक एवं अधिकार-सम्मत है',
  noDuplicateContent: 'कोई दोहराव या नकल सामग्री नहीं है',
  noMisleadingClaims: 'कोई भ्रामक या असत्यापित दावा नहीं है',
  noSensitivePersonalInfo: 'कोई संवेदनशील निजी जानकारी उजागर नहीं है',
  noDefamatoryAllegations: 'मानहानि या हानिकारक आरोप नहीं हैं',
};

export const formatHindiDate = (dateValue, includeTime = false) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  const opts = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  };
  return new Intl.DateTimeFormat('hi-IN', opts).format(date);
};

export const getRoleDashboardPath = (role) => {
  if (role === ROLES.ADMIN) return '/admin';
  if (role === ROLES.CO_ADMIN) return '/editorial';
  if (role === ROLES.REPORTER) return '/reporter';
  return '/reader';
};
