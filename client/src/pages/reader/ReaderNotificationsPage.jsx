import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

export const ReaderNotificationsPage = () => {
  const { t, formatDate } = useLanguage();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [msg, setMsg] = useState('');

  const { data: res, isLoading } = useQuery({
    queryKey: ['reader-notifications', page, unreadOnly],
    queryFn: async () =>
      (await api.get(`/reader/notifications?page=${page}&limit=20&unreadOnly=${unreadOnly}`)).data,
  });

  const { data: prefs } = useQuery({
    queryKey: ['reader-engagement-prefs'],
    queryFn: async () => (await api.get('/reader/engagement-preferences')).data.data,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['reader-notifications'] });
    qc.invalidateQueries({ queryKey: ['reader-unread-count'] });
    qc.invalidateQueries({ queryKey: ['reader-notifications-dropdown'] });
  };

  const markRead = useMutation({
    mutationFn: (id) => api.patch(`/reader/notifications/${id}/read`),
    onSuccess: invalidate,
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.patch('/reader/notifications/read-all'),
    onSuccess: (r) => {
      setMsg(r.data.message);
      invalidate();
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const deleteOne = useMutation({
    mutationFn: (id) => api.delete(`/reader/notifications/${id}`),
    onSuccess: (r) => {
      setMsg(r.data.message);
      invalidate();
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const updatePref = useMutation({
    mutationFn: (patch) => api.patch('/reader/engagement-preferences', patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reader-engagement-prefs'] });
      setMsg(t('प्राथमिकताएं सहेजी गईं।', 'Preferences saved.'));
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const items = res?.data || [];
  const meta = res?.meta;

  return (
    <div className="space-y-6">
      <SeoMeta title={t('सभी सूचनाएं', 'All Notifications')} noIndex />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-brand" />
          <h1 className="text-2xl font-extrabold">{t('सभी सूचनाएं', 'All Notifications')}</h1>
          {meta?.unreadCount > 0 && (
            <span className="px-2 py-0.5 bg-brand text-white text-xs font-bold">
              {meta.unreadCount} {t('अपठित', 'unread')}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-paper-border cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                setUnreadOnly(e.target.checked);
                setPage(1);
              }}
              className="accent-brand"
            />
            {t('केवल अपठित', 'Unread only')}
          </label>
          {meta?.unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-white font-semibold hover:bg-neutral-800"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              {t('सभी पढ़ी चिह्नित करें', 'Mark all read')}
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>
      )}

      {/* Notification Preferences */}
      {prefs && (
        <div id="notification-preferences" className="bg-white border border-paper-border p-4 space-y-2 text-xs">
          <p className="font-bold text-ink border-b border-gold pb-1">
            {t('सूचना प्राथमिकताएं', 'Notification Preferences')}
          </p>
          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.notifyPublishedNews}
                onChange={(e) => updatePref.mutate({ notifyPublishedNews: e.target.checked })}
                className="accent-brand"
              />
              {t('नए प्रकाशित समाचार', 'New published news')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.notifyAnnouncements}
                onChange={(e) => updatePref.mutate({ notifyAnnouncements: e.target.checked })}
                className="accent-brand"
              />
              {t('प्लेटफ़ॉर्म घोषणाएं', 'Platform announcements')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.notifyReplies}
                onChange={(e) => updatePref.mutate({ notifyReplies: e.target.checked })}
                className="accent-brand"
              />
              {t('उत्तर सूचनाएं', 'Reply alerts')}
            </label>
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : items.length === 0 ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          {t('कोई सूचना उपलब्ध नहीं है।', 'No notifications found.')}
        </div>
      ) : (
        <div className="bg-white border border-paper-border divide-y divide-paper-border">
          {items.map((n) => (
            <div
              key={n._id}
              className={`p-4 flex flex-wrap items-start justify-between gap-3 ${
                !n.isRead ? 'bg-amber-50/50' : ''
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-brand shrink-0" />}
                  <p className="font-bold text-sm text-ink">{n.title}</p>
                </div>
                <p className="text-sm text-ink-secondary">{n.message}</p>
                <div className="flex items-center gap-3 text-xs text-ink-muted">
                  <span>{formatDate(n.createdAt, true)}</span>
                  {n.link && (
                    <Link to={n.link} className="text-brand font-semibold hover:underline">
                      {t('खोलें →', 'Open →')}
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead.mutate(n._id)}
                    className="p-1.5 border border-paper-border hover:bg-paper-subtle text-emerald-700"
                    title={t('पढ़ी हुई चिह्नित करें', 'Mark as read')}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteOne.mutate(n._id)}
                  className="p-1.5 border border-paper-border hover:bg-red-50 text-red-700"
                  title={t('हटाएं', 'Delete')}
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
