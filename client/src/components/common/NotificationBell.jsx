import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bell, CheckCheck, Settings } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const NotificationBell = ({ variant = 'default' }) => {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const { data: unreadData } = useQuery({
    queryKey: ['reader-unread-count'],
    queryFn: async () => (await api.get('/reader/notifications/unread-count')).data.data,
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const { data: listRes, isLoading, isError, refetch } = useQuery({
    queryKey: ['reader-notifications-dropdown'],
    queryFn: async () => (await api.get('/reader/notifications?limit=20')).data,
    enabled: Boolean(user) && open,
  });

  const markRead = useMutation({
    mutationFn: (id) => api.patch(`/reader/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reader-unread-count'] });
      qc.invalidateQueries({ queryKey: ['reader-notifications-dropdown'] });
      qc.invalidateQueries({ queryKey: ['reader-notifications'] });
    },
    onError: (error) => setActionMessage(getErrorMessage(error)),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.patch('/reader/notifications/read-all'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reader-unread-count'] });
      qc.invalidateQueries({ queryKey: ['reader-notifications-dropdown'] });
      qc.invalidateQueries({ queryKey: ['reader-notifications'] });
    },
    onError: (error) => setActionMessage(getErrorMessage(error)),
  });

  if (!user) return null;

  const unread = unreadData?.unreadCount || 0;
  const items = listRes?.data || [];
  const isInverse = variant === 'inverse';
  const formatRelativeTime = (value) => {
    const timestamp = new Date(value).getTime();
    if (Number.isNaN(timestamp)) return '';
    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    const units = [
      ['year', 31536000],
      ['month', 2592000],
      ['week', 604800],
      ['day', 86400],
      ['hour', 3600],
      ['minute', 60],
      ['second', 1],
    ];
    const formatter = new Intl.RelativeTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      numeric: 'auto',
    });
    const [unit, secondsPerUnit] = units.find(([, size]) => seconds >= size) || units[units.length - 1];
    return formatter.format(-Math.floor(seconds / secondsPerUnit), unit);
  };
  const closePanel = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`relative p-1.5 ${
          isInverse ? 'text-white hover:bg-brand-dark' : 'border border-paper-border bg-white hover:border-gold'
        }`}
        aria-label={t('सूचनाएं', 'Notifications')}
      >
        <Bell className={`w-4 h-4 ${isInverse ? 'text-white' : 'text-ink'}`} />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-brand text-white text-[10px] font-bold flex items-center justify-center rounded-full">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[100] flex bg-black/60 text-white"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePanel();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t('सूचनाएं', 'Notifications')}
            className="ml-auto flex h-full w-full max-w-[520px] flex-col bg-[#17191b] shadow-2xl"
          >
            <header
              className="flex shrink-0 items-center gap-4 border-b border-white/10 bg-[#222426] px-4 pb-4"
              style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}
            >
              <button
                type="button"
                onClick={closePanel}
                className="rounded-full p-2 text-white hover:bg-white/10"
                aria-label={t('वापस जाएं', 'Go back')}
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-extrabold">{t('नोटिफिकेशन्स', 'Notifications')}</h2>
                {unread > 0 && (
                  <p className="text-xs text-white/60">{unread} {t('अपठित', 'unread')}</p>
                )}
              </div>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markAllRead.mutate()}
                  disabled={markAllRead.isPending}
                  className="rounded-full p-2 text-white/80 hover:bg-white/10 disabled:opacity-50"
                  aria-label={t('सभी पढ़ी हुई चिह्नित करें', 'Mark all as read')}
                  title={t('सभी पढ़ें', 'Mark all read')}
                >
                  <CheckCheck className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  closePanel();
                  navigate('/reader/notifications#notification-preferences');
                }}
                className="rounded-full p-2 text-white/80 hover:bg-white/10"
                aria-label={t('सूचना सेटिंग', 'Notification settings')}
                title={t('सेटिंग', 'Settings')}
              >
                <Settings className="h-6 w-6" />
              </button>
            </header>

            {actionMessage && (
              <p role="status" className="mx-4 mt-3 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-100">
                {actionMessage}
              </p>
            )}

            <div className="min-h-0 flex-1 divide-y divide-white/10 overflow-y-auto">
              {isLoading ? (
                <p className="p-6 text-center text-sm text-white/60">{t('लोड हो रहा है...', 'Loading...')}</p>
              ) : isError ? (
                <div className="p-6 text-center text-sm text-white/70">
                  <p>{t('सूचनाएं लोड नहीं हो सकीं।', 'Notifications could not be loaded.')}</p>
                  <button type="button" onClick={() => refetch()} className="mt-3 font-semibold text-sky-300">
                    {t('फिर प्रयास करें', 'Try again')}
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-3 p-10 text-center text-white/60">
                  <Bell className="h-8 w-8" />
                  <p className="text-sm">{t('अभी कोई सूचना नहीं है।', 'No notifications yet.')}</p>
                </div>
              ) : items.map((notification) => {
                const article = notification.articleId?.publishedRevisionId;
                const image = article?.featuredImageId;
                const title = article?.headline || notification.title;
                return (
                  <button
                    key={notification._id}
                    type="button"
                    onClick={() => {
                      if (!notification.isRead) markRead.mutate(notification._id);
                      if (notification.link) {
                        closePanel();
                        navigate(notification.link);
                      }
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-white/[0.04] ${
                      !notification.isRead ? 'bg-white/[0.025]' : ''
                    }`}
                  >
                    {image?.thumbnailUrl || image?.publicUrl ? (
                      <img
                        src={image.thumbnailUrl || image.publicUrl}
                        alt={image.altText || title}
                        className="h-16 w-16 shrink-0 rounded-lg object-cover sm:h-20 sm:w-20"
                      />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#303438] text-sky-300 sm:h-20 sm:w-20">
                        <Bell className="h-6 w-6" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span className={`line-clamp-3 text-base leading-snug sm:text-lg ${
                          notification.isRead ? 'font-medium text-white/80' : 'font-bold text-white'
                        }`}>
                          {title}
                        </span>
                        {!notification.isRead && (
                          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sky-400" aria-label={t('अपठित', 'Unread')} />
                        )}
                      </span>
                      {!article && (
                        <span className="mt-1 line-clamp-2 block text-sm leading-snug text-white/55">
                          {notification.message}
                        </span>
                      )}
                      <span className="mt-2 block text-sm font-medium text-white/40">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <footer
              className="shrink-0 border-t border-white/10 bg-[#222426] p-3 text-center"
              style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
            >
              <button
                type="button"
                onClick={() => {
                  closePanel();
                  navigate('/reader/notifications');
                }}
                className="text-sm font-bold text-sky-300 hover:text-sky-200"
              >
                {t('सभी सूचनाएं देखें', 'View all notifications')}
              </button>
            </footer>
          </section>
        </div>,
        document.body
      )}
    </>
  );
};
