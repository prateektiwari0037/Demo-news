import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import {
  Bookmark,
  ChevronRight,
  Clock,
  Flag,
  MapPin,
  Printer,
  Share2,
  User as UserIcon,
  AlertTriangle,
  Copy,
} from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ArticleCard } from '../../components/news/ArticleCard';
import { ArticleReactions } from '../../components/news/ArticleReactions';
import { AdSlot } from '../../components/news/AdSlot';
import { NewsAudioPlayer } from '../../components/news/NewsAudioPlayer';
import { SeoMeta } from '../../components/common/SeoMeta';
import { DemoBadge } from '../../components/common/StatusBadge';
import { getYouTubeEmbedUrl } from '../../utils/youtube';

export const ArticleDetailPage = () => {
  const { slug } = useParams();
  const { user } = useAuth();
  const { lang, t, pickName, formatDate } = useLanguage();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState('');
  const [bookmarked, setBookmarked] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fontSize, setFontSize] = useState('md'); // sm | md | lg

  const { data, isLoading, error } = useQuery({
    queryKey: ['article-detail', slug, lang],
    queryFn: async () => (await api.get(`/news/${slug}`, { params: { language: lang } })).data.data,
  });

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollTop = doc.scrollTop || document.body.scrollTop;
      const scrollHeight = doc.scrollHeight - doc.clientHeight;
      setProgress(scrollHeight > 0 ? Math.min(100, Math.round((scrollTop / scrollHeight) * 100)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bookmarkMutation = useMutation({
    mutationFn: async (articleId) => {
      if (bookmarked) {
        await api.delete(`/reader/bookmarks/${articleId}`);
        return false;
      }
      await api.post(`/reader/bookmarks/${articleId}`);
      return true;
    },
    onSuccess: (state) => {
      setBookmarked(state);
      setFeedback(state ? t('समाचार सहेजा गया।', 'Article saved.') : t('बुकमार्क हटाया गया।', 'Bookmark removed.'));
      qc.invalidateQueries({ queryKey: ['reader-bookmarks', lang] });
      setTimeout(() => setFeedback(''), 3000);
    },
    onError: (err) => setFeedback(getErrorMessage(err)),
  });

  const article = data?.article;
  const videoEmbedUrl = getYouTubeEmbedUrl(article?.youtubeVideoUrl);
  const related = data?.related || [];

  // Record reading history for authenticated readers (view + debounced scroll progress)
  useEffect(() => {
    if (!user || !article?._id) return;
    api.put(`/reader/history/${article._id}`, { progressPercent: Math.max(5, progress) }).catch(() => {});
  }, [user, article?._id]);

  useEffect(() => {
    if (!user || !article?._id || progress < 25) return;
    const timer = setTimeout(() => {
      api.put(`/reader/history/${article._id}`, { progressPercent: progress }).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [user, article?._id, progress]);

  const canonicalUrl = `${window.location.origin}/news/${article?.slug || slug}`;

  const jsonLd = useMemo(() => {
    if (!article) return null;
    const breadcrumbItems = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'ShabdBan',
        item: `${window.location.origin}/`,
      },
    ];
    if (article.category?.slug) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: article.category.nameHindi || article.category.name,
        item: `${window.location.origin}/category/${article.category.slug}`,
      });
    }
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: breadcrumbItems.length + 1,
      name: article.headline,
      item: canonicalUrl,
    });

    const newsArticle = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: article.headline,
      description: article.summary || article.headline,
      datePublished: article.publishedAt,
      dateModified: article.updatedAt || article.publishedAt,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      articleSection: article.category?.nameHindi || article.category?.name || 'News',
      inLanguage: article.language === 'en' ? 'en-IN' : 'hi-IN',
      author: {
        '@type': 'Person',
        name: article.author?.fullName || 'ShabdBan News Desk',
      },
      publisher: {
        '@type': 'Organization',
        name: 'ShabdBan (शब्दबाण)',
        logo: {
          '@type': 'ImageObject',
          url: `${window.location.origin}/shabdban-logo.png`,
        },
      },
    };
    if (article.featuredImage?.publicUrl) {
      newsArticle.image = [
        article.featuredImage.publicUrl.startsWith('http')
          ? article.featuredImage.publicUrl
          : `${window.location.origin}${article.featuredImage.publicUrl}`,
      ];
    }

    return [
      newsArticle,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    ];
  }, [article, canonicalUrl]);

  if (isLoading) {
    return (
      <div className="py-16 text-center text-ink-secondary">
        {t('समाचार लोड हो रहा है...', 'Loading article...')}
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="bg-white border border-paper-border p-10 text-center my-8">
        <SeoMeta title={t('समाचार नहीं मिला', 'Article Not Found')} noIndex />
        <h1 className="text-2xl font-bold text-ink mb-2">
          {t('समाचार उपलब्ध नहीं है', 'Article Unavailable')}
        </h1>
        <p className="text-sm text-ink-secondary mb-4">
          {t(
            'यह समाचार हटाया जा चुका है या अभी प्रकाशित नहीं हुआ है।',
            'This article has been removed or is not yet published.'
          )}
        </p>
        <Link to="/" className="px-4 py-2 bg-brand text-white text-sm font-semibold">
          {t('मुख्य पृष्ठ पर जाएं', 'Go to Homepage')}
        </Link>
      </div>
    );
  }

  const safeHtml = DOMPurify.sanitize(article.content || '');
  const shareText = encodeURIComponent(article.headline);
  const shareUrlEncoded = encodeURIComponent(canonicalUrl);
  const proseSizeCls =
    fontSize === 'lg' ? 'text-xl leading-loose' : fontSize === 'sm' ? 'text-base leading-relaxed' : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setFeedback(t('लिंक कॉपी किया गया।', 'Link copied to clipboard.'));
      setTimeout(() => setFeedback(''), 3000);
    } catch {
      setFeedback(t('लिंक कॉपी करने में त्रुटि।', 'Could not copy link.'));
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: article.headline, url: canonicalUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopyLink();
  };

  return (
    <>
      {/* Reading Progress Indicator */}
      <div
        className="fixed top-0 left-0 h-1 bg-gold z-50 no-print transition-all duration-100"
        style={{ width: `${progress}%` }}
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <SeoMeta
          title={article.headline}
          description={article.summary || article.headline}
          canonicalPath={`/news/${article.slug}`}
          ogImage={article.featuredImage?.publicUrl}
          jsonLd={jsonLd}
        />

        <article
          lang={article.language === 'en' ? 'en' : 'hi'}
          className="lg:col-span-8 bg-white border border-paper-border p-5 sm:p-8"
        >
          {article.requestedLanguageAvailable === false && <p className="mb-5 rounded-lg bg-paper-subtle border border-paper-border px-4 py-3 text-sm text-ink-secondary">{t('यह समाचार अभी आपकी चुनी भाषा में उपलब्ध नहीं है। मूल संस्करण दिखाया जा रहा है।', 'This story is not available in your selected language yet. You are reading the original edition.')}</p>}
          {/* Breadcrumb */}
          <nav
            aria-label={t('ब्रेडक्रम्ब', 'Breadcrumb')}
            className="flex flex-wrap items-center gap-1 text-xs text-ink-muted mb-4 no-print"
          >
            <Link to="/" className="hover:text-brand">{t('होम', 'Home')}</Link>
            <ChevronRight className="w-3.5 h-3.5" />
            {article.state?.slug && (
              <>
                <Link to={`/state/${article.state.slug}`} className="hover:text-brand">
                  {pickName(article.state)}
                </Link>
                <ChevronRight className="w-3.5 h-3.5" />
              </>
            )}
            {article.state?.slug && article.location?.slug && (
              <>
                <Link
                  to={`/district/${article.state.slug}/${article.location.slug}`}
                  className="hover:text-brand"
                >
                  {pickName(article.location)}
                </Link>
                <ChevronRight className="w-3.5 h-3.5" />
              </>
            )}
            {article.category && (
              <Link
                to={`/category/${article.category.slug}`}
                className="text-brand font-semibold hover:underline"
              >
                {pickName(article.category)}
              </Link>
            )}
          </nav>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            {article.category && (
              <span className="bg-brand text-white text-xs font-bold px-2.5 py-0.5">
                {pickName(article.category)}
              </span>
            )}
            {article.isBreaking && (
              <span className="bg-ink text-white text-xs font-bold px-2.5 py-0.5">
                {t('ब्रेकिंग', 'BREAKING')}
              </span>
            )}
            {article.sponsored?.isSponsored && (
              <span className="bg-amber-100 text-amber-950 border border-amber-400 text-xs font-bold px-2.5 py-0.5">
                {article.sponsored.label}
                {article.sponsored.advertiserName ? ` • ${article.sponsored.advertiserName}` : ''}
              </span>
            )}
            {article.isDemo && <DemoBadge />}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-ink leading-tight">
            {article.headline}
          </h1>

          {article.summary && (
            <p className="mt-3 text-lg text-ink-secondary font-medium leading-relaxed border-l-4 border-gold pl-3">
              {article.summary}
            </p>
          )}

          {/* Byline & Timestamps */}
          <div className="mt-5 py-3 border-y border-paper-border flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-ink-secondary">
            <div className="flex flex-wrap items-center gap-4">
              {article.author && (
                <Link
                  to={`/author/${article.author._id}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-brand"
                >
                  <UserIcon className="w-4 h-4 text-brand" />
                  {article.author.fullName}
                </Link>
              )}
              {article.reportingLocation && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-feather-teal" />
                  {article.reportingLocation}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {t('प्रकाशित:', 'Published:')} {formatDate(article.publishedAt, true)}
              </span>
            </div>

            {/* Font size & Print controls */}
            <div className="flex items-center gap-1.5 no-print">
              <button
                type="button"
                onClick={() => setFontSize('sm')}
                className={`px-2 py-0.5 border text-xs font-bold ${fontSize === 'sm' ? 'bg-brand text-white border-brand' : 'border-paper-border'}`}
                title={t('छोटा फ़ॉन्ट', 'Smaller text')}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontSize('md')}
                className={`px-2 py-0.5 border text-xs font-bold ${fontSize === 'md' ? 'bg-brand text-white border-brand' : 'border-paper-border'}`}
                title={t('सामान्य फ़ॉन्ट', 'Default text')}
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontSize('lg')}
                className={`px-2 py-0.5 border text-xs font-bold ${fontSize === 'lg' ? 'bg-brand text-white border-brand' : 'border-paper-border'}`}
                title={t('बड़ा फ़ॉन्ट', 'Larger text')}
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="p-1 border border-paper-border hover:bg-paper-subtle ml-1"
                title={t('प्रिंट करें', 'Print article')}
                aria-label={t('प्रिंट करें', 'Print article')}
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Share & Reader Actions */}
          <div className="mt-3 flex flex-wrap items-center gap-2 no-print">
            <a
              href={`https://wa.me/?text=${shareText}%20${shareUrlEncoded}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              WhatsApp
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrlEncoded}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              Facebook
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrlEncoded}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 bg-ink text-white text-xs font-semibold hover:bg-neutral-800"
            >
              X
            </a>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-paper-border hover:bg-paper-subtle text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" />
              {t('लिंक कॉपी', 'Copy Link')}
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-paper-border hover:bg-paper-subtle text-xs font-semibold"
            >
              <Share2 className="w-3.5 h-3.5" />
              {t('साझा करें', 'Share')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) return navigate('/login');
                bookmarkMutation.mutate(article._id);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 border text-xs font-semibold ${
                bookmarked
                  ? 'bg-brand text-white border-brand'
                  : 'border-paper-border hover:bg-paper-subtle'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {bookmarked ? t('सहेजा गया', 'Saved') : t('सहेजें', 'Save')}
            </button>
            <Link
              to={`/complaints?articleId=${article._id}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-paper-border hover:bg-red-50 hover:text-brand text-xs font-semibold ml-auto"
            >
              <Flag className="w-3.5 h-3.5" />
              {t('रिपोर्ट करें', 'Report Error')}
            </Link>
          </div>

          {feedback && (
            <div className="mt-3 px-3 py-1.5 bg-paper-subtle border border-paper-border text-xs font-medium text-ink no-print">
              {feedback}
            </div>
          )}

          {/* Public correction notice */}
          {article.publicCorrectionNotice && (
            <div className="mt-5 p-3.5 bg-amber-50 border border-amber-300 text-sm text-amber-950 flex gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
              <div>
                <strong>
                  {t('संशोधन सूचना', 'Correction Notice')} ({formatDate(article.correctionUpdatedAt, true)}):
                </strong>{' '}
                {article.publicCorrectionNotice}
              </div>
            </div>
          )}

          {/* Featured Image (eager load for LCP) */}
          {article.featuredImage?.publicUrl && (
            <figure className="mt-6">
              <img
                src={article.featuredImage.publicUrl}
                alt={article.featuredImage.altText || article.headline}
                loading="eager"
                className="w-full h-auto border border-paper-border"
              />
              {(article.featuredImage.caption || article.featuredImage.credit) && (
                <figcaption className="mt-1.5 text-xs text-ink-muted flex justify-between gap-4">
                  <span>{article.featuredImage.caption}</span>
                  {article.featuredImage.credit && (
                    <span>{t('फोटो:', 'Credit:')} {article.featuredImage.credit}</span>
                  )}
                </figcaption>
              )}
            </figure>
          )}

          {article.additionalMedia?.length > 0 && (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {article.additionalMedia.map((image, index) => (
                <figure key={image._id || index}>
                  <img
                    src={image.publicUrl}
                    alt={image.altText || `${article.headline} ${index + 1}`}
                    loading="lazy"
                    className="w-full h-auto border border-paper-border"
                  />
                  {(image.caption || image.credit) && (
                    <figcaption className="mt-1.5 text-xs text-ink-muted flex justify-between gap-4">
                      <span>{image.caption}</span>
                      {image.credit && <span>{t('फोटो:', 'Credit:')} {image.credit}</span>}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          )}

          {videoEmbedUrl && (
            <section className="mt-6" aria-label={t('समाचार वीडियो', 'News video')}>
              <h2 className="text-lg font-bold mb-2">{t('समाचार वीडियो', 'News video')}</h2>
              <div className="aspect-video w-full overflow-hidden bg-black">
                <iframe
                  src={videoEmbedUrl}
                  title={article.headline}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </section>
          )}

          {/* Listen to News (Web Speech API Audio Player) */}
          <NewsAudioPlayer article={article} />

          {/* Rich Text Body */}
          <div
            className={`article-prose mt-6 ${proseSizeCls}`}
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />

          {/* In-Article Advertisement */}
          <div className="my-6">
            <AdSlot placement="IN_ARTICLE" categorySlug={article.category?.slug || ''} />
          </div>

          {/* Article Reactions (Like, Love, Insightful, Sad) */}
          <ArticleReactions articleId={article._id} />

          {/* Source References */}
          {article.sourceReferences?.length > 0 && (
            <div className="mt-8 pt-4 border-t border-paper-border">
              <h3 className="text-sm font-bold text-ink mb-2">
                {t('स्रोत संदर्भ:', 'Sources:')}
              </h3>
              <ul className="list-disc pl-5 text-sm text-ink-secondary space-y-1">
                {article.sourceReferences.map((s, idx) => (
                  <li key={idx}>
                    {s.url ? (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="text-brand hover:underline"
                      >
                        {s.title || s.url}
                      </a>
                    ) : (
                      <span>{s.title}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tags */}
          {article.tags?.length > 0 && (
            <div className="mt-6 pt-4 border-t border-paper-border flex flex-wrap gap-2 no-print">
              {article.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/search?q=${encodeURIComponent(tag)}`}
                  className="px-2.5 py-1 bg-paper-subtle border border-paper-border text-xs text-ink-secondary hover:text-brand"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </article>

        {/* Related News Sidebar */}
        <aside className="lg:col-span-4 space-y-6 no-print">
          <AdSlot placement="SIDEBAR" categorySlug={article.category?.slug || ''} />
          <div className="bg-white border border-paper-border p-4">
            <h2 className="text-lg font-extrabold text-ink border-b-2 border-brand pb-2 mb-3">
              {t('संबंधित समाचार', 'Related News')}
            </h2>
            {related.length === 0 ? (
              <p className="text-sm text-ink-muted">
                {t('कोई संबंधित समाचार उपलब्ध नहीं है।', 'No related news available.')}
              </p>
            ) : (
              related.map((item) => (
                <ArticleCard key={item._id} article={item} variant="compact" />
              ))
            )}
          </div>
        </aside>
      </div>
    </>
  );
};
