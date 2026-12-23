import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export const AdSlot = ({ placement = 'SIDEBAR', categorySlug = '', districtSlug = '', slotIndex = 0 }) => {
  const { t } = useLanguage();
  const impressedRef = useRef(new Set());

  const { data: ads = [] } = useQuery({
    queryKey: ['public-ads', placement, categorySlug, districtSlug],
    queryFn: async () => {
      const p = new URLSearchParams({ placement });
      if (categorySlug) p.set('categorySlug', categorySlug);
      if (districtSlug) p.set('districtSlug', districtSlug);
      return (await api.get(`/public/ads?${p.toString()}`)).data.data;
    },
    staleTime: 60 * 1000,
  });

  const ad = ads[slotIndex];

  useEffect(() => {
    if (!ad?._id || impressedRef.current.has(ad._id)) return;
    impressedRef.current.add(ad._id);
    api.post(`/public/ads/${ad._id}/impression`).catch(() => {});
  }, [ad?._id]);

  if (!ad) return null;

  const handleClick = () => {
    api.post(`/public/ads/${ad._id}/click`).catch(() => {});
  };

  return (
    <aside
      aria-label={t('विज्ञापन', 'Advertisement')}
      className="bg-white border border-paper-border p-2.5 text-center no-print"
    >
      <span className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted mb-1.5">
        {t('विज्ञापन • Advertisement', 'Advertisement • विज्ञापन')}
      </span>
      <a
        href={ad.destinationUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={handleClick}
        className="block overflow-hidden"
      >
        {ad.desktopImageUrl ? (
          <picture>
            {ad.mobileImageUrl && (
              <source media="(max-width: 640px)" srcSet={ad.mobileImageUrl} />
            )}
            <img
              src={ad.desktopImageUrl}
              alt={ad.altText || ad.title}
              loading="lazy"
              className="w-full h-auto max-h-60 object-cover mx-auto"
            />
          </picture>
        ) : (
          <div className="p-4 bg-paper-subtle border border-paper-border">
            <p className="font-bold text-sm text-brand">{ad.title}</p>
          </div>
        )}
      </a>
    </aside>
  );
};
