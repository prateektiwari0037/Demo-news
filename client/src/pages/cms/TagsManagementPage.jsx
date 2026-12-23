import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

export const TagsManagementPage = () => {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('hi');
  const [msg, setMsg] = useState('');

  const { data: tags = [], isLoading } = useQuery({
    queryKey: ['cms-tags'],
    queryFn: async () => (await api.get('/tags?active=all')).data.data,
  });

  const createTag = useMutation({
    mutationFn: () => api.post('/tags', { name, language }),
    onSuccess: (res) => {
      setMsg(res.data.message);
      setName('');
      qc.invalidateQueries({ queryKey: ['cms-tags'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const deleteTag = useMutation({
    mutationFn: (id) => api.delete(`/tags/${id}`),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['cms-tags'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <SeoMeta title={t('टैग प्रबंधन', 'Tag Management')} noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('टैग प्रबंधन', 'Tags Management')}
      </h1>
      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createTag.mutate();
        }}
        className="bg-white border border-paper-border p-4 flex flex-wrap gap-3 text-sm"
      >
        <input
          required
          minLength={2}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('नया टैग (उदा. शिक्षा, मथुरा, रोजगार)', 'New tag name')}
          className="flex-1 min-w-[200px] px-3 py-2 border border-paper-border"
        />
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="px-3 py-2 border border-paper-border bg-white"
        >
          <option value="hi">हिंदी (hi)</option>
          <option value="en">English (en)</option>
          <option value="both">Both</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand text-white font-semibold hover:bg-brand-dark"
        >
          <Plus className="w-4 h-4" />
          {t('जोड़ें', 'Add Tag')}
        </button>
      </form>

      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : tags.length === 0 ? (
        <p className="bg-white border border-paper-border p-6 text-sm text-ink-secondary">
          {t('अभी कोई टैग नहीं बनाया गया है।', 'No tags created yet.')}
        </p>
      ) : (
        <div className="bg-white border border-paper-border p-4 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag._id}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-paper-subtle border border-paper-border text-sm"
            >
              <strong>#{tag.name}</strong>
              <span className="text-[10px] text-ink-muted">({tag.language})</span>
              <button
                type="button"
                onClick={() => deleteTag.mutate(tag._id)}
                className="text-red-700 hover:text-red-900 ml-1"
                title={t('हटाएं', 'Delete')}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
