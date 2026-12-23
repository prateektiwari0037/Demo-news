import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Image, Lightbulb, Video } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { SeoMeta } from '../../components/common/SeoMeta';
import { formatHindiDate } from '../../utils/constants';

const ThoughtMedia = ({ item, t }) => {
  if (!item.mediaType) return null;
  const src = `/api/v1/ek-vichaar/${item._id}/media`;
  return item.mediaType === 'IMAGE' ? (
    <img src={src} alt={item.title} className="max-h-[28rem] w-full object-contain bg-paper-subtle" loading="lazy" />
  ) : (
    <video controls preload="metadata" className="max-h-[28rem] w-full bg-black">
      <source src={src} type={item.mimeType} />
      {t('आपका ब्राउज़र वीडियो चलाने में सक्षम नहीं है।', 'Your browser cannot play this video.')}
    </video>
  );
};

export const EkVichaarPage = () => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const thoughts = useInfiniteQuery({
    queryKey: ['ek-vichaar-public'],
    queryFn: async ({ pageParam }) =>
      (await api.get('/ek-vichaar', { params: { page: pageParam, limit: 12 } })).data,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.meta?.hasNext ? lastPage.meta.page + 1 : undefined,
  });
  const items = thoughts.data?.pages.flatMap((page) => page.data) || [];

  return (
    <div className="space-y-6">
      <SeoMeta
        title={t('एक विचार — पाठकों की आवाज़', 'Ek Vichaar — Readers’ Voices')}
        description={t('पाठकों के विचार, तस्वीरें और वीडियो।', 'Thoughts, images and videos shared by readers.')}
        canonicalPath="/ek-vichaar"
      />
      <section className="flex flex-col gap-4 border border-paper-border bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex items-start gap-3">
          <span className="rounded-full bg-amber-50 p-3 text-brand"><Lightbulb className="h-6 w-6" /></span>
          <div>
            <h1 className="text-2xl font-extrabold text-ink">{t('एक विचार', 'Ek Vichaar')}</h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-secondary">
              {t('पाठकों की आवाज़—आप अपने विचार, तस्वीरें और वीडियो साझा करें। समीक्षा के बाद चयनित योगदान यहां प्रकाशित होंगे।', 'Readers’ voices—share your thoughts, images and videos. Contributions are published here after editorial review.')}
            </p>
          </div>
        </div>
        <Link
          to={user ? '/ek-vichaar/share' : '/login'}
          className="inline-flex shrink-0 items-center justify-center gap-2 bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-dark"
        >
          <Lightbulb className="h-4 w-4" />
          {t('अपना विचार साझा करें', 'Share your thought')}
        </Link>
      </section>

      {thoughts.isPending ? (
        <p className="py-10 text-center text-ink-secondary">{t('विचार लोड हो रहे हैं...', 'Loading thoughts...')}</p>
      ) : thoughts.isError ? (
        <p role="alert" className="border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {t('विचार लोड नहीं हो सके। कृपया फिर प्रयास करें।', 'Thoughts could not be loaded. Please try again.')}
        </p>
      ) : items.length === 0 ? (
        <div className="border border-paper-border bg-white p-10 text-center">
          <Lightbulb className="mx-auto h-8 w-8 text-brand" />
          <p className="mt-3 font-semibold">{t('अभी कोई प्रकाशित विचार नहीं है।', 'There are no published thoughts yet.')}</p>
          <p className="mt-1 text-sm text-ink-secondary">{t('पहला विचार साझा करने वाले आप बनें।', 'Be the first to share a thought.')}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article key={item._id} className="overflow-hidden border border-paper-border bg-white shadow-sm">
              <ThoughtMedia item={item} t={t} />
              <div className="space-y-3 p-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand">
                  {item.mediaType === 'IMAGE' ? <Image className="h-4 w-4" /> : item.mediaType === 'VIDEO' ? <Video className="h-4 w-4" /> : <Lightbulb className="h-4 w-4" />}
                  <span>{t('पाठक का विचार', 'Reader contribution')}</span>
                </div>
                <h2 className="text-lg font-extrabold text-ink">{item.title}</h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">{item.thought}</p>
                <p className="border-t border-paper-border pt-3 text-xs text-ink-muted">
                  {t('पाठक', 'Reader')} · {new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', { dateStyle: 'medium' }).format(new Date(item.createdAt))}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
      {thoughts.hasNextPage && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => thoughts.fetchNextPage()}
            disabled={thoughts.isFetchingNextPage}
            className="border border-brand px-5 py-2.5 font-semibold text-brand disabled:opacity-50"
          >
            {thoughts.isFetchingNextPage ? t('लोड हो रहा है...', 'Loading...') : t('और विचार देखें', 'Load more thoughts')}
          </button>
        </div>
      )}
    </div>
  );
};
