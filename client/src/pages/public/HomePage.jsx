import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Radio, X } from 'lucide-react';
import { api } from '../../services/api';
import { ArticleCard } from '../../components/news/ArticleCard';
import { SeoMeta } from '../../components/common/SeoMeta';
import { AdSlot } from '../../components/news/AdSlot';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { idOf } from '../../utils/onboarding';
import { getYouTubeEmbedUrl } from '../../utils/youtube';
import { getCategoryVisual } from '../../utils/categoryVisuals';

const LiveNewsPlayer = ({ embedUrl, t }) => {
  const playerRef = useRef(null);
  const dragRef = useRef(null);
  const [position, setPosition] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  const startDrag = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const bounds = playerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: bounds.left,
      top: bounds.top,
    };
    setPosition({ x: bounds.left, y: bounds.top });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const movePlayer = (event) => {
    const drag = dragRef.current;
    const bounds = playerRef.current?.getBoundingClientRect();
    if (!drag || drag.pointerId !== event.pointerId || !bounds) return;
    const maxX = Math.max(8, window.innerWidth - bounds.width - 8);
    const maxY = Math.max(8, window.innerHeight - bounds.height - 8);
    setPosition({
      x: Math.min(maxX, Math.max(8, drag.left + event.clientX - drag.startX)),
      y: Math.min(maxY, Math.max(8, drag.top + event.clientY - drag.startY)),
    });
  };

  const stopDrag = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-20 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-xl hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 sm:bottom-4"
        aria-label={t('लाइव समाचार खोलें', 'Open live news')}
        title={t('लाइव समाचार', 'Live News')}
      >
        <Radio className="h-6 w-6" />
        <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-white bg-red-600" aria-hidden="true" />
      </button>
    );
  }

  return (
    <section
      ref={playerRef}
      className={`fixed z-50 w-[min(92vw,420px)] overflow-hidden border border-paper-border bg-white shadow-2xl ${position ? '' : 'right-4 bottom-20 sm:bottom-4'}`}
      style={position ? { left: position.x, top: position.y } : undefined}
      aria-label={t('लाइव समाचार', 'Live News')}
    >
      <div
        className="flex cursor-move select-none touch-none items-center gap-2 bg-white px-3 py-2"
        onPointerDown={startDrag}
        onPointerMove={movePlayer}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        title={t('खींचकर स्थान बदलें', 'Drag to move')}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" aria-hidden="true" />
        <h2 className="text-sm font-extrabold text-ink">{t('लाइव समाचार', 'Live News')}</h2>
        <span className="ml-auto text-[11px] text-ink-muted">{t('खींचकर ले जाएं', 'Drag to move')}</span>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            setIsOpen(false);
          }}
          className="ml-1 rounded p-1 text-ink-secondary hover:bg-paper-subtle hover:text-ink"
          aria-label={t('लाइव समाचार बंद करें', 'Close live news')}
          title={t('बंद करें', 'Close')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="aspect-video w-full overflow-hidden bg-black">
        <iframe
          src={embedUrl}
          title={t('YouTube लाइव समाचार', 'YouTube live news')}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    </section>
  );
};

