import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image, Lightbulb, Video } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';
import { formatHindiDate } from '../../utils/constants';

export const EditorialEkVichaarPage = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState({});
  const [message, setMessage] = useState('');
  const queue = useQuery({
    queryKey: ['editorial-ek-vichaar'],
    queryFn: async () => (await api.get('/editorial/ek-vichaar')).data.data,
  });
  const review = useMutation({
    mutationFn: ({ id, decision }) =>
      api.post(`/editorial/ek-vichaar/${id}/${decision}`, { reviewNote: notes[id] || '' }),
    onSuccess: async (response) => {
      setMessage(response.data.message);
      await queryClient.invalidateQueries({ queryKey: ['editorial-ek-vichaar'] });
      await queryClient.invalidateQueries({ queryKey: ['ek-vichaar-public'] });
      await queryClient.invalidateQueries({ queryKey: ['ek-vichaar-home'] });
    },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  return (
    <div className="space-y-5">
      <SeoMeta title={t('एक विचार समीक्षा', 'Ek Vichaar Review')} noIndex />
      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <Lightbulb className="h-6 w-6 text-brand" />
        <h1 className="text-2xl font-extrabold">{t('एक विचार समीक्षा कतार', 'Ek Vichaar Review Queue')}</h1>
      </div>
      <p className="text-sm text-ink-secondary">{t('पाठकों के विचार और मीडिया जांचें। स्वीकृत योगदान ही सार्वजनिक होंगे।', 'Review reader thoughts and media. Only approved contributions are made public.')}</p>
      {message && <p role="status" className="border border-paper-border bg-paper-subtle p-3 text-sm">{message}</p>}
      {queue.isLoading ? (
        <p>{t('समीक्षा कतार लोड हो रही है...', 'Loading review queue...')}</p>
      ) : queue.isError ? (
        <p role="alert" className="text-sm text-red-700">{t('समीक्षा कतार लोड नहीं हो सकी।', 'Could not load the review queue.')}</p>
      ) : queue.data.length === 0 ? (
        <p className="border border-paper-border bg-white p-6 text-sm text-ink-secondary">{t('समीक्षा के लिए कोई विचार लंबित नहीं है।', 'There are no thoughts awaiting review.')}</p>
      ) : (
        <div className="space-y-4">
          {queue.data.map((item) => {
            const mediaUrl = `/api/v1/editorial/ek-vichaar/${item._id}/media`;
            return (
              <article key={item._id} className="overflow-hidden border border-paper-border bg-white">
                {item.mediaType === 'IMAGE' && <img src={mediaUrl} alt={item.title} className="max-h-96 w-full bg-paper-subtle object-contain" />}
                {item.mediaType === 'VIDEO' && (
                  <video controls preload="metadata" className="max-h-96 w-full bg-black">
                    <source src={mediaUrl} type={item.mimeType} />
                  </video>
                )}
                <div className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold">{item.title}</h2>
                      <p className="mt-1 text-xs text-ink-muted">{item.authorName} · {item.authorEmail} · {formatHindiDate(item.createdAt, true)}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                      {item.mediaType === 'IMAGE' ? <Image className="h-4 w-4" /> : item.mediaType === 'VIDEO' ? <Video className="h-4 w-4" /> : <Lightbulb className="h-4 w-4" />}
                      {item.mediaType || t('केवल पाठ', 'Text only')}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{item.thought}</p>
                  <label className="block text-sm font-semibold">
                    {t('समीक्षा टिप्पणी (वैकल्पिक)', 'Review note (optional)')}
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={notes[item._id] || ''}
                      onChange={(event) => setNotes((previous) => ({ ...previous, [item._id]: event.target.value }))}
                      className="mt-1 w-full border border-paper-border px-3 py-2 font-normal"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={review.isPending}
                      onClick={() => review.mutate({ id: item._id, decision: 'approve' })}
                      className="bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      {t('स्वीकृत करें और प्रकाशित करें', 'Approve and publish')}
                    </button>
                    <button
                      type="button"
                      disabled={review.isPending}
                      onClick={() => review.mutate({ id: item._id, decision: 'reject' })}
                      className="border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {t('अस्वीकार करें', 'Reject')}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
