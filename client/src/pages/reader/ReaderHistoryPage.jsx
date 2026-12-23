import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { History, Trash2, BookOpen } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

export const ReaderHistoryPage = () => {
  const { t, pickName, formatDate } = useLanguage();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');

  const { data: res, isLoading } = useQuery({
    queryKey: ['reader-history', page],
    queryFn: async () => (await api.get(`/reader/history?page=${page}&limit=20`)).data,
  });

  const { data: prefs } = useQuery({
    queryKey: ['reader-engagement-prefs'],
    queryFn: async () => (await api.get('/reader/engagement-preferences')).data.data,
  });

  const deleteOne = useMutation({
    mutationFn: (articleId) => api.delete(`/reader/history/${articleId}`),
    onSuccess: (r) => {
      setMsg(r.data.message);
      qc.invalidateQueries({ queryKey: ['reader-history'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const clearAll = useMutation({
    mutationFn: () => api.delete('/reader/history'),
    onSuccess: (r) => {
      setMsg(r.data.message);
      setPage(1);
      qc.invalidateQueries({ queryKey: ['reader-history'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const toggleTracking = useMutation({
    mutationFn: (enabled) =>
      api.patch('/reader/engagement-preferences', { trackReadingHistory: enabled }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reader-engagement-prefs'] });
      setMsg(t('पठन इतिहास सेटिंग अपडेट की गई।', 'Reading history setting updated.'));
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const items = res?.data || [];
  const meta = res?.meta;

  return (
    <div className="space-y-6">
      <SeoMeta title={t('पठन इतिहास', 'Reading History')} noIndex />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-brand" />
          <h1 className="text-2xl font-extrabold">{t('पठन इतिहास', 'Reading History')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {prefs && (
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-paper-border cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={prefs.trackReadingHistory}
                onChange={(e) => toggleTracking.mutate(e.target.checked)}
                className="accent-brand"
              />
              {t('इतिहास सहेजें', 'Track history')}
            </label>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t('क्या आप संपूर्ण पठन इतिहास साफ़ करना चाहते हैं?', 'Clear all reading history?'))) {
                  clearAll.mutate();
                }
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-red-300 text-red-700 font-semibold hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('सभी साफ़ करें', 'Clear All')}
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>
      )}

      {isLoading ? (
        <p className="text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : items.length === 0 ? (
        <div className="bg-white border border-paper-border p-10 text-center space-y-3 text-sm text-ink-secondary">
          <p>{t('आपका पठन इतिहास खाली है।', 'Your reading history is empty.')}</p>
          <Link to="/latest" className="inline-block px-4 py-2 bg-brand text-white font-semibold">
            {t('ताज़ा खबरें पढ़ें', 'Read Latest News')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ _id, article, lastViewedAt, progressPercent }) => (
            <div
              key={_id}
              className="bg-white border border-paper-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {article.category && (
                    <span className="font-bold text-brand">{pickName(article.category)}</span>
                  )}
                  <span className="text-ink-muted">
                    {t('अंतिम बार पढ़ा:', 'Last read:')} {formatDate(lastViewedAt, true)}
                  </span>
                </div>
                <Link
                  to={`/news/${article.slug}`}
                  className="font-bold text-ink hover:text-brand block"
                >
                  {article.headline}
                </Link>
                <div className="flex items-center gap-2 max-w-xs">
                  <div className="flex-1 h-1.5 bg-paper-subtle overflow-hidden">
                    <div
                      className="h-full bg-gold"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-ink-muted">
                    {progressPercent}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/news/${article.slug}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-white text-xs font-semibold hover:bg-neutral-800"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {progressPercent >= 95
                    ? t('पुनः पढ़ें', 'Read again')
                    : t('जारी रखें', 'Continue')}
                </Link>
                <button
                  type="button"
                  onClick={() => deleteOne.mutate(article._id)}
                  className="p-1.5 border border-paper-border text-red-700 hover:bg-red-50"
                  title={t('हटाएं', 'Remove')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {meta?.totalPages > 1 && (
        <div className="flex justify-center gap-3 pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 bg-white border border-paper-border text-sm disabled:opacity-50"
          >
            {t('पिछला', 'Previous')}
          </button>
          <span className="text-sm py-1.5">
            {t('पृष्ठ', 'Page')} {meta.page} / {meta.totalPages}
          </span>
          <button
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 bg-white border border-paper-border text-sm disabled:opacity-50"
          >
            {t('अगला', 'Next')}
          </button>
        </div>
      )}
    </div>
  );
};
