import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clapperboard, Trash2, Upload } from 'lucide-react';
import { SeoMeta } from '../../components/common/SeoMeta';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatHindiDate } from '../../utils/constants';

export const AdminReelsPage = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [message, setMessage] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const videoInputRef = useRef(null);

  const { data: reels = [], isLoading } = useQuery({
    queryKey: ['admin-reels'],
    queryFn: async () => (await api.get('/admin/reels')).data.data,
  });

  const {
    data: uploadConfig,
    isLoading: isUploadConfigLoading,
    error: uploadConfigError,
  } = useQuery({
    queryKey: ['admin-reel-upload-config'],
    queryFn: async () => (await api.get('/admin/reels/upload-config')).data.data,
  });
  const maxFileSizeMb = uploadConfig?.maxFileSizeMb;

  const uploadMutation = useMutation({
    mutationFn: (formData) =>
      api.post('/admin/reels', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    onSuccess: async (response) => {
      setMessage(response.data.message);
      setTitle('');
      setCaption('');
      setVideoFile(null);
      if (videoInputRef.current) videoInputRef.current.value = '';
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-reels'] }),
        queryClient.invalidateQueries({ queryKey: ['public-reels'] }),
      ]);
    },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/reels/${id}`),
    onSuccess: async (response) => {
      setMessage(response.data.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-reels'] }),
        queryClient.invalidateQueries({ queryKey: ['public-reels'] }),
      ]);
    },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  const handleUpload = (event) => {
    event.preventDefault();
    if (!videoFile) {
      setMessage(t('अपलोड करने के लिए वीडियो चुनें।', 'Choose a video to upload.'));
      return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('caption', caption);
    formData.append('video', videoFile);
    setMessage('');
    uploadMutation.mutate(formData);
  };

  const handleVideoSelection = (event) => {
    const file = event.currentTarget.files?.[0] || null;
    setVideoFile(null);
    setMessage('');
    if (!file) return;

    if (!maxFileSizeMb) {
      setMessage(getErrorMessage(uploadConfigError, t('अपलोड सीमा लोड नहीं हो सकी।', 'Could not load upload limit.')));
      event.currentTarget.value = '';
      return;
    }

    if (file.size > maxFileSizeMb * 1024 * 1024) {
      const fileSizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setMessage(
        t(
          `वीडियो ${fileSizeMb} MB का है। अधिकतम सीमा ${maxFileSizeMb} MB है। छोटी फ़ाइल चुनें।`,
          `This video is ${fileSizeMb} MB. The maximum allowed size is ${maxFileSizeMb} MB. Choose a smaller file.`
        )
      );
      event.currentTarget.value = '';
      return;
    }

    setVideoFile(file);
  };

  return (
    <div className="space-y-6">
      <SeoMeta title={t('रील्स प्रबंधन', 'Reels management')} noIndex />
      <div className="flex items-center gap-3 border-b-2 border-brand pb-2">
        <Clapperboard className="h-6 w-6 text-brand" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold">{t('रील्स प्रबंधन', 'Manage Reels')}</h1>
      </div>

      <p className="text-sm text-ink-secondary">
        {t(
          'यहां अपलोड किए गए वीडियो ही सार्वजनिक होमपेज के रील्स सेक्शन में दिखेंगे। केवल Admin वीडियो अपलोड और हटा सकते हैं।',
          'Videos uploaded here appear in the public homepage Reels section. Only admins can upload or remove videos.'
        )}
      </p>

      {message && (
        <div role="alert" className="border border-paper-border bg-paper-subtle p-3 text-sm font-medium">
          {message}
        </div>
      )}

      {uploadConfigError && (
        <div role="alert" className="border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
          {getErrorMessage(uploadConfigError, t('अपलोड सीमा लोड नहीं हो सकी।', 'Could not load upload limit.'))}
        </div>
      )}

      <form onSubmit={handleUpload} className="space-y-4 border border-paper-border bg-white p-4 sm:p-6">
        <h2 className="border-b border-gold pb-2 font-bold">{t('नई रील अपलोड करें', 'Upload a new reel')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-semibold">
            <span>{t('शीर्षक *', 'Title *')}</span>
            <input
              required
              minLength={2}
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full border border-paper-border px-3 py-2 font-normal"
            />
          </label>
          <label className="space-y-1 text-sm font-semibold">
            <span>{t('कैप्शन (वैकल्पिक)', 'Caption (optional)')}</span>
            <input
              maxLength={500}
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              className="w-full border border-paper-border px-3 py-2 font-normal"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 bg-paper-subtle px-4 py-2 text-sm font-semibold text-ink hover:border-brand">
            <Upload className="h-4 w-4 text-brand" />
            <span>{t('MP4 या WebM वीडियो चुनें', 'Choose MP4 or WebM video')}</span>
            <input
              ref={videoInputRef}
              name="video"
              type="file"
              accept="video/mp4,video/webm"
              required
              disabled={uploadMutation.isPending || isUploadConfigLoading || !maxFileSizeMb}
              onChange={handleVideoSelection}
              className="sr-only"
            />
          </label>
          <div className="text-xs text-ink-muted">
            {isUploadConfigLoading
              ? t('अपलोड सीमा लोड हो रही है...', 'Loading upload limit...')
              : maxFileSizeMb
                ? t(`अधिकतम वीडियो आकार: ${maxFileSizeMb} MB`, `Maximum video size: ${maxFileSizeMb} MB`)
                : t('अपलोड सीमा उपलब्ध नहीं है।', 'Upload limit is unavailable.')}
            {videoFile && (
              <p className="mt-1 font-semibold text-ink">
                {videoFile.name} · {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={uploadMutation.isPending || isUploadConfigLoading || !maxFileSizeMb}
            className="min-h-11 bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {uploadMutation.isPending ? t('अपलोड हो रहा है...', 'Uploading...') : t('रील प्रकाशित करें', 'Publish reel')}
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">{t('प्रकाशित रील्स', 'Published reels')}</h2>
        {isLoading ? (
          <p className="text-sm text-ink-secondary">{t('रील्स लोड हो रही हैं...', 'Loading reels...')}</p>
        ) : reels.length === 0 ? (
          <p className="border border-paper-border bg-white p-5 text-sm text-ink-secondary">
            {t('अभी कोई रील प्रकाशित नहीं है।', 'No reels have been published yet.')}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {reels.map((reel) => (
              <article key={reel._id} className="overflow-hidden border border-paper-border bg-white">
                <video
                  src={api.getUri({ url: `/reels/${reel._id}/video` })}
                  className="aspect-[9/16] max-h-[440px] w-full bg-black object-contain"
                  controls
                  preload="metadata"
                  playsInline
                />
                <div className="space-y-2 p-4">
                  <h3 className="font-bold text-ink">{reel.title}</h3>
                  {reel.caption && <p className="text-sm text-ink-secondary">{reel.caption}</p>}
                  <p className="text-xs text-ink-muted">
                    {reel.originalFilename} · {formatHindiDate(reel.createdAt)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(t('क्या आप इस रील को हटाना चाहते हैं?', 'Delete this reel?'))) {
                        deleteMutation.mutate(reel._id);
                      }
                    }}
                    disabled={deleteMutation.isPending}
                    className="inline-flex min-h-10 items-center gap-2 border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('रील हटाएं', 'Delete reel')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
