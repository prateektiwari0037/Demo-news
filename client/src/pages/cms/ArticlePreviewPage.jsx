import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { Monitor, Tablet, Smartphone, ArrowLeft, EyeOff } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

export const ArticlePreviewPage = () => {
  const { id } = useParams();
  const { t, pickName } = useLanguage();
  const [viewport, setViewport] = useState('desktop');

  const { data, isLoading, error } = useQuery({
    queryKey: ['cms-preview', id],
    queryFn: async () => (await api.get(`/articles/${id}/preview`)).data.data,
  });

  if (isLoading) return <p className="p-8 text-center">{t('पूर्वावलोकन लोड हो रहा है...', 'Loading preview...')}</p>;
  if (error || !data?.article) {
    return (
      <div className="p-8 text-center bg-white border border-paper-border">
        <p className="mb-3">{t('पूर्वावलोकन उपलब्ध नहीं है।', 'Preview unavailable.')}</p>
        <Link to="/reporter/articles" className="text-brand underline text-sm">
          {t('वापस जाएं', 'Go back')}
        </Link>
      </div>
    );
  }

  const art = data.article;
  const rev = art.currentRevisionId;
  const safeHtml = DOMPurify.sanitize(rev?.content || '');
  const widthCls =
    viewport === 'mobile'
      ? 'max-w-[390px]'
      : viewport === 'tablet'
      ? 'max-w-[768px]'
      : 'max-w-4xl';

  return (
    <div className="space-y-4">
      <SeoMeta title={t('अप्रकाशित पूर्वावलोकन', 'Unpublished Preview')} noIndex />

      <div className="bg-amber-50 border border-amber-400 p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
        <div className="flex items-center gap-2 font-bold">
          <EyeOff className="w-4 h-4" />
          <span>
            {t(
              'अप्रकाशित पूर्वावलोकन — गोपनीय स्रोत और संपादकीय नोट्स यहाँ शामिल नहीं हैं',
              'UNPUBLISHED PREVIEW — Confidential sources & internal notes are excluded'
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewport('desktop')}
            className={`p-1.5 border ${viewport === 'desktop' ? 'bg-brand text-white border-brand' : 'bg-white'}`}
            title="Desktop"
          >
            <Monitor className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewport('tablet')}
            className={`p-1.5 border ${viewport === 'tablet' ? 'bg-brand text-white border-brand' : 'bg-white'}`}
            title="Tablet"
          >
            <Tablet className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewport('mobile')}
            className={`p-1.5 border ${viewport === 'mobile' ? 'bg-brand text-white border-brand' : 'bg-white'}`}
            title="Mobile"
          >
            <Smartphone className="w-4 h-4" />
          </button>
          <Link
            to={`/reporter/articles/${id}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-white font-semibold ml-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('संपादक पर लौटें', 'Back to Editor')}
          </Link>
        </div>
      </div>

      <article className={`${widthCls} mx-auto bg-white border border-paper-border p-6 sm:p-10 transition-all`}>
        {art.categoryId && (
          <span className="inline-block bg-brand text-white text-xs font-bold px-2.5 py-0.5 mb-3">
            {pickName(art.categoryId)}
          </span>
        )}
        <h1 className="text-2xl sm:text-4xl font-extrabold text-ink leading-tight">
          {rev?.headline}
        </h1>
        {art.subheadline && (
          <p className="mt-2 text-lg text-ink-secondary">{art.subheadline}</p>
        )}
        {rev?.summary && (
          <p className="mt-3 text-base text-ink-secondary border-l-4 border-gold pl-3 font-medium">
            {rev.summary}
          </p>
        )}
        <p className="mt-4 text-xs text-ink-muted border-y border-paper-border py-2">
          {t('रिपोर्ट:', 'By:')} {art.authorId?.fullName} • {rev?.reportingLocation || ''} •{' '}
          {art.readingTimeMinutes || 1} {t('मिनट पठन', 'min read')}
        </p>
        {rev?.featuredImageId?.publicUrl && (
          <figure className="mt-5">
            <img
              src={rev.featuredImageId.publicUrl}
              alt={rev.featuredImageId.altText || rev.headline}
              className="w-full h-auto border border-paper-border"
            />
            {(rev.featuredImageId.caption || rev.featuredImageId.credit) && (
              <figcaption className="text-xs text-ink-muted mt-1 flex justify-between">
                <span>{rev.featuredImageId.caption}</span>
                {rev.featuredImageId.credit && <span>{rev.featuredImageId.credit}</span>}
              </figcaption>
            )}
          </figure>
        )}
        <div
          className="article-prose mt-6"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      </article>
    </div>
  );
};
