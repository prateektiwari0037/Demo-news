import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2, Image as ImageIcon, Video, FileText, Search } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatHindiDate } from '../../utils/constants';
import { SeoMeta } from '../../components/common/SeoMeta';

export const MediaLibraryPage = () => {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [mediaType, setMediaType] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState('');
  const [meta, setMeta] = useState({ caption: '', altText: '', credit: '' });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['cms-media', mediaType, q],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (mediaType) params.set('mediaType', mediaType);
      if (q) params.set('q', q);
      return (await api.get(`/media?${params.toString()}`)).data.data;
    },
  });

  const handleUpload = async (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(kind);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('caption', meta.caption);
      fd.append('altText', meta.altText);
      fd.append('credit', meta.credit);
      const res = await api.post(`/media/upload/${kind}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMsg(res.data.message);
      setMeta({ caption: '', altText: '', credit: '' });
      qc.invalidateQueries({ queryKey: ['cms-media'] });
    } catch (err) {
      setMsg(getErrorMessage(err));
    } finally {
      setUploading('');
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/media/${id}`),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['cms-media'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const formatBytes = (bytes = 0) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      <SeoMeta title={t('मीडिया लाइब्रेरी', 'Media Library')} noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('केंद्रीकृत मीडिया लाइब्रेरी', 'Centralized Media Library')}
      </h1>

      {msg && (
        <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>
      )}

      {/* Upload Box */}
      <div className="bg-white border border-paper-border p-5 space-y-4 text-sm">
        <h2 className="font-bold border-b border-gold pb-1">
          {t('नई मीडिया अपलोड करें', 'Upload New Media')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={meta.caption}
            onChange={(e) => setMeta({ ...meta, caption: e.target.value })}
            placeholder={t('कैप्शन (वैकल्पिक)', 'Caption (optional)')}
            className="px-3 py-2 border border-paper-border"
          />
          <input
            value={meta.altText}
            onChange={(e) => setMeta({ ...meta, altText: e.target.value })}
            placeholder={t('Alt Text (इमेज विवरण)', 'Alt text')}
            className="px-3 py-2 border border-paper-border"
          />
          <input
            value={meta.credit}
            onChange={(e) => setMeta({ ...meta, credit: e.target.value })}
            placeholder={t('क्रेडिट / फोटोग्राफर', 'Credit / Photographer')}
            className="px-3 py-2 border border-paper-border"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2 bg-brand text-white text-xs font-semibold cursor-pointer hover:bg-brand-dark">
            <ImageIcon className="w-4 h-4" />
            <span>{uploading === 'image' ? t('अपलोड...', 'Uploading...') : t('इमेज अपलोड (JPEG/PNG/WebP)', 'Upload Image')}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleUpload(e, 'image')} />
          </label>
          <label className="inline-flex items-center gap-2 px-4 py-2 bg-ink text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800">
            <Video className="w-4 h-4" />
            <span>{uploading === 'video' ? t('अपलोड...', 'Uploading...') : t('वीडियो अपलोड (MP4/WebM)', 'Upload Video')}</span>
            <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => handleUpload(e, 'video')} />
          </label>
          <label className="inline-flex items-center gap-2 px-4 py-2 border border-paper-border bg-paper-subtle text-ink text-xs font-semibold cursor-pointer hover:border-brand">
            <Upload className="w-4 h-4 text-brand" />
            <span>{uploading === 'document' ? t('अपलोड...', 'Uploading...') : t('साक्ष्य दस्तावेज़ (PDF/Image)', 'Upload Evidence Doc')}</span>
            <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleUpload(e, 'document')} />
          </label>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('फ़ाइल नाम या कैप्शन खोजें...', 'Search filename or caption...')}
            className="w-full pl-9 pr-3 py-2 bg-white border border-paper-border text-sm"
          />
        </div>
        <select
          value={mediaType}
          onChange={(e) => setMediaType(e.target.value)}
          className="px-3 py-2 bg-white border border-paper-border text-sm"
        >
          <option value="">{t('सभी प्रकार', 'All Types')}</option>
          <option value="IMAGE">IMAGE</option>
          <option value="VIDEO">VIDEO</option>
          <option value="DOCUMENT">DOCUMENT</option>
        </select>
      </div>

      {/* Grid */}
      {isLoading ? (
        <p className="text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : items.length === 0 ? (
        <div className="bg-white border border-paper-border p-10 text-center text-sm text-ink-secondary">
          {t('कोई मीडिया फ़ाइल उपलब्ध नहीं है।', 'No media files uploaded yet.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div key={item._id} className="bg-white border border-paper-border flex flex-col">
              <div className="aspect-[16/10] bg-paper-subtle border-b border-paper-border flex items-center justify-center overflow-hidden">
                {item.mediaType === 'IMAGE' && (item.thumbnailUrl || item.publicUrl) ? (
                  <img
                    src={item.thumbnailUrl || item.publicUrl}
                    alt={item.altText || item.originalFilename}
                    className="w-full h-full object-cover"
                  />
                ) : item.mediaType === 'VIDEO' ? (
                  <Video className="w-10 h-10 text-brand" />
                ) : (
                  <FileText className="w-10 h-10 text-gold-dark" />
                )}
              </div>
              <div className="p-3 space-y-1 text-xs flex-1 flex flex-col">
                <div className="flex justify-between items-center gap-1">
                  <span className="font-bold text-brand">{item.mediaType}</span>
                  <span className="px-1.5 py-0.5 border text-[10px] bg-paper-subtle">{item.visibility}</span>
                </div>
                <p className="font-semibold text-ink truncate" title={item.originalFilename}>
                  {item.originalFilename}
                </p>
                {item.caption && <p className="text-ink-secondary line-clamp-2">{item.caption}</p>}
                <p className="text-ink-muted">
                  {formatBytes(item.fileSize)} • {formatHindiDate(item.createdAt)}
                </p>
                <div className="mt-auto pt-2 flex justify-between items-center border-t border-paper-border">
                  <span className="text-[10px] font-semibold text-emerald-700">
                    {item.processingStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(item._id)}
                    className="p-1 text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200"
                    title={t('हटाएं', 'Delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
