import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Radio, Save } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';
import { getYouTubeEmbedUrl } from '../../utils/youtube';

export const EditorialLiveNewsPage = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [youtubeLiveUrl, setYoutubeLiveUrl] = useState('');
  const [message, setMessage] = useState('');
  const settings = useQuery({
    queryKey: ['live-news-settings'],
    queryFn: async () => (await api.get('/admin/live-news')).data.data,
  });

  useEffect(() => {
    if (settings.data) setYoutubeLiveUrl(settings.data.youtubeLiveUrl || '');
  }, [settings.data]);

  const save = useMutation({
    mutationFn: () => api.patch('/admin/live-news', { youtubeLiveUrl: youtubeLiveUrl.trim() }),
    onSuccess: async (response) => {
      setMessage(response.data.message);
      setYoutubeLiveUrl(response.data.data.youtubeLiveUrl || '');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['live-news-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['public-settings'] }),
      ]);
    },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  const embedUrl = getYouTubeEmbedUrl(youtubeLiveUrl);

  if (settings.isLoading) {
    return <p>{t('लाइव समाचार सेटिंग लोड हो रही है...', 'Loading live news settings...')}</p>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <SeoMeta title={t('लाइव समाचार प्रबंधन', 'Live News Management')} noIndex />
      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <Radio className="w-6 h-6 text-brand" />
        <h1 className="text-2xl font-extrabold">{t('लाइव समाचार प्रबंधन', 'Live News Management')}</h1>
      </div>
      {message && <p role="status" className="p-3 bg-paper-subtle border border-paper-border text-sm">{message}</p>}
      {settings.isError && <p role="alert" className="p-3 bg-red-50 border border-red-300 text-sm text-red-800">{t('लाइव समाचार सेटिंग लोड नहीं हो सकी।', 'Could not load live news settings.')}</p>}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setMessage('');
          save.mutate();
        }}
        className="bg-white border border-paper-border p-6 space-y-4"
      >
        <div>
          <label htmlFor="live-news-url" className="block font-semibold text-sm mb-1">
            {t('YouTube लाइव वीडियो लिंक', 'YouTube live video URL')}
          </label>
          <input
            id="live-news-url"
            type="url"
            value={youtubeLiveUrl}
            onChange={(event) => setYoutubeLiveUrl(event.target.value)}
            placeholder="https://www.youtube.com/live/VIDEO_ID"
            className="w-full px-3 py-2 border border-paper-border"
          />
          <p className="mt-1 text-xs text-ink-muted">
            {t('यह वीडियो landing page पर square player में दिखेगा। लाइव stream का direct YouTube video link दर्ज करें।', 'This video appears in the square player on the landing page. Enter the direct YouTube live video link.')}
          </p>
        </div>
        <button
          type="submit"
          disabled={save.isPending}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {save.isPending ? t('सहेजा जा रहा है...', 'Saving...') : t('लाइव लिंक सहेजें', 'Save live link')}
        </button>
      </form>

      {embedUrl && (
        <section className="max-w-sm" aria-label={t('लाइव वीडियो पूर्वावलोकन', 'Live video preview')}>
          <h2 className="font-bold mb-2">{t('पूर्वावलोकन', 'Preview')}</h2>
          <div className="aspect-square overflow-hidden bg-black">
            <iframe
              src={embedUrl}
              title={t('YouTube लाइव समाचार पूर्वावलोकन', 'YouTube live news preview')}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </section>
      )}
    </div>
  );
};
