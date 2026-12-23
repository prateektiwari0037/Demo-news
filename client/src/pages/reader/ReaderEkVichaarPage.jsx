import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image, Lightbulb, Upload, Video } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';
import { formatHindiDate } from '../../utils/constants';

const statusLabel = (status, t) => ({
  PENDING: t('समीक्षा में', 'Under review'),
  APPROVED: t('स्वीकृत एवं प्रकाशित', 'Approved and published'),
  REJECTED: t('अस्वीकृत', 'Not approved'),
}[status] || status);

export const ReaderEkVichaarPage = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [thought, setThought] = useState('');
  const [media, setMedia] = useState(null);
  const [message, setMessage] = useState('');
  const items = useQuery({
    queryKey: ['reader-ek-vichaar'],
    queryFn: async () => (await api.get('/reader/ek-vichaar')).data.data,
  });

  const submit = useMutation({
    mutationFn: () => {
      const body = new FormData();
      body.append('title', title);
      body.append('thought', thought);
      if (media) body.append('media', media);
      return api.post('/reader/ek-vichaar', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: async (response) => {
      setMessage(response.data.message);
      setTitle('');
      setThought('');
      setMedia(null);
      await queryClient.invalidateQueries({ queryKey: ['reader-ek-vichaar'] });
    },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  return (
    <div className="max-w-3xl space-y-6">
      <SeoMeta title={t('एक विचार साझा करें', 'Share an Ek Vichaar')} noIndex />
      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <Lightbulb className="h-6 w-6 text-brand" />
        <h1 className="text-2xl font-extrabold">{t('एक विचार साझा करें', 'Share an Ek Vichaar')}</h1>
      </div>
      <p className="text-sm text-ink-secondary">
        {t('अपना विचार लिखें और चाहें तो एक तस्वीर या वीडियो जोड़ें। आपकी पोस्ट सह-संपादक या Admin की समीक्षा के बाद ही सार्वजनिक होगी।', 'Write your thought and optionally add one image or video. Your post will only become public after a co-admin or admin reviews it.')}
      </p>
      {message && <p role="status" className="border border-paper-border bg-paper-subtle p-3 text-sm">{message}</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setMessage('');
          submit.mutate();
        }}
        className="space-y-4 border border-paper-border bg-white p-5 sm:p-6"
      >
        <div>
          <label htmlFor="ek-vichaar-title" className="mb-1 block text-sm font-semibold">{t('शीर्षक', 'Title')}</label>
          <input
            id="ek-vichaar-title"
            required
            minLength={5}
            maxLength={140}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full border border-paper-border px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="ek-vichaar-thought" className="mb-1 block text-sm font-semibold">{t('आपका विचार', 'Your thought')}</label>
          <textarea
            id="ek-vichaar-thought"
            required
            minLength={10}
            maxLength={3000}
            rows={6}
            value={thought}
            onChange={(event) => setThought(event.target.value)}
            className="w-full border border-paper-border px-3 py-2"
          />
          <p className="mt-1 text-right text-xs text-ink-muted">{thought.length}/3000</p>
        </div>
        <div>
          <label htmlFor="ek-vichaar-media" className="mb-1 block text-sm font-semibold">{t('तस्वीर या वीडियो (वैकल्पिक)', 'Image or video (optional)')}</label>
          <label className="inline-flex cursor-pointer items-center gap-2 border border-paper-border bg-paper-subtle px-3 py-2 text-sm font-semibold hover:border-brand">
            <Upload className="h-4 w-4 text-brand" />
            {media?.name || t('मीडिया चुनें', 'Choose media')}
            <input
              id="ek-vichaar-media"
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              className="sr-only"
              onChange={(event) => setMedia(event.target.files?.[0] || null)}
            />
          </label>
          <p className="mt-1 text-xs text-ink-muted">{t('JPEG, PNG, WebP, MP4 या WebM; अधिकतम 50 MB।', 'JPEG, PNG, WebP, MP4 or WebM; maximum 50 MB.')}</p>
        </div>
        <button
          type="submit"
          disabled={submit.isPending}
          className="inline-flex items-center gap-2 bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          <Lightbulb className="h-4 w-4" />
          {submit.isPending ? t('जमा हो रहा है...', 'Submitting...') : t('समीक्षा हेतु भेजें', 'Submit for review')}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">{t('आपके साझा किए गए विचार', 'Your contributions')}</h2>
        {items.isLoading ? (
          <p className="text-sm text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
        ) : items.isError ? (
          <p role="alert" className="text-sm text-red-700">{t('आपके विचार लोड नहीं हो सके।', 'Could not load your contributions.')}</p>
        ) : items.data.length === 0 ? (
          <p className="border border-paper-border bg-white p-4 text-sm text-ink-secondary">{t('आपने अभी कोई विचार साझा नहीं किया है।', 'You have not shared any thoughts yet.')}</p>
        ) : items.data.map((item) => (
          <article key={item._id} className="border border-paper-border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold">{item.title}</h3>
              <span className="border border-paper-border bg-paper-subtle px-2 py-1 text-xs font-semibold">{statusLabel(item.status, t)}</span>
            </div>
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-ink-secondary">{item.thought}</p>
            {item.reviewNote && <p className="mt-2 text-sm text-ink-muted">{t('समीक्षा टिप्पणी:', 'Review note:')} {item.reviewNote}</p>}
            <div className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
              {item.mediaType === 'IMAGE' ? <Image className="h-4 w-4" /> : item.mediaType === 'VIDEO' ? <Video className="h-4 w-4" /> : null}
              {formatHindiDate(item.createdAt, true)}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
