import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { CheckCircle, XCircle, RotateCcw, Eye, Check, X, FileText, UserCheck } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { CO_ADMIN_FEATURES, hasPermission } from '../../utils/permissions';
import {
  CHECKLIST_LABELS,
  formatHindiDate,
  ARTICLE_STATUS_LABELS,
} from '../../utils/constants';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SeoMeta } from '../../components/common/SeoMeta';

export const EditorialOverviewPage = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const canReview = hasPermission(user, 'REVIEW_ARTICLES');
  const features = CO_ADMIN_FEATURES.filter((feature) => hasPermission(user, feature.id));
  const { data, isLoading, error } = useQuery({
    queryKey: ['editorial-dashboard', user?._id],
    queryFn: async () => (await api.get('/editorial/dashboard')).data.data,
    enabled: canReview,
  });

  if (isLoading) return <p>लोड हो रहा है...</p>;
  const sc = data?.statusCounts || {};
  const cards = [
    { label: 'जमा (लंबित)', value: sc.SUBMITTED || 0 },
    { label: 'समीक्षाधीन', value: sc.UNDER_REVIEW || 0 },
    { label: 'संशोधन अपेक्षित', value: sc.CHANGES_REQUESTED || 0 },
    { label: 'सत्यापित', value: sc.VERIFIED || 0 },
    { label: 'अस्वीकृत', value: sc.REJECTED || 0 },
  ];

  return (
    <div className="space-y-6">
      <SeoMeta title="संपादकीय डैशबोर्ड" noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('संपादकीय डैशबोर्ड', 'Editorial dashboard')}
      </h1>
      {error && <p role="alert" className="text-red-700">{getErrorMessage(error)}</p>}
      {canReview && !error && <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-white border border-paper-border p-4">
            <p className="text-xs text-ink-secondary font-semibold">{c.label}</p>
            <p className="text-2xl font-extrabold text-ink mt-1">{c.value}</p>
          </div>
        ))}
      </div>}
      {features.length === 0 && <p className="bg-white border border-paper-border p-6">{t('अभी कोई सुविधा उपलब्ध नहीं है। अनुमति के लिए Admin से संपर्क करें।', 'No features have been enabled yet. Contact your admin for access.')}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {features.map((feature) => (
          <Link key={feature.id} to={feature.to} className="bg-white border border-paper-border p-4 hover:border-brand">
            <span className="block font-bold text-brand">{t(feature.label, feature.labelEn)} →</span>
            <span className="block text-sm text-ink-secondary mt-1">{t(feature.description, feature.descriptionEn)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
};

export const EditorialSubmissionsPage = () => {
  const [status, setStatus] = useState('');
  const { data = [], isLoading } = useQuery({
    queryKey: ['editorial-submissions', status],
    queryFn: async () =>
      (await api.get(`/editorial/submissions${status ? `?status=${status}` : ''}`)).data.data,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold">समीक्षा कतार</h1>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-1.5 bg-white border border-paper-border text-sm"
        >
          <option value="">सभी संपादकीय स्थितियां</option>
          {['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'VERIFIED', 'REJECTED'].map((s) => (
            <option key={s} value={s}>{ARTICLE_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p>लोड हो रहा है...</p>
      ) : data.length === 0 ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          समीक्षा के लिए कोई समाचार नहीं मिला।
        </div>
      ) : (
        <div className="bg-white border border-paper-border divide-y divide-paper-border">
          {data.map((a) => (
            <div key={a._id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/editorial/articles/${a._id}`}
                  className="font-bold text-ink hover:text-brand block truncate"
                >
                  {a.currentRevisionId?.headline || a.slug}
                </Link>
                <p className="text-xs text-ink-muted mt-1">
                  संवाददाता: {a.authorId?.fullName} • {a.categoryId?.nameHindi} •{' '}
                  {formatHindiDate(a.submittedAt || a.updatedAt, true)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                <Link
                  to={`/editorial/articles/${a._id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-white text-xs font-semibold hover:bg-neutral-800"
                >
                  <Eye className="w-3.5 h-3.5" />
                  समीक्षा करें
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const EditorialReviewDetailPage = () => {
  const { id } = useParams();
  const qc = useQueryClient();
  const [checklist, setChecklist] = useState({});
  const [reporterFeedback, setReporterFeedback] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [msg, setMsg] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['editorial-article', id],
    queryFn: async () => (await api.get(`/editorial/articles/${id}`)).data.data,
  });

  const actionMutation = useMutation({
    mutationFn: async (action) => {
      if (action === 'start') return api.post(`/editorial/articles/${id}/start-review`);
      if (action === 'verify')
        return api.post(`/editorial/articles/${id}/verify`, {
          verificationChecklist: checklist,
          reporterFeedback,
          internalNotes,
        });
      if (action === 'changes')
        return api.post(`/editorial/articles/${id}/request-changes`, {
          verificationChecklist: checklist,
          reporterFeedback,
          internalNotes,
        });
      if (action === 'reject')
        return api.post(`/editorial/articles/${id}/reject`, {
          verificationChecklist: checklist,
          reporterFeedback,
          internalNotes,
        });
      return null;
    },
    onSuccess: (res) => {
      setMsg(res?.data?.message || 'निर्णय सहेजा गया।');
      qc.invalidateQueries({ queryKey: ['editorial-article', id] });
      qc.invalidateQueries({ queryKey: ['editorial-submissions'] });
      qc.invalidateQueries({ queryKey: ['editorial-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  if (isLoading) return <p>लोड हो रहा है...</p>;
  if (!data?.article) return <p>समाचार नहीं मिला।</p>;

  const { article, reviews = [], history = [] } = data;
  const rev = article.currentRevisionId;
  const safeHtml = DOMPurify.sanitize(rev?.content || '');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SeoMeta title="संपादकीय समीक्षा" noIndex />

      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white border border-paper-border p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge status={article.status} />
            <span className="text-xs text-ink-muted">
              संशोधन #{rev?.revisionNumber || 1} • लेखक: {article.authorId?.fullName}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-ink">{rev?.headline}</h1>
          {rev?.summary && <p className="text-sm text-ink-secondary">{rev.summary}</p>}
          {rev?.featuredImageId?.publicUrl && (
            <img
              src={rev.featuredImageId.publicUrl}
              alt={rev.featuredImageId.altText || ''}
              className="w-full max-h-80 object-cover border border-paper-border"
            />
          )}
          <div className="article-prose text-base pt-3 border-t border-paper-border" dangerouslySetInnerHTML={{ __html: safeHtml }} />

          {rev?.confidentialNotes && (
            <div className="p-3 bg-amber-50 border border-amber-300 text-xs text-amber-950">
              <strong>गोपनीय संवाददाता नोट (सार्वजनिक नहीं):</strong> {rev.confidentialNotes}
            </div>
          )}

          {rev?.sourceReferences?.length > 0 && (
            <div className="pt-3 border-t border-paper-border text-xs">
              <strong>स्रोत संदर्भ:</strong>
              <ul className="list-disc pl-5 mt-1">
                {rev.sourceReferences.map((s, i) => (
                  <li key={i}>{s.title} {s.url && `(${s.url})`}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Review history */}
        <div className="bg-white border border-paper-border p-4 space-y-2 text-xs">
          <h3 className="font-bold text-sm border-b border-paper-border pb-1">स्थिति इतिहास</h3>
          {history.map((h) => (
            <p key={h._id} className="text-ink-secondary">
              {h.fromStatus || 'NEW'} → <strong>{h.toStatus}</strong> ({h.changedBy?.fullName}) — {h.note}
            </p>
          ))}
          {reviews.length > 0 && (
            <div className="pt-2 border-t border-paper-border">
              <h4 className="font-bold mb-1">पूर्व समीक्षाएं</h4>
              {reviews.map((r) => (
                <p key={r._id} className="text-ink-secondary">
                  <strong>{r.decision}</strong> by {r.reviewerId?.fullName}: {r.reporterFeedback}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Checklist & Actions */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-paper-border p-5 space-y-4 text-sm sticky top-4">
          <h2 className="text-lg font-extrabold border-b-2 border-brand pb-2">
            मानव संपादकीय सत्यापन चेकलिस्ट
          </h2>
          {msg && (
            <div className="p-2.5 bg-paper-subtle border border-paper-border text-xs font-medium">{msg}</div>
          )}

          {article.status === 'SUBMITTED' && (
            <button
              type="button"
              onClick={() => actionMutation.mutate('start')}
              className="w-full py-2 bg-blue-700 text-white font-semibold hover:bg-blue-800"
            >
              समीक्षा प्रारंभ करें (UNDER_REVIEW)
            </button>
          )}

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {Object.entries(CHECKLIST_LABELS).map(([key, label]) => (
              <label key={key} className="flex items-start gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checklist[key])}
                  onChange={(e) => setChecklist({ ...checklist, [key]: e.target.checked })}
                  className="mt-0.5 accent-brand"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block font-semibold text-xs mb-1">
              संवाददाता को प्रतिक्रिया (संशोधन/अस्वीकृति के लिए आवश्यक)
            </label>
            <textarea
              rows={3}
              value={reporterFeedback}
              onChange={(e) => setReporterFeedback(e.target.value)}
              className="w-full px-3 py-2 border border-paper-border text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-xs mb-1">आंतरिक संपादकीय टिप्पणी</label>
            <textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="w-full px-3 py-2 border border-paper-border text-xs"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-paper-border">
            <button
              type="button"
              onClick={() => actionMutation.mutate('verify')}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-emerald-700 text-white font-semibold hover:bg-emerald-800"
            >
              <CheckCircle className="w-4 h-4" />
              सत्यापित करें (प्रकाशन कतार में भेजें)
            </button>
            <button
              type="button"
              onClick={() => actionMutation.mutate('changes')}
              className="w-full flex items-center justify-center gap-1.5 py-2 bg-amber-600 text-white font-semibold hover:bg-amber-700"
            >
              <RotateCcw className="w-4 h-4" />
              संशोधन का अनुरोध करें
            </button>
            <button
              type="button"
              onClick={() => actionMutation.mutate('reject')}
              className="w-full flex items-center justify-center gap-1.5 py-2 bg-red-700 text-white font-semibold hover:bg-red-800"
            >
              <XCircle className="w-4 h-4" />
              अस्वीकार करें
            </button>
          </div>
          <p className="text-[11px] text-ink-muted">
            नोट: Co-Admin समाचार को सत्यापित कर सकते हैं; अंतिम प्रकाशन केवल मुख्य संपादक (Admin) द्वारा होता है।
          </p>
        </div>
      </div>
    </div>
  );
};

const DOC_TYPE_LABELS = {
  PROFILE_PHOTO: 'संवाददाता फोटो',
  AADHAAR_CARD: 'आधार कार्ड',
  PAN_CARD: 'पैन कार्ड',
  EDUCATION_PROOF: 'शिक्षा प्रमाण-पत्र',
  ID_PROOF: 'पहचान पत्र',
  PRESS_CARD: 'प्रेस कार्ड',
  PORTFOLIO: 'पोर्टफोलियो',
  OTHER: 'अन्य दस्तावेज़',
};

export const EditorialReporterAppsPage = () => {
  const qc = useQueryClient();
  const { t } = useLanguage();
  const [msg, setMsg] = useState('');
  const [rejectReasons, setRejectReasons] = useState({});

  const { data: apps = [], isLoading } = useQuery({
    queryKey: ['editorial-reporter-apps'],
    queryFn: async () => (await api.get('/editorial/reporter-applications')).data.data,
  });

  const approve = useMutation({
    mutationFn: (id) => api.post(`/editorial/reporter-applications/${id}/approve`, {}),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['editorial-reporter-apps'] });
      qc.invalidateQueries({ queryKey: ['editorial-verified-reporters'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const reject = useMutation({
    mutationFn: ({ id, reason }) =>
      api.post(`/editorial/reporter-applications/${id}/reject`, {
        reason: reason || 'सत्यापन मानदंड पूरे नहीं हुए।',
      }),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['editorial-reporter-apps'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <SeoMeta title="संवाददाता आवेदन समीक्षा" noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('संवाददाता आवेदन एवं दस्तावेज़ सत्यापन', 'Reporter Applications & KYC Review')}
      </h1>
      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>}

      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : apps.length === 0 ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          {t('कोई संवाददाता आवेदन उपलब्ध नहीं है।', 'No reporter applications found.')}
        </div>
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <div key={app._id} className="bg-white border border-paper-border p-5 space-y-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-paper-border pb-3">
                <div>
                  <h2 className="text-lg font-bold text-ink">{app.fullName}</h2>
                  <p className="text-xs text-ink-muted">
                    {app.email} | {t('फ़ोन:', 'Phone:')} {app.phone}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 text-xs font-bold border bg-paper-subtle">
                  {app.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div><strong>{t('पूरा पता:', 'Address:')}</strong> {app.address || '—'}</div>
                <div><strong>{t('शिक्षा:', 'Education:')}</strong> {app.education || '—'}</div>
                <div><strong>{t('आधार संख्या:', 'Aadhaar No:')}</strong> {app.aadhaarNumber || '—'}</div>
                <div><strong>{t('पैन संख्या:', 'PAN No:')}</strong> {app.panNumber || '—'}</div>
                <div><strong>{t('राज्य / जिला:', 'Location:')}</strong> {app.stateId?.nameHindi || ''} {app.districtId?.nameHindi || '—'}</div>
                <div><strong>{t('रिपोर्टिंग क्षेत्र:', 'Beat/Area:')}</strong> {app.reportingArea || '—'}</div>
              </div>

              {(app.experience || app.biography) && (
                <div className="text-xs text-ink-secondary space-y-1">
                  {app.experience && <p><strong>{t('अनुभव:', 'Experience:')}</strong> {app.experience}</p>}
                  {app.biography && <p><strong>{t('परिचय:', 'Bio:')}</strong> {app.biography}</p>}
                </div>
              )}

              {/* Picture & PDF Proof Previews (served securely via Co-Admin endpoint) */}
              {app.documentIds?.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-paper-border">
                  <p className="text-xs font-bold text-ink">{t('अपलोड किए गए फोटो एवं प्रमाण-पत्र:', 'Uploaded Photos & Proofs:')}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {app.documentIds.map((doc) => {
                      const docUrl = `/api/v1/editorial/private-documents/${doc._id}`;
                      const isImg = doc.mimeType?.startsWith('image/');
                      return (
                        <a
                          key={doc._id}
                          href={docUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block border border-paper-border bg-paper-subtle p-2 hover:border-brand space-y-1.5"
                        >
                          <p className="text-[11px] font-bold text-brand truncate">
                            {DOC_TYPE_LABELS[doc.documentType] || doc.documentType}
                          </p>
                          {isImg ? (
                            <img
                              src={docUrl}
                              alt={doc.originalFilename}
                              className="w-full h-24 object-cover border border-paper-border bg-white"
                            />
                          ) : (
                            <div className="h-24 flex flex-col items-center justify-center border border-paper-border bg-white text-ink-muted">
                              <FileText className="w-6 h-6 text-brand" />
                              <span className="text-[10px] mt-1">PDF देखें</span>
                            </div>
                          )}
                          <p className="text-[10px] text-ink-muted truncate">{doc.originalFilename}</p>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {app.status === 'APPROVED' && app.reviewedBy && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-xs text-emerald-900">
                  <UserCheck className="w-3.5 h-3.5 inline mr-1" />
                  {t('सत्यापित किया गया:', 'Verified by:')}{' '}
                  <strong>{app.reviewedBy.fullName}</strong>{' '}
                  {app.reviewedBy.staffId ? `(${app.reviewedBy.staffId})` : ''} •{' '}
                  {formatHindiDate(app.reviewedAt, true)}
                </div>
              )}

              {['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED'].includes(app.status) && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-paper-border">
                  <button
                    onClick={() => approve.mutate(app._id)}
                    className="inline-flex items-center gap-1 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t('पुष्टि करें एवं संवाददाता सक्रिय करें', 'Confirm & Activate Reporter')}
                  </button>
                  <input
                    value={rejectReasons[app._id] || ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [app._id]: e.target.value }))
                    }
                    placeholder={t('अस्वीकृति कारण...', 'Rejection reason...')}
                    className="px-2.5 py-1.5 border border-paper-border text-xs flex-1 min-w-[160px]"
                  />
                  <button
                    onClick={() => reject.mutate({ id: app._id, reason: rejectReasons[app._id] })}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
                  >
                    <X className="w-3.5 h-3.5" />
                    {t('अस्वीकार करें', 'Reject')}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const EditorialVerifiedReportersPage = () => {
  const { t } = useLanguage();
  const { data: reporters = [], isLoading } = useQuery({
    queryKey: ['editorial-verified-reporters'],
    queryFn: async () => (await api.get('/editorial/verified-reporters')).data.data,
  });

  return (
    <div className="space-y-5">
      <SeoMeta title="मेरे सत्यापित संवाददाता" noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('मेरे द्वारा सत्यापित संवाददाता', 'Reporters Verified by Me')}
      </h1>
      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : reporters.length === 0 ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          {t(
            'आपने अभी तक किसी संवाददाता को सत्यापित नहीं किया है।',
            'You have not verified any reporters yet.'
          )}
        </div>
      ) : (
        <div className="bg-white border border-paper-border overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-paper-subtle border-b border-paper-border text-xs uppercase">
              <tr>
                <th className="p-3">{t('नाम', 'Name')}</th>
                <th className="p-3">{t('ईमेल / फ़ोन', 'Email / Phone')}</th>
                <th className="p-3">{t('क्षेत्र', 'Location / Area')}</th>
                <th className="p-3">{t('सत्यापन तिथि', 'Verified At')}</th>
                <th className="p-3">{t('स्थिति', 'Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border">
              {reporters.map((r) => (
                <tr key={r._id}>
                  <td className="p-3 font-semibold">{r.displayName}</td>
                  <td className="p-3 text-xs text-ink-secondary">
                    {r.userId?.email} {r.userId?.phone ? `• ${r.userId.phone}` : ''}
                  </td>
                  <td className="p-3 text-xs">
                    {r.districtId?.nameHindi || ''} {r.reportingArea ? `(${r.reportingArea})` : ''}
                  </td>
                  <td className="p-3 text-xs text-ink-muted">
                    {formatHindiDate(r.approvedAt, true)}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300">
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
