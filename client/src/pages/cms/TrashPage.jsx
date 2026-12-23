import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatHindiDate } from '../../utils/constants';
import { SeoMeta } from '../../components/common/SeoMeta';

export const TrashPage = () => {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['cms-trash'],
    queryFn: async () => (await api.get('/articles/trash')).data.data,
  });

  const restoreMutation = useMutation({
    mutationFn: (id) => api.post(`/articles/${id}/restore`),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['cms-trash'] });
      qc.invalidateQueries({ queryKey: ['reporter-articles'] });
      qc.invalidateQueries({ queryKey: ['reporter-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <SeoMeta title={t('ट्रैश (हटाए गए ड्राफ्ट)', 'Trash')} noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('ट्रैश (हटाए गए ड्राफ्ट)', 'Trash (Soft-Deleted Drafts)')}
      </h1>
      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}
      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : items.length === 0 ? (
        <div className="bg-white border border-paper-border p-10 text-center text-sm text-ink-secondary">
          {t('ट्रैश खाली है।', 'Trash is empty.')}
        </div>
      ) : (
        <div className="bg-white border border-paper-border divide-y divide-paper-border">
          {items.map((a) => (
            <div key={a._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold text-ink">{a.currentRevisionId?.headline || a.slug}</p>
                <p className="text-xs text-ink-muted">
                  {a.categoryId?.nameHindi} • {t('हटाया गया:', 'Deleted:')} {formatHindiDate(a.deletedAt, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => restoreMutation.mutate(a._id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('पुनर्स्थापित करें', 'Restore')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
