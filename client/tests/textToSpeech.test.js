import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildNarrationChunks,
  chunkTextIntoSentences,
  detectContentLanguage,
  filterVoicesForLanguage,
  htmlToPlainText,
  loadTtsPreferences,
  resolveArticleLanguages,
  saveTtsPreferences,
  selectBestVoice,
  TTS_STORAGE_KEY,
} from '../src/utils/textToSpeech';

describe('ShabdBan Text-to-Speech Utilities', () => {
  beforeEach(() => {
    const store = {};
    globalThis.window = {
      localStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
          store[k] = String(v);
        },
        clear: () => {
          Object.keys(store).forEach((k) => delete store[k]);
        },
      },
    };
  });

  it('strips HTML tags, scripts, and normalizes whitespace', () => {
    const html =
      '<h2>मुख्य समाचार</h2><p>लखनऊ में <strong>नई परियोजना</strong> शुरू हुई।</p><script>alert(1)</script>';
    const plain = htmlToPlainText(html);
    expect(plain).toBe('मुख्य समाचार लखनऊ में नई परियोजना शुरू हुई।');
    expect(plain).not.toContain('<script>');
    expect(plain).not.toContain('alert');
  });

  it('chunks long Hindi and English articles into manageable sentences', () => {
    const hiText = 'पहला वाक्य यहाँ है। दूसरा वाक्य भी यहाँ है। '.repeat(12);
    const chunks = chunkTextIntoSentences(hiText, 120);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(120);
    }
  });

  it('orders narration chunks as Headline -> Subheadline -> Body', () => {
    const chunks = buildNarrationChunks({
      headline: 'बड़ी खबर',
      subheadline: 'उप-शीर्षक',
      content: '<p>पहला वाक्य। दूसरा वाक्य।</p>',
    });
    expect(chunks[0]).toBe('बड़ी खबर');
    expect(chunks[1]).toBe('उप-शीर्षक');
    expect(chunks[2]).toContain('पहला वाक्य');
  });

  it('detects Hindi vs English content accurately', () => {
    expect(detectContentLanguage('लखनऊ में मेट्रो विस्तार परियोजना')).toBe('hi');
    expect(detectContentLanguage('Lucknow Metro expansion project approved')).toBe('en');
  });

  it('resolves bilingual versions and keeps missing translation null', () => {
    const hiOnly = resolveArticleLanguages({
      language: 'hi',
      headline: 'हिंदी शीर्षक',
      content: '<p>हिंदी सामग्री</p>',
    });
    expect(hiOnly.primaryLang).toBe('hi');
    expect(hiOnly.versions.hi).toBeTruthy();
    expect(hiOnly.versions.en).toBeNull();

    const bilingual = resolveArticleLanguages({
      language: 'hi',
      headline: 'हिंदी शीर्षक',
      content: '<p>हिंदी सामग्री</p>',
      translations: {
        en: { headline: 'English Headline', subheadline: '', content: '<p>English body</p>' },
      },
    });
    expect(bilingual.versions.hi).toBeTruthy();
    expect(bilingual.versions.en?.headline).toBe('English Headline');
  });

  it('strictly filters voices by language and prefers hi-IN / en-IN without cross-language fallback', () => {
    const voices = [
      { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
      { name: 'Microsoft Neerja', lang: 'en-IN', voiceURI: 'en-in' },
      { name: 'Google हिन्दी', lang: 'hi-IN', voiceURI: 'hi-in' },
      { name: 'French Voice', lang: 'fr-FR', voiceURI: 'fr-fr' },
    ];

    expect(filterVoicesForLanguage(voices, 'hi')).toHaveLength(1);
    expect(selectBestVoice(voices, 'hi')?.voiceURI).toBe('hi-in');
    expect(selectBestVoice(voices, 'en')?.voiceURI).toBe('en-in');

    // Missing Hindi voices must return null rather than falling back to English/French
    const noHindi = voices.filter((v) => !v.lang.startsWith('hi'));
    expect(selectBestVoice(noHindi, 'hi')).toBeNull();
  });

  it('persists and validates localStorage TTS preferences safely', () => {
    saveTtsPreferences({ lang: 'en', rate: 1.5, volume: 0.8, voiceURI: 'en-in' });
    const loaded = loadTtsPreferences();
    expect(loaded).toEqual({ lang: 'en', rate: 1.5, volume: 0.8, voiceURI: 'en-in' });

    // Corrupted/invalid preferences fall back safely
    window.localStorage.setItem(
      TTS_STORAGE_KEY,
      JSON.stringify({ lang: 'fr', rate: 99, volume: -5, voiceURI: 123 })
    );
    expect(loadTtsPreferences()).toEqual({ lang: null, rate: 1, volume: 1, voiceURI: '' });
  });
});
