import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ThumbsUp, Heart, Lightbulb, Frown } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const REACTIONS = [
  { key: 'LIKE', labelHi: 'पसंद', labelEn: 'Like', icon: ThumbsUp, activeCls: 'bg-brand text-white border-brand' },
  { key: 'LOVE', labelHi: 'बहुत अच्छा', labelEn: 'Love', icon: Heart, activeCls: 'bg-feather-magenta text-white border-feather-magenta' },
  { key: 'INSIGHTFUL', labelHi: 'ज्ञानवर्धक', labelEn: 'Insightful', icon: Lightbulb, activeCls: 'bg-gold text-white border-gold' },
  { key: 'SAD', labelHi: 'दुखद', labelEn: 'Sad', icon: Frown, activeCls: 'bg-feather-teal text-white border-feather-teal' },
];

export const ArticleReactions = ({ articleId }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState('');

  const { data } = useQuery({
    queryKey: ['article-reactions', articleId, user?._id || 'anon'],
    queryFn: async () => (await api.get(`/articles/${articleId}/reactions`)).data.data,
    enabled: Boolean(articleId),
  });

  const mutation = useMutation({
    mutationFn: async (nextKey) => {
      if (data?.userReaction === nextKey) {
        return (await api.delete(`/articles/${articleId}/reactions`)).data.data;
      }
      return (await api.put(`/articles/${articleId}/reactions`, { reaction: nextKey })).data.data;
    },
    onMutate: async (nextKey) => {
      setError('');
      await qc.cancelQueries({ queryKey: ['article-reactions', articleId, user?._id || 'anon'] });
      const prev = qc.getQueryData(['article-reactions', articleId, user?._id || 'anon']);
      if (prev) {
        const nextCounts = { ...prev.counts };
        const oldKey = prev.userReaction;
        if (oldKey && nextCounts[oldKey] > 0) nextCounts[oldKey] -= 1;
        let nextUserReaction = null;
        if (oldKey !== nextKey) {
          nextCounts[nextKey] = (nextCounts[nextKey] || 0) + 1;
          nextUserReaction = nextKey;
        }
        const total = Object.values(nextCounts).reduce((a, b) => a + b, 0);
        qc.setQueryData(['article-reactions', articleId, user?._id || 'anon'], {
          counts: nextCounts,
          total,
          userReaction: nextUserReaction,
        });
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(['article-reactions', articleId, user?._id || 'anon'], ctx.prev);
      }
      setError(getErrorMessage(err));
    },
    onSuccess: (fresh) => {
      qc.setQueryData(['article-reactions', articleId, user?._id || 'anon'], fresh);
    },
  });

  const counts = data?.counts || { LIKE: 0, LOVE: 0, INSIGHTFUL: 0, SAD: 0 };
  const activeKey = data?.userReaction || null;

  const handleClick = (key) => {
    if (!user) {
      navigate('/login');
      return;
    }
    mutation.mutate(key);
  };

  return (
    <div className="mt-6 pt-4 border-t border-paper-border no-print">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
          {t('इस समाचार पर आपकी प्रतिक्रिया', 'React to this article')}
        </p>
        <span className="text-xs text-ink-muted">
          {data?.total || 0} {t('प्रतिक्रियाएं', 'reactions')}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {REACTIONS.map((item) => {
          const Icon = item.icon;
          const isActive = activeKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              disabled={mutation.isPending}
              onClick={() => handleClick(item.key)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold transition-colors ${
                isActive
                  ? item.activeCls
                  : 'bg-white border-paper-border text-ink hover:border-gold'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t(item.labelHi, item.labelEn)}</span>
              <span className={`px-1.5 py-0.2 text-[11px] font-bold ${isActive ? 'bg-black/20' : 'bg-paper-subtle text-ink-secondary'}`}>
                {counts[item.key] || 0}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
};
