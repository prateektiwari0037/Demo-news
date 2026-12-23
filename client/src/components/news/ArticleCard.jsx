import { Link } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { DemoBadge } from '../common/StatusBadge';

const FallbackThumb = ({ categoryName, large = false }) => {
  const { t } = useLanguage();
  return (
    <div
      className={`w-full h-full bg-paper-subtle border border-paper-border flex flex-col items-center justify-center text-ink-muted ${
        large ? 'min-h-[240px] sm:min-h-[320px]' : 'min-h-[90px]'
      }`}
    >
      <span className="text-brand font-bold text-lg">{t('शब्दबाण', 'ShabdBan')}</span>
      {categoryName && (
        <span className="text-xs text-ink-secondary mt-1">{categoryName}</span>
      )}
    </div>
  );
};

export const ArticleCard = ({ article, variant = 'standard' }) => {
  const { t, pickName, formatDate } = useLanguage();
  if (!article) return null;

  const categoryLabel = pickName(article.category);
  const imgUrl =
    variant === 'lead'
      ? article.featuredImage?.publicUrl
      : article.featuredImage?.thumbnailUrl || article.featuredImage?.publicUrl;

  if (variant === 'lead') {
    return (
      <article className="group pb-5">
        <Link to={`/news/${article.slug}`} className="flex flex-col">
          <div className="order-4 aspect-[16/9] w-full overflow-hidden rounded-sm bg-paper-subtle mb-3 border border-paper-border shadow-sm lg:order-1">
            {imgUrl ? (
              <img
                src={imgUrl}
                alt={article.featuredImage?.altText || article.headline}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.015]"
              />
            ) : (
              <FallbackThumb categoryName={categoryLabel} large />
            )}
          </div>
          <div className="order-1 flex flex-wrap items-center justify-center gap-2 mb-2 text-xs lg:order-2 lg:justify-start">
            {article.category && (
              <span className="bg-brand text-white font-semibold px-2 py-0.5">
                {categoryLabel}
              </span>
            )}
            {article.isBreaking && (
              <span className="bg-ink text-white font-semibold px-2 py-0.5">
                {t('ब्रेकिंग', 'BREAKING')}
              </span>
            )}
            {article.isDemo && <DemoBadge />}
          </div>
          <h2 className="order-2 text-center text-2xl font-extrabold text-ink leading-snug group-hover:text-brand transition-colors sm:text-3xl lg:order-3 lg:text-left">
            {article.headline}
          </h2>
          {article.summary && (
            <p className="order-3 mt-2 text-center text-base text-ink-secondary leading-relaxed line-clamp-3 lg:order-4 lg:text-left">
              {article.summary}
            </p>
          )}
          <div className="order-5 mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-ink-muted lg:justify-start">
            {article.reportingLocation && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {article.reportingLocation}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDate(article.publishedAt, true)}
            </span>
            {article.author?.fullName && (
              <span>
                {t('रिपोर्ट:', 'By:')} {article.author.fullName}
              </span>
            )}
          </div>
        </Link>
      </article>
    );
  }

  if (variant === 'horizontal') {
    return (
      <article className="group border-b border-paper-border py-4 first:pt-0 last:border-b-0">
        <Link to={`/news/${article.slug}`} className="flex gap-3.5 items-start">
          <div className="w-28 sm:w-36 aspect-[16/10] shrink-0 overflow-hidden rounded-sm bg-paper-subtle border border-paper-border">
            {imgUrl ? (
              <img
                src={imgUrl}
                alt={article.featuredImage?.altText || article.headline}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <FallbackThumb categoryName={categoryLabel} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {article.category && (
                <span className="text-[11px] font-bold text-brand uppercase">
                  {categoryLabel}
                </span>
              )}
              {article.isDemo && <DemoBadge />}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-ink leading-snug group-hover:text-brand line-clamp-2">
              {article.headline}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
              <span>{formatDate(article.publishedAt)}</span>
              {article.reportingLocation && <span>• {article.reportingLocation}</span>}
            </div>
          </div>
        </Link>
      </article>
    );
  }

  if (variant === 'compact') {
    return (
      <article className="group border-b border-paper-border py-3 last:border-b-0">
        <Link to={`/news/${article.slug}`} className="block">
          <div className="flex items-center gap-2 mb-1">
            {article.category && (
              <span className="text-[11px] font-bold text-brand">{categoryLabel}</span>
            )}
            {article.isDemo && <DemoBadge />}
          </div>
          <h3 className="text-base font-bold text-ink leading-snug group-hover:text-brand line-clamp-2">
            {article.headline}
          </h3>
          <span className="text-xs text-ink-muted mt-1 block">
            {formatDate(article.publishedAt)}
          </span>
        </Link>
      </article>
    );
  }

  return (
    <article className="news-card-elevated group bg-white border border-paper-border rounded-sm overflow-hidden flex flex-col transition-[box-shadow,border-color] duration-300 hover:border-gold/70">
      <Link to={`/news/${article.slug}`} className="flex flex-col flex-1">
        <div className="aspect-[16/10] w-full overflow-hidden bg-paper-subtle">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={article.featuredImage?.altText || article.headline}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <FallbackThumb categoryName={categoryLabel} />
          )}
        </div>
        <div className="p-3.5 flex flex-col flex-1">
          <div className="flex items-center gap-2 mb-1.5">
            {article.category && (
              <span className="text-[11px] font-bold text-brand">{categoryLabel}</span>
            )}
            {article.isDemo && <DemoBadge />}
          </div>
          <h3 className="text-base font-bold text-ink leading-snug group-hover:text-brand line-clamp-2">
            {article.headline}
          </h3>
          {article.summary && (
            <p className="mt-1.5 text-sm text-ink-secondary line-clamp-2">
              {article.summary}
            </p>
          )}
          <div className="mt-auto pt-2.5 text-xs text-ink-muted flex items-center justify-between">
            <span>{formatDate(article.publishedAt)}</span>
            {article.reportingLocation && <span>{article.reportingLocation}</span>}
          </div>
        </div>
      </Link>
    </article>
  );
};
