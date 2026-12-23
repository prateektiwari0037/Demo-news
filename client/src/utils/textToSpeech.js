export const TTS_SPEEDS = [0.75, 1, 1.25, 1.5, 2];
export const TTS_STORAGE_KEY = 'sb_tts_prefs';

export const isSpeechSynthesisSupported = () =>
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  typeof window.SpeechSynthesisUtterance !== 'undefined';

/**
 * Converts sanitized article HTML to clean plain text for speech synthesis.
 * Never executes HTML or scripts.
 */
export const htmlToPlainText = (html = '') => {
  if (!html) return '';
  if (typeof document !== 'undefined') {
    const div = document.createElement('div');
    div.innerHTML = String(html);
    div.querySelectorAll('script, style, noscript, iframe').forEach((el) => el.remove());
    return (div.textContent || div.innerText || '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Splits long article text into sentence-based chunks (~220 chars max)
 * so Chrome/Edge/Safari Web Speech engines never stall on long utterances.
 */
export const chunkTextIntoSentences = (text = '', maxLen = 220) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Split on Devanagari danda (।), period, exclamation, question mark
  const rawParts = clean
    .split(/(?<=[।.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  for (const part of rawParts) {
    if (part.length <= maxLen) {
      chunks.push(part);
      continue;
    }
    // Split overly long sentences by comma/semicolon or word boundary
    const words = part.split(/\s+/);
    let buf = '';
    for (const w of words) {
      if ((buf ? `${buf} ${w}` : w).length > maxLen) {
        if (buf) chunks.push(buf);
        buf = w;
      } else {
        buf = buf ? `${buf} ${w}` : w;
      }
    }
    if (buf) chunks.push(buf);
  }
  return chunks;
};

/**
 * Builds ordered narration chunks: 1. Headline, 2. Subheadline, 3. Main body.
 */
export const buildNarrationChunks = ({ headline = '', subheadline = '', content = '' }) => {
  const chunks = [];
  const cleanHeadline = htmlToPlainText(headline);
  const cleanSub = htmlToPlainText(subheadline);
  const cleanBody = htmlToPlainText(content);

  if (cleanHeadline) chunks.push(cleanHeadline);
  if (cleanSub) chunks.push(cleanSub);
  if (cleanBody) chunks.push(...chunkTextIntoSentences(cleanBody));
  return chunks;
};

/**
 * Detects whether text is predominantly Devanagari (Hindi) or Latin (English).
 */
export const detectContentLanguage = (text = '', fallback = 'hi') => {
  const str = String(text || '');
  const devanagariMatches = str.match(/[\u0900-\u097F]/g) || [];
  const latinMatches = str.match(/[A-Za-z]/g) || [];
  if (devanagariMatches.length === 0 && latinMatches.length === 0) return fallback;
  return devanagariMatches.length >= latinMatches.length ? 'hi' : 'en';
};

/**
 * Resolves available Hindi and English content versions from a published article.
 */
export const resolveArticleLanguages = (article) => {
  if (!article) return { primaryLang: 'hi', versions: { hi: null, en: null } };

  const primaryLang =
    article.language === 'en' || article.language === 'hi'
      ? article.language
      : detectContentLanguage(`${article.headline} ${article.content}`, 'hi');

  const versions = { hi: null, en: null };
  if (article.headline || article.content) {
    versions[primaryLang] = {
      headline: article.headline || '',
      subheadline: article.subheadline || '',
      content: article.content || '',
    };
  }

  for (const langKey of ['hi', 'en']) {
    const tr = article.translations?.[langKey];
    if (tr && (tr.headline || tr.content)) {
      versions[langKey] = {
        headline: tr.headline || article.headline || '',
        subheadline: tr.subheadline || '',
        content: tr.content || '',
      };
    }
  }

  return { primaryLang, versions };
};

/**
 * Filters voices strictly for Hindi (hi-IN / hi) or English (en-IN preferred, then en-*).
 * Never returns an unrelated language voice.
 */
export const filterVoicesForLanguage = (voices = [], lang = 'hi') => {
  const targetPrefix = lang === 'en' ? 'en' : 'hi';
  return voices.filter((v) =>
    String(v.lang || '')
      .toLowerCase()
      .startsWith(targetPrefix)
  );
};

export const selectBestVoice = (voices = [], lang = 'hi', preferredVoiceURI = '') => {
  const matching = filterVoicesForLanguage(voices, lang);
  if (matching.length === 0) return null;

  if (preferredVoiceURI) {
    const exact = matching.find((v) => v.voiceURI === preferredVoiceURI);
    if (exact) return exact;
  }

  const preferredTag = lang === 'en' ? 'en-in' : 'hi-in';
  const regionMatch = matching.find(
    (v) => String(v.lang || '').toLowerCase() === preferredTag
  );
  if (regionMatch) return regionMatch;

  return matching[0];
};

export const loadTtsPreferences = () => {
  const defaults = { lang: null, rate: 1, volume: 1, voiceURI: '' };
  try {
    const raw = window.localStorage.getItem(TTS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const rate = TTS_SPEEDS.includes(Number(parsed.rate)) ? Number(parsed.rate) : 1;
    const rawVol = Number(parsed.volume);
    const volume =
      Number.isFinite(rawVol) && rawVol >= 0 && rawVol <= 1 ? rawVol : 1;
    const lang = parsed.lang === 'hi' || parsed.lang === 'en' ? parsed.lang : null;
    const voiceURI = typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '';
    return { lang, rate, volume, voiceURI };
  } catch {
    return defaults;
  }
};

export const saveTtsPreferences = (patch) => {
  try {
    const current = loadTtsPreferences();
    const next = { ...current, ...patch };
    window.localStorage.setItem(TTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
};
