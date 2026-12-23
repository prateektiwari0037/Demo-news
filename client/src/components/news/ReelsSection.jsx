import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUp, ChevronDown, ChevronUp, Heart, Share2 } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const ReelsIcon = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5.5 7.5h13A2.5 2.5 0 0 1 21 10v8.5a2.5 2.5 0 0 1-2.5 2.5h-12A3.5 3.5 0 0 1 3 17.5V10a2.5 2.5 0 0 1 2.5-2.5Z" />
    <path d="m3.7 7.5-.8-3A2 2 0 0 1 4.8 2h11.5l4 5.5" />
    <path d="m7.2 2.2 2 5.3M13 2.2l2 5.3" />
    <path d="m10 11 5 3-5 3z" fill="currentColor" />
  </svg>
);

export const ReelsSection = ({ variant = 'mobile' }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeIndex, setActiveIndex] = useState(null);
  const [actionMessage, setActionMessage] = useState('');
  const touchStartY = useRef(null);
  const wheelLocked = useRef(false);
  const isFloating = variant === 'floating';
  const reelsQueryKey = ['public-reels', user?._id || 'anonymous'];
  const { data: reels = [] } = useQuery({
    queryKey: reelsQueryKey,
    queryFn: async () => (await api.get('/reels?limit=20')).data.data,
  });

  const likeMutation = useMutation({
    mutationFn: ({ reelId, shouldLike }) =>
      shouldLike ? api.put(`/reels/${reelId}/like`) : api.delete(`/reels/${reelId}/like`),
    onMutate: async ({ reelId, shouldLike }) => {
      setActionMessage('');
      await queryClient.cancelQueries({ queryKey: reelsQueryKey });
      const previousReels = queryClient.getQueryData(reelsQueryKey);
      if (previousReels) {
        queryClient.setQueryData(
          reelsQueryKey,
          previousReels.map((reel) =>
            reel._id === reelId
              ? {
                  ...reel,
                  likedByUser: shouldLike,
                  likeCount: Math.max(0, (reel.likeCount || 0) + (shouldLike ? 1 : -1)),
                }
              : reel
          )
        );
      }
      return { previousReels };
    },
    onError: (error, _variables, context) => {
      if (context?.previousReels) queryClient.setQueryData(reelsQueryKey, context.previousReels);
      setActionMessage(getErrorMessage(error));
    },
    onSuccess: (response, { reelId }) => {
      queryClient.setQueryData(reelsQueryKey, (previousReels = []) =>
        previousReels.map((reel) =>
          reel._id === reelId ? { ...reel, ...response.data.data } : reel
        )
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: reelsQueryKey }),
  });

  const closeReels = useCallback(() => {
    setActiveIndex(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('reel')) {
      url.searchParams.delete('reel');
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${url.search}${url.hash}`
      );
    }
  }, []);

  useEffect(() => {
    if (!reels.length) return;
    const reelId = new URLSearchParams(window.location.search).get('reel');
    if (!reelId) return;
    const index = reels.findIndex((reel) => reel._id === reelId);
    if (index >= 0) setActiveIndex(index);
  }, [reels]);

  useEffect(() => {
    if (activeIndex === null) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeReels();
      if (event.key === 'ArrowUp') {
        setActiveIndex((index) => (index + reels.length - 1) % reels.length);
      }
      if (event.key === 'ArrowDown') {
        setActiveIndex((index) => (index + 1) % reels.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, closeReels, reels.length]);

  useEffect(() => {
    if (activeIndex === null) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [activeIndex]);

  const activeReel = activeIndex === null ? null : reels[activeIndex];
  const stepReel = (direction) => {
    setActionMessage('');
    setActiveIndex((index) => (index + direction + reels.length) % reels.length);
  };
  const handleLike = () => {
    if (!user) {
      closeReels();
      navigate('/login');
      return;
    }
    likeMutation.mutate({
      reelId: activeReel._id,
      shouldLike: !activeReel.likedByUser,
    });
  };
  const handleShare = async () => {
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('reel', activeReel._id);
    const shareData = {
      title: activeReel.title,
      text: activeReel.caption || activeReel.title,
      url: shareUrl.toString(),
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        setActionMessage(t('रील साझा की गई।', 'Reel shared.'));
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl.toString());
        setActionMessage(t('रील का लिंक कॉपी किया गया।', 'Reel link copied.'));
      } else {
        setActionMessage(t('इस डिवाइस पर शेयर उपलब्ध नहीं है।', 'Sharing is not available on this device.'));
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        setActionMessage(t('रील साझा नहीं हो सकी।', 'Could not share this reel.'));
      }
    }
  };
  const handleTouchEnd = (event) => {
    const startY = touchStartY.current;
    touchStartY.current = null;
    if (startY === null) return;
    const distance = startY - event.changedTouches[0].clientY;
    if (Math.abs(distance) > 48) stepReel(distance > 0 ? 1 : -1);
  };
  const handleWheel = (event) => {
    if (Math.abs(event.deltaY) < 24 || wheelLocked.current) return;
    wheelLocked.current = true;
    stepReel(event.deltaY > 0 ? 1 : -1);
    window.setTimeout(() => {
      wheelLocked.current = false;
    }, 450);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setActiveIndex(0)}
        disabled={!reels.length}
        className={isFloating
          ? `fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-xl hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${activeIndex !== null ? 'ring-2 ring-white' : ''}`
          : `relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              activeIndex !== null ? 'text-brand' : 'text-ink-secondary'
            }`}
        aria-label={reels.length
          ? t(`रील्स देखें, ${reels.length} वीडियो`, `Watch reels, ${reels.length} videos`)
          : t('अभी कोई रील उपलब्ध नहीं है', 'No reels available yet')}
        aria-pressed={activeIndex !== null}
        title={t('रील्स देखें', 'Watch reels')}
      >
        <ReelsIcon className={isFloating ? 'h-7 w-7' : 'h-6 w-6'} />
        {!isFloating && <span>{t('रील्स', 'Reels')}</span>}
        {reels.length > 0 && (
          <span className={`absolute flex items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ${
            isFloating
              ? '-right-1 -top-1 h-5 min-w-5 bg-red-600'
              : 'right-1/4 top-1 h-4 min-w-4 bg-brand'
          }`}>
            {reels.length > 9 ? '9+' : reels.length}
          </span>
        )}
      </button>

      {activeReel && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeReel.title}
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-black"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeReels();
          }}
          onWheel={handleWheel}
          onTouchStart={(event) => {
            touchStartY.current = event.touches[0].clientY;
          }}
          onTouchEnd={handleTouchEnd}
        >
          <div className="relative flex h-[100dvh] max-h-[900px] w-full max-w-[500px] flex-col items-center justify-center bg-black">
            <video
              key={activeReel._id}
              src={api.getUri({ url: `/reels/${activeReel._id}/video` })}
              className="h-full max-h-[100dvh] w-full bg-black object-cover sm:object-contain"
              controls
              autoPlay
              playsInline
              onEnded={() => stepReel(1)}
            >
              {t('आपका ब्राउज़र वीडियो चलाने का समर्थन नहीं करता।', 'Your browser does not support video playback.')}
            </video>
            <div
              className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent px-4 pb-8 text-white"
              style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={closeReels}
                  className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/50"
                  aria-label={t('रील बंद करें', 'Close reels')}
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="truncate font-extrabold">{t('शब्दबाण', 'ShabdBan')}</p>
                  <p className="text-xs text-white/75">
                    {t('रील्स', 'Reels')} · {activeIndex + 1}/{reels.length}
                  </p>
                </div>
              </div>
              <Link
                to="/latest"
                onClick={closeReels}
                className="pointer-events-auto shrink-0 rounded-lg border border-white/60 bg-black/30 px-3 py-2 text-sm font-bold text-white"
              >
                {t('समाचार पढ़ें', 'Read news')}
              </Link>
            </div>
            <div className="absolute right-4 bottom-[30%] z-20 flex flex-col items-center gap-5 text-white">
              <button
                type="button"
                onClick={handleLike}
                disabled={likeMutation.isPending}
                aria-label={t(
                  activeReel.likedByUser ? 'पसंद हटाएं' : 'रील पसंद करें',
                  activeReel.likedByUser ? 'Unlike reel' : 'Like reel'
                )}
                aria-pressed={Boolean(activeReel.likedByUser)}
                className="flex min-w-12 flex-col items-center gap-1 drop-shadow-lg disabled:opacity-60"
              >
                <Heart
                  className={`h-7 w-7 ${activeReel.likedByUser ? 'fill-red-500 text-red-500' : ''}`}
                />
                <span className="text-xs font-bold">{activeReel.likeCount || 0}</span>
                <span className="text-[11px] font-semibold">{t('पसंद', 'Like')}</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex min-w-12 flex-col items-center gap-1 drop-shadow-lg"
                aria-label={t('रील साझा करें', 'Share reel')}
              >
                <Share2 className="h-7 w-7" />
                <span className="text-[11px] font-semibold">{t('शेयर', 'Share')}</span>
              </button>
            </div>
            {actionMessage && (
              <p
                role="status"
                className="absolute bottom-28 left-4 right-20 z-20 rounded-lg bg-black/70 px-3 py-2 text-sm text-white"
              >
                {actionMessage}
              </p>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-5 pb-24 pt-24 text-white">
              <h3 className="font-bold drop-shadow-lg">{activeReel.title}</h3>
              {activeReel.caption && (
                <p className="mt-1 line-clamp-2 text-sm text-white/90 drop-shadow-lg">{activeReel.caption}</p>
              )}
              {reels.length > 1 && (
                <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-white/90">
                  <ArrowUp className="h-5 w-5" />
                  {t('अगली रील के लिए ऊपर स्वाइप करें', 'Swipe up for the next reel')}
                </p>
              )}
            </div>
            {reels.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => stepReel(-1)}
                  className="absolute left-4 top-1/2 z-20 -translate-y-8 rounded-full bg-black/60 p-2 text-white hover:bg-black"
                  aria-label={t('पिछली रील', 'Previous reel')}
                >
                  <ChevronUp className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() => stepReel(1)}
                  className="absolute left-4 top-1/2 z-20 translate-y-8 rounded-full bg-black/60 p-2 text-white hover:bg-black"
                  aria-label={t('अगली रील', 'Next reel')}
                >
                  <ChevronDown className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
