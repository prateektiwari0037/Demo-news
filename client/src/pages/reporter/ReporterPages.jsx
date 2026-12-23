import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Undo,
  Redo,
  Heading2,
  Heading3,
  Minus,
  Image as ImageIcon,
  Plus,
  Send,
  Save,
  Trash2,
  Eye,
  Maximize2,
  Minimize2,
  Copy,
  History,
  RotateCcw,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatHindiDate, ARTICLE_STATUS_LABELS } from '../../utils/constants';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SeoMeta } from '../../components/common/SeoMeta';

export const ReporterOverviewPage = () => {
  const { t } = useLanguage();
  const { data, isLoading } = useQuery({
    queryKey: ['reporter-dashboard'],
    queryFn: async () => (await api.get('/newsroom/dashboard')).data.data,
  });

  if (isLoading) return <p>{t('लोड हो रहा है...', 'Loading...')}</p>;

  const sc = data?.statusCounts || {};
  const cards = [
    { label: t('कुल समाचार', 'Total Articles'), value: data?.total || 0 },
    { label: t('ड्राफ्ट', 'Drafts'), value: sc.DRAFT || 0 },
    { label: t('जमा / समीक्षाधीन', 'Submitted / Review'), value: (sc.SUBMITTED || 0) + (sc.UNDER_REVIEW || 0) },
    { label: t('संशोधन अपेक्षित', 'Corrections'), value: sc.CHANGES_REQUESTED || 0 },
    { label: t('प्रकाशित', 'Published'), value: sc.PUBLISHED || 0 },
    { label: t('ट्रैश', 'Trash'), value: data?.trashCount || 0 },
  ];

  return (
    <div className="space-y-6">
      <SeoMeta title={t('संवाददाता डैशबोर्ड', 'Reporter Dashboard')} noIndex />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold">{t('संवाददाता न्यूज़ रूम', 'Reporter Newsroom')}</h1>
        <div className="flex gap-2">
          <Link
            to="/reporter/media"
            className="px-3 py-2 border border-paper-border bg-white text-sm font-semibold hover:border-brand"
          >
            {t('मीडिया लाइब्रेरी', 'Media Library')}
          </Link>
          <Link
            to="/reporter/create"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand text-white text-sm font-semibold hover:bg-brand-dark"
          >
            <Plus className="w-4 h-4" />
            {t('नया समाचार लिखें', 'Create News')}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-white border border-paper-border p-4">
            <p className="text-xs text-ink-secondary font-semibold">{c.label}</p>
            <p className="text-2xl font-extrabold text-ink mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-paper-border p-4">
        <div className="flex justify-between items-center mb-3 border-b border-gold pb-1.5">
          <h2 className="text-lg font-bold">{t('हालिया समाचार', 'Recent Articles')}</h2>
          <Link to="/reporter/articles" className="text-xs font-semibold text-brand hover:underline">
            {t('सभी देखें →', 'View all →')}
          </Link>
        </div>
        {!data?.recentArticles?.length ? (
          <p className="text-sm text-ink-secondary">
            {t('अभी कोई समाचार नहीं बनाया गया है।', 'No articles created yet.')}
          </p>
        ) : (
          <div className="divide-y divide-paper-border">
            {data.recentArticles.map((a) => (
              <div key={a._id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <Link
                    to={`/reporter/articles/${a._id}`}
                    className="font-bold text-ink hover:text-brand"
                  >
                    {a.currentRevisionId?.headline || a.slug}
                  </Link>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {a.categoryId?.nameHindi} • {formatHindiDate(a.updatedAt, true)}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ReporterArticlesListPage = ({ filterStatus = '' }) => {
  const { t } = useLanguage();
  const [status, setStatus] = useState(filterStatus);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const qc = useQueryClient();

  const { data = [], isLoading } = useQuery({
    queryKey: ['reporter-articles', status, q],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (q) params.set('q', q);
      return (await api.get(`/articles/my?${params.toString()}`)).data.data;
    },
  });

  const softDelete = useMutation({
    mutationFn: (id) => api.delete(`/articles/${id}`),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['reporter-articles'] });
      qc.invalidateQueries({ queryKey: ['cms-trash'] });
      qc.invalidateQueries({ queryKey: ['reporter-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const duplicate = useMutation({
    mutationFn: (id) => api.post(`/articles/${id}/duplicate`),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['reporter-articles'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold">{t('मेरे समाचार', 'My Articles')}</h1>
        <div className="flex flex-wrap gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('शीर्षक खोजें...', 'Search headlines...')}
            className="px-3 py-1.5 bg-white border border-paper-border text-sm"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-1.5 bg-white border border-paper-border text-sm"
          >
            <option value="">{t('सभी स्थितियां', 'All Statuses')}</option>
            {Object.entries(ARTICLE_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}

      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : !data?.length ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          {t('कोई समाचार नहीं मिला।', 'No articles found.')}
        </div>
      ) : (
        <div className="bg-white border border-paper-border divide-y divide-paper-border">
          {data.map((a) => (
            <div key={a._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/reporter/articles/${a._id}`}
                  className="font-bold text-ink hover:text-brand block truncate"
                >
                  {a.currentRevisionId?.headline || a.slug}
                </Link>
                <p className="text-xs text-ink-muted mt-1">
                  {a.categoryId?.nameHindi} • Rev #{a.currentRevisionId?.revisionNumber || 1} •{' '}
                  {formatHindiDate(a.updatedAt, true)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <StatusBadge status={a.status} />
                <Link
                  to={`/reporter/articles/${a._id}/preview`}
                  className="p-1.5 border border-paper-border hover:bg-paper-subtle"
                  title={t('पूर्वावलोकन', 'Preview')}
                >
                  <Eye className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => duplicate.mutate(a._id)}
                  className="p-1.5 border border-paper-border hover:bg-paper-subtle"
                  title={t('प्रतिलिपि बनाएं', 'Duplicate')}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <Link
                  to={`/reporter/articles/${a._id}`}
                  className="px-2.5 py-1 border border-paper-border text-xs font-semibold hover:bg-paper-subtle"
                >
                  {t('खोलें', 'Open')}
                </Link>
                {a.status === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={() => softDelete.mutate(a._id)}
                    className="p-1.5 text-red-700 border border-paper-border hover:bg-red-50"
                    title={t('ट्रैश में भेजें', 'Move to Trash')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ReporterEditorPage = () => {
  const { id } = useParams();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(id);

  const [headline, setHeadline] = useState('');
  const [subheadline, setSubheadline] = useState('');
  const [language, setLanguage] = useState('hi');
  const [altTranslation, setAltTranslation] = useState({ headline: '', subheadline: '', content: '' });
  const [summary, setSummary] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stateId, setStateId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [reportingLocation, setReportingLocation] = useState('');
  const [youtubeVideoUrl, setYoutubeVideoUrl] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [confidentialNotes, setConfidentialNotes] = useState('');
  const [copyrightDeclared, setCopyrightDeclared] = useState(false);
  const [featuredImage, setFeaturedImage] = useState(null);
  const [additionalImages, setAdditionalImages] = useState([]);
  const [imageCaption, setImageCaption] = useState('');
  const [imageCredit, setImageCredit] = useState('');
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState('');
  const [version, setVersion] = useState(1);
  const [duplicateWarnings, setDuplicateWarnings] = useState([]);
  const [newSource, setNewSource] = useState({ sourceName: '', sourceType: 'ON_GROUND_REPORTING', sourceUrl: '', confidentialityLevel: 'INTERNAL' });
  const [wordStats, setWordStats] = useState({ words: 0, chars: 0, min: 1 });
  const autosaveTimer = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension,
      Placeholder.configure({ placeholder: t('यहाँ समाचार की मुख्य सामग्री लिखें...', 'Write your news story here...') }),
    ],
    content: '',
    onUpdate: ({ editor: ed }) => {
      const txt = ed.getText().trim();
      const words = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
      setWordStats({
        words,
        chars: txt.length,
        min: Math.max(1, Math.ceil(words / 200)),
      });
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['public-locations'],
    queryFn: async () => (await api.get('/locations')).data.data,
  });

  const { data: detail } = useQuery({
    queryKey: ['reporter-article', id],
    queryFn: async () => (await api.get(`/reporter/articles/${id}`)).data.data,
    enabled: isEdit,
  });

  const { data: sources = [] } = useQuery({
    queryKey: ['cms-sources', id],
    queryFn: async () => (await api.get(`/articles/${id}/sources`)).data.data,
    enabled: isEdit,
  });

  const { data: revisions = [] } = useQuery({
    queryKey: ['cms-revisions', id],
    queryFn: async () => (await api.get(`/articles/${id}/revisions`)).data.data,
    enabled: isEdit,
  });

  useEffect(() => {
    if (!detail?.article) return;
    const art = detail.article;
    const rev = art.currentRevisionId;
    if (!rev) return;
    setHeadline(rev.headline || '');
    setSubheadline(art.subheadline || rev.subheadline || '');
    const artLang = art.language || rev.language || 'hi';
    setLanguage(artLang);
    const otherLang = artLang === 'en' ? 'hi' : 'en';
    const otherTr = rev.translations?.[otherLang] || {};
    setAltTranslation({
      headline: otherTr.headline || '',
      subheadline: otherTr.subheadline || '',
      content: otherTr.content || '',
    });
    setSummary(rev.summary || '');
    setCategoryId(art.categoryId?._id || art.categoryId || '');
    setStateId(art.stateId?._id || art.stateId || '');
    setLocationId(art.locationId?._id || art.locationId || '');
    setReportingLocation(rev.reportingLocation || '');
    setYoutubeVideoUrl(rev.youtubeVideoUrl || '');
    setTagsInput((rev.tags || []).join(', '));
    setSeoTitle(art.seo?.title || '');
    setSeoDescription(art.seo?.description || '');
    setCopyrightDeclared(Boolean(art.copyrightDeclared));
    setConfidentialNotes(rev.confidentialNotes || '');
    setFeaturedImage(rev.featuredImageId || null);
    setAdditionalImages(rev.additionalMediaIds || []);
    setVersion(art.version || 1);
    if (editor && editor.getHTML() !== rev.content) {
      editor.commands.setContent(rev.content || '');
      const txt = editor.getText().trim();
      const words = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
      setWordStats({ words, chars: txt.length, min: Math.max(1, Math.ceil(words / 200)) });
    }
  }, [detail, editor]);

  // Debounced autosave (~10 seconds) for existing editable drafts
  useEffect(() => {
    if (!isEdit || !editor) return;
    const status = detail?.article?.status;
    if (!['DRAFT', 'CHANGES_REQUESTED'].includes(status)) return;

    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      try {
        setAutosaveStatus(t('स्वतः सहेजा जा रहा है...', 'Autosaving...'));
        const { data } = await api.patch(`/articles/${id}/autosave`, {
          version,
          headline,
          subheadline,
          summary,
          content: editor.getHTML(),
          contentJson: editor.getJSON(),
          seo: { title: seoTitle, description: seoDescription },
          copyrightDeclared,
        });
        if (data.data?.version) setVersion(data.data.version);
        setAutosaveStatus(
          `${t('सहेजा गया', 'Saved')} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        );
      } catch (err) {
        setAutosaveStatus(getErrorMessage(err, t('ऑटोसेव विफल', 'Autosave failed')));
      }
    }, 10000);

    return () => clearTimeout(autosaveTimer.current);
  }, [headline, subheadline, summary, wordStats.words, seoTitle, seoDescription, copyrightDeclared]);

  const states = locations.filter((l) => l.type === 'STATE');
  const districts = locations.filter(
    (l) => l.type === 'DISTRICT' && (!stateId || String(l.parentId) === stateId)
  );

  const checkDuplicates = async () => {
    if (headline.trim().length < 6) return;
    try {
      const { data } = await api.post('/articles/check-duplicate', {
        headline,
        excludeId: id || null,
      });
      setDuplicateWarnings(data.data.warnings || []);
    } catch {
      // ignore
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('altText', headline || file.name);
      fd.append('caption', imageCaption);
      fd.append('credit', imageCredit);
      const { data } = await api.post('/media/upload/image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFeaturedImage(data.data);
      setMsg(t('इमेज अपलोड एवं ऑप्टिमाइज़ हो गई।', 'Image uploaded & optimized.'));
    } catch (err) {
      setMsg(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleAdditionalImagesUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 10);
    if (!files.length) return;
    setUploading(true);
    setMsg('');
    try {
      const fd = new FormData();
      files.forEach((file) => fd.append('images', file));
      fd.append('altText', headline);
      fd.append('caption', imageCaption);
      fd.append('credit', imageCredit);
      const { data } = await api.post('/reporter/media/upload/multiple', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAdditionalImages((current) => [...current, ...(data.data || [])].slice(0, 10));
      setMsg(t('सभी इमेज अपलोड एवं 450 KB से कम ऑप्टिमाइज़ हो गईं।', 'All images uploaded and optimized under 450 KB.'));
    } catch (err) {
      setMsg(getErrorMessage(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addSource = async () => {
    if (!id || !newSource.sourceName.trim()) return;
    try {
      await api.post(`/articles/${id}/sources`, newSource);
      setNewSource({ sourceName: '', sourceType: 'ON_GROUND_REPORTING', sourceUrl: '', confidentialityLevel: 'INTERNAL' });
      qc.invalidateQueries({ queryKey: ['cms-sources', id] });
      setMsg(t('स्रोत जोड़ा गया।', 'Source added.'));
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const restoreRevision = async (revId) => {
    try {
      const { data } = await api.post(`/articles/${id}/revisions/${revId}/restore`);
      setMsg(data.message);
      qc.invalidateQueries({ queryKey: ['reporter-article', id] });
      qc.invalidateQueries({ queryKey: ['cms-revisions', id] });
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const saveDraft = async (andSubmit = false) => {
    setMsg('');
    try {
      const otherLang = language === 'en' ? 'hi' : 'en';
      const hasAlt =
        altTranslation.headline.trim() || altTranslation.content.trim();
      const payload = {
        headline,
        summary,
        content: editor?.getHTML() || '',
        language,
        translations: hasAlt
          ? {
              [otherLang]: {
                headline: altTranslation.headline.trim(),
                subheadline: altTranslation.subheadline.trim(),
                content: altTranslation.content,
              },
            }
          : undefined,
        categoryId,
        stateId: stateId || null,
        locationId: locationId || null,
        reportingLocation,
        featuredImageId: featuredImage?._id || null,
        additionalMediaIds: additionalImages.map((image) => image._id).filter(Boolean),
        youtubeVideoUrl: youtubeVideoUrl.trim(),
        tags: tagsInput.split(',').map((tItem) => tItem.trim()).filter(Boolean),
        confidentialNotes,
      };
      let articleId = id;
      if (!articleId) {
        const { data } = await api.post('/reporter/articles', payload);
        articleId = data.data.article._id;
      } else {
        await api.patch(`/reporter/articles/${articleId}`, payload);
      }

      // Persist CMS metadata (subheadline, SEO, copyright)
      await api.patch(`/articles/${articleId}/autosave`, {
        subheadline,
        seo: { title: seoTitle, description: seoDescription },
        copyrightDeclared,
        contentJson: editor?.getJSON(),
      });

      if (andSubmit) {
        if (!copyrightDeclared) {
          setMsg(t('जमा करने से पहले कॉपीराइट घोषणा स्वीकार करें।', 'Please accept the copyright declaration before submitting.'));
          return;
        }
        await api.post(`/reporter/articles/${articleId}/submit`);
        setMsg(t('समाचार संपादकीय सत्यापन के लिए जमा कर दिया गया!', 'Article submitted for editorial verification!'));
      } else {
        setMsg(t('ड्राफ्ट सुरक्षित किया गया।', 'Draft saved.'));
      }

      qc.invalidateQueries({ queryKey: ['reporter-articles'] });
      qc.invalidateQueries({ queryKey: ['reporter-dashboard'] });
      if (!id) navigate(`/reporter/articles/${articleId}`, { replace: true });
      else {
        qc.invalidateQueries({ queryKey: ['reporter-article', id] });
        qc.invalidateQueries({ queryKey: ['cms-revisions', id] });
      }
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const articleStatus = detail?.article?.status;

  return (
    <div className={fullscreen ? 'fixed inset-0 z-50 bg-paper p-6 overflow-y-auto' : 'max-w-5xl space-y-5'}>
      <SeoMeta title={isEdit ? t('समाचार संपादित करें', 'Edit Article') : t('नया समाचार लिखें', 'Create News')} noIndex />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-brand pb-2">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold">
            {isEdit ? t('समाचार संपादक', 'News Editor') : t('नया समाचार लिखें', 'Create News')}
          </h1>
          {articleStatus && <StatusBadge status={articleStatus} />}
        </div>
        <div className="flex items-center gap-2 text-xs">
          {autosaveStatus && (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> {autosaveStatus}
            </span>
          )}
          {isEdit && (
            <Link
              to={`/reporter/articles/${id}/preview`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-paper-border bg-white font-semibold hover:border-brand"
            >
              <Eye className="w-3.5 h-3.5" /> {t('पूर्वावलोकन', 'Preview')}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-paper-border bg-white font-semibold hover:border-brand"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {fullscreen ? t('सामान्य', 'Exit') : t('फुलस्क्रीन', 'Focus')}
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>
      )}

      {duplicateWarnings.length > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-400 text-xs text-amber-950 flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>{t('संभावित समान समाचार चेतावनी:', 'Possible Duplicate Warning:')}</strong>{' '}
            {duplicateWarnings.map((w) => w.slug).join(', ')}
          </div>
        </div>
      )}

      <div className="bg-white border border-paper-border p-5 space-y-4 text-sm">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            onBlur={checkDuplicates}
            placeholder={t('सटीक एवं स्पष्ट समाचार शीर्षक (हिंदी या अंग्रेजी)', 'Enter accurate headline (Hindi or English)')}
            className="flex-1 px-3 py-2 border border-paper-border text-base font-bold"
          />
          <button
            type="button"
            onClick={checkDuplicates}
            className="px-3 py-2 border border-paper-border text-xs font-semibold hover:bg-paper-subtle"
          >
            {t('डुप्लीकेट जांचें', 'Check Duplicate')}
          </button>
        </div>

        <input
          value={subheadline}
          onChange={(e) => setSubheadline(e.target.value)}
          placeholder={t('उप-शीर्षक (वैकल्पिक)', 'Subheadline (optional)')}
          className="w-full px-3 py-2 border border-paper-border text-sm"
        />

        <textarea
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder={t('समाचार का संक्षिप्त सारांश', 'Short summary / deck')}
          className="w-full px-3 py-2 border border-paper-border"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="px-3 py-2 border border-paper-border bg-white">
            <option value="">{t('श्रेणी चुनें *', 'Select Category *')}</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.nameHindi} ({c.name})</option>)}
          </select>
          <select value={stateId} onChange={(e) => { setStateId(e.target.value); setLocationId(''); }} className="px-3 py-2 border border-paper-border bg-white">
            <option value="">{t('राज्य चुनें', 'Select State')}</option>
            {states.map((s) => <option key={s._id} value={s._id}>{s.nameHindi}</option>)}
          </select>
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="px-3 py-2 border border-paper-border bg-white">
            <option value="">{t('जिला चुनें', 'Select District')}</option>
            {districts.map((d) => <option key={d._id} value={d._id}>{d.nameHindi}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={reportingLocation} onChange={(e) => setReportingLocation(e.target.value)} placeholder={t('रिपोर्टिंग स्थान (बायलाइन)', 'Reporting location / dateline')} className="px-3 py-2 border border-paper-border" />
          <input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder={t('टैग्स (कॉमा से अलग करें)', 'Tags (comma separated)')} className="px-3 py-2 border border-paper-border" />
        </div>
        <div>
          <label htmlFor="article-youtube-video" className="block text-xs font-semibold mb-1">
            {t('YouTube वीडियो लिंक (वैकल्पिक)', 'YouTube video link (optional)')}
          </label>
          <input
            id="article-youtube-video"
            type="url"
            value={youtubeVideoUrl}
            onChange={(e) => setYoutubeVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>

        {/* Rich Text Editor */}
        <div>
          <div className="flex justify-between items-center mb-1 text-xs text-ink-muted">
            <span className="font-semibold text-ink">{t('मुख्य समाचार सामग्री *', 'Article Body *')}</span>
            <span>
              {wordStats.words} {t('शब्द', 'words')} • {wordStats.chars} {t('अक्षर', 'chars')} • ~{wordStats.min} {t('मिनट पठन', 'min read')}
            </span>
          </div>
          <div className="border border-paper-border">
            <div className="flex flex-wrap gap-1 p-2 bg-paper-subtle border-b border-paper-border">
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive('bold')} title="Bold"><Bold className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive('italic')} title="Italic"><Italic className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} active={editor?.isActive('heading', { level: 2 })} title="H2"><Heading2 className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} active={editor?.isActive('heading', { level: 3 })} title="H3"><Heading3 className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive('bulletList')} title="Bullet List"><List className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive('orderedList')} title="Ordered List"><ListOrdered className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().toggleBlockquote().run()} active={editor?.isActive('blockquote')} title="Quote"><Quote className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().setHorizontalRule().run()} title="Separator"><Minus className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().undo().run()} title="Undo"><Undo className="w-4 h-4" /></ToolbarBtn>
              <ToolbarBtn onClick={() => editor?.chain().focus().redo().run()} title="Redo"><Redo className="w-4 h-4" /></ToolbarBtn>
            </div>
            <EditorContent editor={editor} />
          </div>
        </div>

        {/* Cover Image */}
        <div className="p-4 bg-paper-subtle border border-paper-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-semibold flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-brand" /> {t('कवर इमेज (Sharp ऑप्टिमाइज़्ड WebP)', 'Cover Image')}
            </label>
            <label className="px-3 py-1.5 bg-white border border-paper-border cursor-pointer text-xs font-semibold hover:border-brand">
              {uploading ? t('अपलोड...', 'Uploading...') : t('इमेज चुनें', 'Choose Image')}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={imageCaption} onChange={(e) => setImageCaption(e.target.value)} placeholder={t('कैप्शन', 'Caption')} className="px-3 py-1.5 border border-paper-border bg-white text-xs" />
            <input value={imageCredit} onChange={(e) => setImageCredit(e.target.value)} placeholder={t('फोटो क्रेडिट', 'Credit')} className="px-3 py-1.5 border border-paper-border bg-white text-xs" />
          </div>
          {featuredImage?.publicUrl && (
            <img src={featuredImage.thumbnailUrl || featuredImage.publicUrl} alt="Preview" className="max-h-44 border border-paper-border" />
          )}
        </div>

        {/* Additional News Images */}
        <div className="p-4 bg-white border border-paper-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-brand" />
              {t('अतिरिक्त इमेज (अधिकतम 10)', 'Additional Images (up to 10)')}
            </div>
            <label className="px-3 py-1.5 bg-paper-subtle border border-paper-border cursor-pointer text-xs font-semibold hover:border-brand">
              {uploading ? t('अपलोड...', 'Uploading...') : t('कई इमेज चुनें', 'Choose Multiple Images')}
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAdditionalImagesUpload} />
            </label>
          </div>
          {additionalImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {additionalImages.map((image, index) => (
                <div key={image._id || index} className="relative">
                  <img src={image.thumbnailUrl || image.publicUrl} alt={image.altText || `News image ${index + 1}`} className="w-full h-28 object-cover border border-paper-border" />
                  <button
                    type="button"
                    onClick={() => setAdditionalImages((current) => current.filter((item) => item._id !== image._id))}
                    className="absolute top-1 right-1 px-1.5 py-0.5 bg-white border border-red-300 text-red-700 text-xs"
                    aria-label={t('इमेज हटाएं', 'Remove image')}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SEO Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-paper-border">
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-3 py-2 border border-paper-border bg-white text-xs font-semibold">
            <option value="hi">{t('मुख्य भाषा: हिन्दी (hi)', 'Primary Language: Hindi (hi)')}</option>
            <option value="en">{t('मुख्य भाषा: English (en)', 'Primary Language: English (en)')}</option>
          </select>
          <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder={t('SEO शीर्षक (अधिकतम 60 अक्षर)', 'SEO Title (max 60 chars)')} className="px-3 py-2 border border-paper-border text-xs" />
          <input value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} placeholder={t('मेटा विवरण (अधिकतम 160 अक्षर)', 'Meta Description (max 160 chars)')} className="px-3 py-2 border border-paper-border text-xs" />
        </div>

        {/* Optional Bilingual Translation for Listen to News (TTS) */}
        <details className="border border-paper-border bg-paper-subtle p-3 text-xs">
          <summary className="font-bold cursor-pointer text-ink">
            {language === 'en'
              ? t('वैकल्पिक हिंदी अनुवाद जोड़ें (खबर सुनें / द्विभाषी प्रकाशन हेतु)', 'Optional Hindi Translation (for bilingual audio narration)')
              : t('वैकल्पिक अंग्रेजी अनुवाद जोड़ें (Listen to News / द्विभाषी प्रकाशन हेतु)', 'Optional English Translation (for bilingual audio narration)')}
          </summary>
          <div className="mt-3 space-y-2.5">
            <input
              value={altTranslation.headline}
              onChange={(e) => setAltTranslation({ ...altTranslation, headline: e.target.value })}
              placeholder={language === 'en' ? 'हिंदी शीर्षक' : 'English Headline'}
              className="w-full px-3 py-2 border border-paper-border bg-white"
            />
            <input
              value={altTranslation.subheadline}
              onChange={(e) => setAltTranslation({ ...altTranslation, subheadline: e.target.value })}
              placeholder={language === 'en' ? 'हिंदी उप-शीर्षक (वैकल्पिक)' : 'English Subheadline (optional)'}
              className="w-full px-3 py-2 border border-paper-border bg-white"
            />
            <textarea
              rows={4}
              value={altTranslation.content}
              onChange={(e) => setAltTranslation({ ...altTranslation, content: e.target.value })}
              placeholder={language === 'en' ? 'हिंदी समाचार सामग्री...' : 'English article body...'}
              className="w-full px-3 py-2 border border-paper-border bg-white"
            />
          </div>
        </details>

        {/* Copyright Declaration */}
        <label className="flex items-start gap-2 text-xs p-3 bg-paper-subtle border border-paper-border cursor-pointer">
          <input
            type="checkbox"
            checked={copyrightDeclared}
            onChange={(e) => setCopyrightDeclared(e.target.checked)}
            className="mt-0.5 accent-brand"
          />
          <span>
            <ShieldCheck className="w-3.5 h-3.5 inline text-brand mr-1" />
            {t(
              'मैं घोषित करता/करती हूँ कि यह सामग्री मौलिक है, मेरे स्रोतों पर आधारित है और इसमें कोई कॉपीराइट उल्लंघन नहीं है।',
              'I declare this article is original reporting, backed by my sources, with no copyright infringement.'
            )}
          </span>
        </label>

        <textarea
          rows={2}
          value={confidentialNotes}
          onChange={(e) => setConfidentialNotes(e.target.value)}
          placeholder={t('गोपनीय संपादकीय नोट (सार्वजनिक रूप से नहीं दिखेगा)', 'Confidential editorial notes (never shown publicly)')}
          className="w-full px-3 py-2 border border-paper-border text-xs"
        />

        <div className="flex flex-wrap gap-3 pt-2 border-t border-paper-border">
          <button type="button" onClick={() => saveDraft(false)} className="inline-flex items-center gap-1.5 px-4 py-2 border border-ink bg-white text-ink font-semibold hover:bg-paper-subtle">
            <Save className="w-4 h-4" /> {t('ड्राफ्ट सहेजें', 'Save Draft')}
          </button>
          <button type="button" onClick={() => saveDraft(true)} className="inline-flex items-center gap-1.5 px-5 py-2 bg-brand text-white font-semibold hover:bg-brand-dark">
            <Send className="w-4 h-4" /> {t('सत्यापन के लिए जमा करें', 'Submit for Verification')}
          </button>
        </div>
      </div>

      {/* Sources & Revisions Panels (shown after first save) */}
      {isEdit && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-paper-border p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm border-b border-gold pb-1">
              {t('स्रोत प्रबंधन', 'Source Manager')} ({sources.length})
            </h3>
            <div className="space-y-2">
              <input value={newSource.sourceName} onChange={(e) => setNewSource({ ...newSource, sourceName: e.target.value })} placeholder={t('स्रोत का नाम *', 'Source name *')} className="w-full px-2.5 py-1.5 border border-paper-border" />
              <div className="grid grid-cols-2 gap-2">
                <select value={newSource.sourceType} onChange={(e) => setNewSource({ ...newSource, sourceType: e.target.value })} className="px-2 py-1.5 border bg-white">
                  <option value="ON_GROUND_REPORTING">ON_GROUND_REPORTING</option>
                  <option value="OFFICIAL_STATEMENT">OFFICIAL_STATEMENT</option>
                  <option value="INTERVIEW">INTERVIEW</option>
                  <option value="PRESS_RELEASE">PRESS_RELEASE</option>
                  <option value="CONFIDENTIAL_SOURCE">CONFIDENTIAL_SOURCE</option>
                </select>
                <select value={newSource.confidentialityLevel} onChange={(e) => setNewSource({ ...newSource, confidentialityLevel: e.target.value })} className="px-2 py-1.5 border bg-white">
                  <option value="INTERNAL">INTERNAL</option>
                  <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  <option value="PUBLIC">PUBLIC</option>
                </select>
              </div>
              <input value={newSource.sourceUrl} onChange={(e) => setNewSource({ ...newSource, sourceUrl: e.target.value })} placeholder="https://..." className="w-full px-2.5 py-1.5 border border-paper-border" />
              <button type="button" onClick={addSource} className="px-3 py-1.5 bg-ink text-white font-semibold">
                {t('स्रोत जोड़ें', 'Add Source')}
              </button>
            </div>
            {sources.map((s) => (
              <div key={s._id} className="border-t border-paper-border pt-2">
                <p className="font-semibold">{s.sourceName} <span className="text-[10px] text-brand">[{s.confidentialityLevel}]</span></p>
                <p className="text-ink-muted">{s.sourceType} {s.sourceUrl && `• ${s.sourceUrl}`}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-paper-border p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm border-b border-gold pb-1 flex items-center gap-1.5">
              <History className="w-4 h-4 text-brand" /> {t('संशोधन इतिहास', 'Revision History')} ({revisions.length})
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {revisions.map((r) => (
                <div key={r._id} className="border border-paper-border p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">Rev #{r.revisionNumber} — {r.headline?.slice(0, 45)}</p>
                    <p className="text-ink-muted">{formatHindiDate(r.createdAt, true)} • {r.wordCount || 0} words</p>
                  </div>
                  {['DRAFT', 'CHANGES_REQUESTED'].includes(articleStatus) && (
                    <button
                      type="button"
                      onClick={() => restoreRevision(r._id)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-paper-border hover:border-brand font-semibold shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ToolbarBtn = ({ onClick, active, title, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`p-1.5 border ${
      active ? 'bg-brand text-white border-brand' : 'bg-white text-ink border-paper-border hover:bg-neutral-100'
    }`}
  >
    {children}
  </button>
);
