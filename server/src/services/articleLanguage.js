import { ArticleRevision } from '../models/index.js';
import { badRequest } from '../utils/errors.js';

// Only published revision IDs are matched by the caller; draft translations never qualify a story.
export const articleLanguageFilter = async (language) => {
  if (!language) return {};
  if (!['hi', 'en'].includes(language)) throw badRequest('Unsupported news language.');
  // English is a bilingual edition: retain both Hindi and English stories.
  if (language === 'en') return {};
  const ids = await ArticleRevision.distinct('_id', {
    $or: [
      { language },
      { [`translations.${language}.headline`]: /\S/, [`translations.${language}.content`]: /\S/ },
    ],
  });
  return { publishedRevisionId: { $in: ids } };
};

export const localizePublishedArticle = (article, language) => {
  if (!article || !language) return article;
  if (!['hi', 'en'].includes(language)) throw badRequest('Unsupported news language.');
  if (language === 'en') return { ...article, requestedLanguageAvailable: true };
  if (article.language === language) return { ...article, requestedLanguageAvailable: true };
  const translation = article.translations?.[language];
  if (!translation?.headline?.trim() || !translation?.content?.trim()) {
    return { ...article, requestedLanguageAvailable: false };
  }
  return {
    ...article,
    language,
    headline: translation.headline,
    subheadline: translation.subheadline || '',
    content: translation.content,
    summary: translation.content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260),
    requestedLanguageAvailable: true,
  };
};