export const HomePage = () => {
  const { lang, t, pickName } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const preferences = user?.newsPreferences;
  const personalised = Boolean(preferences?.completedAt);

  const { data: breaking = [] } = useQuery({
    queryKey: ['breaking-news', lang],
    queryFn: async () => (await api.get('/news/breaking?limit=5', { params: { language: lang } })).data.data,
  });

  const { data: featured = [] } = useQuery({
    queryKey: ['featured-news', lang],
    queryFn: async () => (await api.get('/news/featured?limit=4', { params: { language: lang } })).data.data,
  });

  const landing = useInfiniteQuery({
    queryKey: ['landing-news', user?._id || 'anonymous', preferences?.completedAt, lang],
    queryFn: async ({ pageParam }) => (await api.get('/news/landing', { params: { page: pageParam, limit: 12, language: lang } })).data,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.meta?.hasNext ? lastPage.meta.page + 1 : undefined,
    enabled: !authLoading,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/categories', { params: { language: lang } })).data.data,
  });

  const { data: siteSettings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => (await api.get('/settings/public')).data.data,
    staleTime: 5 * 60 * 1000,
  });
  const liveVideoEmbedUrl = getYouTubeEmbedUrl(siteSettings?.youtubeLiveUrl);

  const latest = landing.data?.pages.flatMap((page) => page.data) || [];
  const leadArticle = personalised ? latest[0] : featured[0] || latest[0];
  const supporting = (personalised ? latest.slice(1, 4) : featured.length > 1 ? featured.slice(1) : latest.slice(1, 4)).filter(
    (a) => a && a._id !== leadArticle?._id
  );
  const feedArticles = latest.filter(
    (a) => a._id !== leadArticle?._id && !supporting.some((s) => s._id === a._id)
  );
  const topStories = feedArticles;

  return (
    <div className="space-y-7 sm:space-y-8">
      <SeoMeta
        title={t('मुख्य पृष्ठ — ताज़ा हिंदी समाचार', 'Home — Latest News')}
        description={t(
          'शब्दबाण (ShabdBan): स्थानीय, प्रादेशिक, राष्ट्रीय और अंतरराष्ट्रीय विश्वसनीय हिंदी समाचार।',
          'ShabdBan: Trusted local, regional, national and international digital news.'
        )}
        canonicalPath="/"
      />

      {liveVideoEmbedUrl && (
        <LiveNewsPlayer embedUrl={liveVideoEmbedUrl} t={t} />
      )}

      {/* Scrolling breaking news ticker */}
      {siteSettings?.breakingTickerEnabled !== false && breaking.length > 0 && (
        <section
          aria-label={t('ब्रेकिंग न्यूज़', 'Breaking News')}
          className="relative left-1/2 flex w-screen -translate-x-1/2 items-stretch overflow-hidden bg-ink text-white shadow-sm"
        >
          <div className="z-10 flex shrink-0 items-center gap-2 bg-brand px-4 py-3 text-sm font-extrabold">
            <span className="h-3 w-3 rounded-full bg-white ring-4 ring-white/20" aria-hidden="true" />
            <span>{t('ब्रेकिंग न्यूज़', 'Breaking News')}</span>
          </div>
          <div className="breaking-news-window flex min-w-0 flex-1 items-center" aria-live="off">
            <div key={lang} className="breaking-news-track">
              <div className="breaking-news-group">
                {breaking.map((item) => (
                  <Link key={item._id} to={`/news/${item.slug}`} className="breaking-news-headline">
                    {item.headline}
                  </Link>
                ))}
              </div>
              <div className="breaking-news-group" aria-hidden="true">
                {breaking.map((item) => (
                  <span key={`${item._id}-duplicate`} className="breaking-news-headline">
                    {item.headline}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Homepage Top Advertisement */}
      <AdSlot placement="HOMEPAGE_TOP" />

      {authLoading || landing.isPending ? (
        <div className="py-16 text-center text-ink-secondary">{t('समाचार लोड हो रहे हैं...', 'Loading news...')}</div>
      ) : landing.isError && !latest.length ? (
        <div role="alert" className="bg-white border border-paper-border p-8 text-center text-sm">
          <p>{t('समाचार लोड नहीं हो पाए। कृपया फिर प्रयास करें।', 'News could not be loaded. Please try again.')}</p>
          <button type="button" onClick={() => landing.refetch()} className="mt-3 font-semibold text-brand">{t('फिर प्रयास करें', 'Try again')}</button>
        </div>
      ) : !leadArticle ? (
        <div className="bg-white border border-paper-border p-10 text-center">
          <h2 className="text-xl font-bold text-ink mb-2">{t('अभी कोई प्रकाशित समाचार नहीं है', 'No published news yet')}</h2>
          <p className="text-sm text-ink-secondary">
            {t('नई खबरों के लिए जल्द वापस आएं।', 'Check back soon for the latest stories.')}
          </p>
        </div>
      ) : (
        <>
          {/* Lead and supporting stories */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8">
            <div className="lg:col-span-8 space-y-5">
              <div className="flex items-center gap-3 border-b border-paper-border pb-2">
                <span className="h-5 w-1 bg-brand" aria-hidden="true" />
                <h1 className="text-lg font-extrabold text-ink">
                  {personalised
                    ? t('आपके लिए चुनी गई खबरें', 'Top Picks For You')
                    : t('आज की मुख्य खबर', 'Today’s Top Story')}
                </h1>
              </div>
              <ArticleCard article={leadArticle} variant="lead" />

              {supporting.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {supporting.slice(0, 3).map((art) => (
                    <ArticleCard key={art._id} article={art} variant="standard" />
                  ))}
                </div>
              )}
            </div>

            <aside className="lg:col-span-4">
              <AdSlot placement="SIDEBAR" />
            </aside>
          </div>

          {/* One continuous landing feed, with favourites ordered before other stories. */}
          {topStories.length > 0 && (
            <section className="rounded-sm bg-white border border-paper-border p-4 shadow-sm sm:p-6">
              <div className="flex items-center justify-between border-b-2 border-gold pb-2 mb-4">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-1 bg-gold" aria-hidden="true" />
                  <h2 className="text-xl font-extrabold text-ink">{t('प्रमुख समाचार', 'Top Stories')}</h2>
                </div>
                <Link to="/latest" className="text-xs font-semibold text-brand hover:underline">
                  {t('अधिक खबरें →', 'More news →')}
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                {topStories.map((art) => (
                  <ArticleCard key={art._id} article={art} variant="horizontal" />
                ))}
              </div>
            </section>
          )}

          {landing.isFetchNextPageError && <p role="alert" className="text-center text-sm text-brand">{t('अगली खबरें लोड नहीं हुईं। फिर प्रयास करें।', 'Could not load more stories. Please try again.')}</p>}
          {landing.hasNextPage && <div className="text-center">
            <button type="button" disabled={landing.isFetchingNextPage} onClick={() => landing.fetchNextPage()} className="px-6 py-3 bg-brand text-white font-semibold rounded-lg disabled:opacity-50">
              {landing.isFetchingNextPage ? t('लोड हो रहा है...', 'Loading...') : t('और समाचार देखें', 'Load more news')}
            </button>
          </div>}

          {/* Category Quick Links */}
          {categories.length > 0 && (
            <section className="border-t border-paper-border pt-6">
              <h2 className="text-lg font-extrabold text-ink mb-3">{t('श्रेणी अनुसार समाचार', 'Browse by Category')}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {[...categories]
                  .sort((a, b) => Number((preferences?.categoryIds || []).some((id) => idOf(id) === b._id)) - Number((preferences?.categoryIds || []).some((id) => idOf(id) === a._id)))
                  .map((cat) => {
                    const visual = getCategoryVisual(cat);
                    const Icon = visual.icon;
                    const secondaryName = lang === 'en' ? cat.nameHindi : cat.name;
                    return (
                      <Link
                        key={cat._id}
                        to={`/category/${cat.slug}`}
                        className="group flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border border-paper-border bg-white px-3 py-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md"
                      >
                        <span className={`flex h-16 w-16 items-center justify-center rounded-2xl ${visual.background}`}>
                          <Icon className={`h-8 w-8 ${visual.color}`} strokeWidth={1.8} aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block text-base font-extrabold text-ink group-hover:text-brand">
                            {pickName(cat)}
                          </span>
                          {secondaryName && secondaryName !== pickName(cat) && (
                            <span className="mt-1 block text-sm text-ink-secondary">{secondaryName}</span>
                          )}
                        </span>
                      </Link>
                    );
                  })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
