import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Check, X, Globe, Eye, EyeOff, Zap, Star, FileText, UserPlus, Copy } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatHindiDate, ROLE_LABELS } from '../../utils/constants';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SeoMeta } from '../../components/common/SeoMeta';
import { CoAdminPermissions } from '../../components/common/CoAdminPermissions';

const CoAdminPermissionEditor = ({ user, onSaved }) => {
  const { t } = useLanguage();
  const [permissions, setPermissions] = useState(user.permissions || []);
  const update = useMutation({
    mutationFn: () => api.patch(`/admin/users/${user._id}/permissions`, { permissions }),
    onSuccess: (res) => onSaved(res.data.data),
  });
  return (
    <div className="space-y-3">
      <CoAdminPermissions value={permissions} onChange={setPermissions} disabled={update.isPending} />
      {update.isError && <p role="alert" className="text-red-700">{getErrorMessage(update.error)}</p>}
      <button type="button" disabled={update.isPending} onClick={() => update.mutate()} className="px-4 py-2 bg-brand text-white font-semibold disabled:opacity-60">
        {update.isPending ? t('सहेजा जा रहा है...', 'Saving...') : t('अनुमतियां सहेजें', 'Save permissions')}
      </button>
    </div>
  );
};

export const AdminOverviewPage = () => {
  const { t } = useLanguage();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data.data,
  });

  if (isLoading) return <p>{t('लोड हो रहा है...', 'Loading...')}</p>;
  const eng = data?.engagement || {};
  const metrics = [
    { label: t('कुल उपयोगकर्ता (सक्रिय/निलंबित/प्रतिबंधित)', 'Users (Active / Susp / Ban)'), value: `${data?.totalUsers || 0} (${data?.activeUsers || 0}/${data?.suspendedUsers || 0}/${data?.bannedUsers || 0})` },
    { label: t('सत्यापित संवाददाता', 'Verified Reporters'), value: data?.verifiedReporters || 0 },
    { label: t('लंबित संवाददाता आवेदन', 'Pending Applications'), value: data?.pendingApplications || 0 },
    { label: t('सह-संपादक (Co-Admin)', 'Co-Admins'), value: data?.totalCoAdmins || 0 },
    { label: t('प्रकाशित समाचार', 'Published Articles'), value: data?.publishedArticles || 0 },
    { label: t('प्रकाशन कतार / समीक्षाधीन', 'Queue / Pending'), value: `${data?.publishingQueue || 0} / ${data?.pendingReview || 0}` },
    { label: t('ड्राफ्ट / अस्वीकृत', 'Draft / Rejected'), value: `${data?.draftArticles || 0} / ${data?.rejectedArticles || 0}` },
    { label: t('शिकायतें (खुली / सुलझाई गई)', 'Complaints (Open / Resolved)'), value: `${data?.openComplaints || 0} / ${data?.resolvedComplaints || 0}` },
    { label: t('पठन (दैनिक / साप्ताहिक / मासिक)', 'Reads (24h / 7d / 30d)'), value: `${eng.dailyReads || 0} / ${eng.weeklyReads || 0} / ${eng.monthlyReads || 0}` },
    { label: t('प्रतिक्रियाएं / बुकमार्क', 'Reactions / Bookmarks'), value: `${eng.totalReactions || 0} / ${eng.totalBookmarks || 0}` },
  ];

  const recentActivities = data?.recentActivities || [];

  return (
    <div className="space-y-6">
      <SeoMeta title={t('एडमिन डैशबोर्ड', 'Admin Dashboard')} noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('मुख्य संपादक (Admin) नियंत्रण कक्ष', 'Chief Editor (Admin) Control Panel')}
      </h1>

      {/* Action Alerts */}
      {(data?.pendingApplications > 0 || data?.publishingQueue > 0 || data?.openComplaints > 0) && (
        <div className="bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950 flex flex-wrap gap-4 font-semibold">
          {data.publishingQueue > 0 && (
            <Link to="/admin/publishing-queue" className="underline">
              • {data.publishingQueue} {t('सत्यापित समाचार प्रकाशन कतार में हैं', 'verified articles awaiting publication')}
            </Link>
          )}
          {data.pendingApplications > 0 && (
            <Link to="/admin/reporter-applications" className="underline">
              • {data.pendingApplications} {t('संवाददाता आवेदन लंबित हैं', 'pending reporter applications')}
            </Link>
          )}
          {data.openComplaints > 0 && (
            <Link to="/admin/complaints" className="underline">
              • {data.openComplaints} {t('खुली शिकायतें समीक्षा हेतु हैं', 'open complaints require attention')}
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {metrics.map((m) => (
          <div key={m.label} className="bg-white border border-paper-border p-4">
            <p className="text-xs text-ink-secondary font-semibold">{m.label}</p>
            <p className="text-xl font-extrabold text-ink mt-1">{m.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link to="/admin/publishing-queue" className="px-4 py-2 bg-brand text-white font-semibold hover:bg-brand-dark">
          {t('प्रकाशन कतार देखें', 'Publishing Queue')}
        </Link>
        <Link to="/admin/reporter-applications" className="px-4 py-2 bg-ink text-white font-semibold hover:bg-neutral-800">
          {t('संवाददाता आवेदन जांचें', 'Reporter Applications')}
        </Link>
        <Link to="/admin/analytics" className="px-4 py-2 border border-paper-border bg-white font-semibold hover:border-brand">
          {t('एनालिटिक्स एवं रिपोर्ट्स', 'Analytics & CSV')}
        </Link>
        <Link to="/admin/settings" className="px-4 py-2 border border-paper-border bg-white font-semibold hover:border-brand">
          {t('वेबसाइट सेटिंग्स', 'Website Settings')}
        </Link>
      </div>

      {/* Recent Admin Activity */}
      <div className="bg-white border border-paper-border p-4 space-y-2">
        <div className="flex justify-between items-center border-b border-gold pb-1.5">
          <h2 className="font-bold text-base">{t('हालिया प्रशासनिक गतिविधियां', 'Recent Administrative Activity')}</h2>
          <Link to="/admin/audit-logs" className="text-xs text-brand font-semibold hover:underline">
            {t('सभी लॉग्स देखें →', 'View all logs →')}
          </Link>
        </div>
        {recentActivities.length === 0 ? (
          <p className="text-xs text-ink-muted py-3">{t('कोई गतिविधि दर्ज नहीं।', 'No recent activity.')}</p>
        ) : (
          <div className="divide-y divide-paper-border text-xs">
            {recentActivities.map((act) => (
              <div key={act._id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="font-mono text-brand">{act.action}</strong> ({act.entityType}) —{' '}
                  {act.actorId?.fullName || 'System'}
                </span>
                <span className="text-ink-muted">{formatHindiDate(act.createdAt, true)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminPublishingQueuePage = () => {
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');

  const { data: queue = [], isLoading } = useQuery({
    queryKey: ['admin-publishing-queue'],
    queryFn: async () => (await api.get('/admin/publishing-queue')).data.data,
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, payload }) => api.post(`/admin/articles/${id}/publish`, payload),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-publishing-queue'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      qc.invalidateQueries({ queryKey: ['latest-news-home'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        प्रकाशन कतार (सत्यापित समाचार)
      </h1>
      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}
      {isLoading ? (
        <p>लोड हो रहा है...</p>
      ) : queue.length === 0 ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          प्रकाशन कतार में कोई सत्यापित समाचार नहीं है।
        </div>
      ) : (
        <div className="space-y-3">
          {queue.map((a) => (
            <div key={a._id} className="bg-white border border-paper-border p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">{a.verifiedRevisionId?.headline || a.slug}</p>
                <p className="text-xs text-ink-muted mt-1">
                  संवाददाता: {a.authorId?.fullName} • सत्यापित: {a.verifiedBy?.fullName || 'संपादक'} •{' '}
                  {a.categoryId?.nameHindi}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => publishMutation.mutate({ id: a._id, payload: {} })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  <Globe className="w-3.5 h-3.5" /> प्रकाशित करें
                </button>
                <button
                  onClick={() =>
                    publishMutation.mutate({
                      id: a._id,
                      payload: { isFeatured: true, priority: 80 },
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-white text-xs font-semibold hover:bg-neutral-800"
                >
                  <Star className="w-3.5 h-3.5" /> फीचर्ड + प्रकाशित
                </button>
                <button
                  onClick={() =>
                    publishMutation.mutate({
                      id: a._id,
                      payload: { isBreaking: true, breakingPriority: 10 },
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-brand text-white text-xs font-semibold hover:bg-brand-dark"
                >
                  <Zap className="w-3.5 h-3.5" /> ब्रेकिंग + प्रकाशित
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AdminArticlesPage = () => {
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');
  const { data: articles = [], isLoading } = useQuery({
    queryKey: ['admin-all-articles'],
    queryFn: async () => (await api.get('/admin/articles?limit=50')).data.data,
  });

  const action = useMutation({
    mutationFn: ({ url, body }) => api.patch(url, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-all-articles'] }),
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const unpublish = useMutation({
    mutationFn: (id) => api.post(`/admin/articles/${id}/unpublish`, {}),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-all-articles'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">सभी समाचार प्रबंधन</h1>
      {msg && <div className="p-3 bg-paper-subtle border text-sm">{msg}</div>}
      {isLoading ? (
        <p>लोड हो रहा है...</p>
      ) : (
        <div className="bg-white border border-paper-border overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-paper-subtle border-b border-paper-border text-xs uppercase">
              <tr>
                <th className="p-3">शीर्षक</th>
                <th className="p-3">श्रेणी</th>
                <th className="p-3">स्थिति</th>
                <th className="p-3">विशेष नियंत्रण</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border">
              {articles.map((a) => (
                <tr key={a._id}>
                  <td className="p-3 font-semibold max-w-xs truncate">
                    {a.currentRevisionId?.headline || a.slug}
                  </td>
                  <td className="p-3 text-xs">{a.categoryId?.nameHindi}</td>
                  <td className="p-3"><StatusBadge status={a.status} /></td>
                  <td className="p-3 flex flex-wrap gap-1.5">
                    {a.status === 'PUBLISHED' && (
                      <>
                        <button
                          onClick={() =>
                            action.mutate({
                              url: `/admin/articles/${a._id}/breaking`,
                              body: { isBreaking: !a.isBreaking },
                            })
                          }
                          className={`px-2 py-1 text-xs border ${a.isBreaking ? 'bg-brand text-white border-brand' : 'bg-white'}`}
                        >
                          ब्रेकिंग
                        </button>
                        <button
                          onClick={() =>
                            action.mutate({
                              url: `/admin/articles/${a._id}/featured`,
                              body: { isFeatured: !a.isFeatured },
                            })
                          }
                          className={`px-2 py-1 text-xs border ${a.isFeatured ? 'bg-ink text-white border-ink' : 'bg-white'}`}
                        >
                          फीचर्ड
                        </button>
                        <button
                          onClick={() => unpublish.mutate(a._id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-red-300 text-red-700 hover:bg-red-50"
                        >
                          <EyeOff className="w-3 h-3" /> अप्रकाशित
                        </button>
                      </>
                    )}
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

export const AdminReporterApplicationsPage = () => {
  const qc = useQueryClient();
  const { t } = useLanguage();
  const [msg, setMsg] = useState('');
  const { data: apps = [], isLoading } = useQuery({
    queryKey: ['admin-reporter-apps'],
    queryFn: async () => (await api.get('/admin/reporter-applications')).data.data,
  });

  const { data: verifiedReporters = [] } = useQuery({
    queryKey: ['admin-verified-reporters'],
    queryFn: async () => (await api.get('/admin/verified-reporters')).data.data,
  });

  const approve = useMutation({
    mutationFn: (id) => api.post(`/admin/reporter-applications/${id}/approve`, {}),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-reporter-apps'] });
      qc.invalidateQueries({ queryKey: ['admin-verified-reporters'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const reject = useMutation({
    mutationFn: (id) =>
      api.post(`/admin/reporter-applications/${id}/reject`, {
        reason: 'दस्तावेज़ या पात्रता मानदंड पूरे नहीं हुए।',
      }),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-reporter-apps'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const DOC_LABELS = {
    PROFILE_PHOTO: 'फोटो',
    AADHAAR_CARD: 'आधार',
    PAN_CARD: 'पैन',
    EDUCATION_PROOF: 'शिक्षा प्रमाण',
    ID_PROOF: 'पहचान पत्र',
    OTHER: 'अन्य',
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('संवाददाता आवेदन एवं सत्यापन ऑडिट', 'Reporter Applications & Verification Audit')}
      </h1>
      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}

      {/* Accountability Table: Which Co-Admin verified which Reporter */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold border-b border-gold pb-1">
          {t(
            'सत्यापित संवाददाता — किस Co-Admin ने किस संवाददाता को जोड़ा',
            'Verified Reporters — Which Co-Admin Verified Each Reporter'
          )}
        </h2>
        {verifiedReporters.length === 0 ? (
          <p className="bg-white border border-paper-border p-5 text-sm text-ink-secondary">
            {t('अभी कोई सत्यापित संवाददाता नहीं है।', 'No verified reporters yet.')}
          </p>
        ) : (
          <div className="bg-white border border-paper-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-paper-subtle border-b border-paper-border text-xs uppercase">
                <tr>
                  <th className="p-3">{t('संवाददाता', 'Reporter')}</th>
                  <th className="p-3">{t('क्षेत्र / जिला', 'Location / Area')}</th>
                  <th className="p-3">{t('सत्यापनकर्ता (Co-Admin / Admin)', 'Verified By')}</th>
                  <th className="p-3">{t('सत्यापन तिथि', 'Verified On')}</th>
                  <th className="p-3">{t('स्थिति', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-border">
                {verifiedReporters.map((r) => (
                  <tr key={r._id}>
                    <td className="p-3">
                      <p className="font-semibold">{r.displayName}</p>
                      <p className="text-xs text-ink-muted">{r.userId?.email}</p>
                    </td>
                    <td className="p-3 text-xs">
                      {r.districtId?.nameHindi || ''} {r.reportingArea ? `(${r.reportingArea})` : ''}
                    </td>
                    <td className="p-3">
                      {r.approvedBy ? (
                        <div>
                          <p className="font-semibold text-brand">{r.approvedBy.fullName}</p>
                          <p className="text-xs text-ink-muted">
                            {r.approvedBy.role} {r.approvedBy.staffId ? `• ${r.approvedBy.staffId}` : ''}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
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
      </section>

      {/* Applications List with inline image proofs */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold border-b border-gold pb-1">
          {t('सभी संवाददाता आवेदन', 'All Reporter Applications')}
        </h2>
        {isLoading ? (
          <p>{t('लोड हो रहा है...', 'Loading...')}</p>
        ) : apps.length === 0 ? (
          <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
            {t('कोई आवेदन उपलब्ध नहीं है।', 'No applications available.')}
          </div>
        ) : (
          <div className="space-y-3">
            {apps.map((app) => (
              <div key={app._id} className="bg-white border border-paper-border p-4 space-y-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-bold">{app.fullName} ({app.email})</p>
                    <p className="text-xs text-ink-muted">
                      {t('फ़ोन:', 'Phone:')} {app.phone} • {t('पता:', 'Address:')} {app.address || '—'} • {t('शिक्षा:', 'Education:')} {app.education || '—'}
                    </p>
                    {(app.aadhaarNumber || app.panNumber) && (
                      <p className="text-xs text-ink-muted mt-0.5">
                        Aadhaar: {app.aadhaarNumber || '—'} | PAN: {app.panNumber || '—'}
                      </p>
                    )}
                  </div>
                  <span className="px-2 py-0.5 text-xs font-semibold border bg-paper-subtle h-fit">
                    {app.status}
                  </span>
                </div>

                {app.reviewedBy && (
                  <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5">
                    {t('समीक्षा/सत्यापनकर्ता:', 'Reviewed/Verified By:')}{' '}
                    {app.reviewedBy.fullName}{' '}
                    {app.reviewedBy.staffId ? `(${app.reviewedBy.staffId})` : ''} — {app.reviewedBy.role} •{' '}
                    {formatHindiDate(app.reviewedAt, true)}
                  </p>
                )}

                {app.documentIds?.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {app.documentIds.map((doc) => {
                      const docUrl = `/api/v1/admin/private-documents/${doc._id}`;
                      const isImg = doc.mimeType?.startsWith('image/');
                      return (
                        <a
                          key={doc._id}
                          href={docUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="border border-paper-border bg-paper-subtle p-1.5 hover:border-brand w-28"
                        >
                          <p className="text-[10px] font-bold text-brand truncate mb-1">
                            {DOC_LABELS[doc.documentType] || doc.documentType}
                          </p>
                          {isImg ? (
                            <img src={docUrl} alt={doc.originalFilename} className="w-full h-16 object-cover border" />
                          ) : (
                            <div className="h-16 flex items-center justify-center bg-white border text-ink-muted">
                              <FileText className="w-5 h-5 text-brand" />
                            </div>
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}

                {['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED'].includes(app.status) && (
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => approve.mutate(app._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> {t('स्वीकृत करें', 'Approve')}
                    </button>
                    <button
                      onClick={() => reject.mutate(app._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> {t('अस्वीकार करें', 'Reject')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const AdminUsersPage = () => {
  const qc = useQueryClient();
  const { t, isEnglish } = useLanguage();
  const [msg, setMsg] = useState('');
  const [createdCreds, setCreatedCreds] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [coAdminForm, setCoAdminForm] = useState({
    fullName: '',
    staffId: '',
    email: '',
    phone: '',
    password: '',
    permissions: [],
  });

  const [searchQ, setSearchQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin-users', searchQ, roleFilter, statusFilter],
    queryFn: async () => {
      const p = new URLSearchParams({ limit: '100' });
      if (searchQ) p.set('q', searchQ);
      if (roleFilter) p.set('role', roleFilter);
      if (statusFilter) p.set('status', statusFilter);
      return (await api.get(`/admin/users?${p.toString()}`)).data.data;
    },
  });

  const openUserDetail = async (id) => {
    try {
      const { data } = await api.get(`/admin/users/${id}`);
      setSelectedUserDetail(data.data);
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const deleteUser = useMutation({
    mutationFn: ({ id, reason }) => api.delete(`/admin/users/${id}`, { data: { reason } }),
    onSuccess: (res) => {
      setMsg(res.data.message);
      setSelectedUserDetail(null);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const createCoAdmin = useMutation({
    mutationFn: () => api.post('/admin/co-admins', coAdminForm),
    onSuccess: (res) => {
      setMsg(res.data.message);
      setCreatedCreds(res.data.data.credentials);
      setCopied(false);
      setCoAdminForm({ fullName: '', staffId: '', email: '', phone: '', password: '', permissions: [] });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const handleCopyCredentials = async () => {
    if (!createdCreds) return;
    const text = `ShabdBan Co-Admin Credentials\nID: ${createdCreds.staffId}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}\nLogin: ${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const updateRole = useMutation({
    mutationFn: ({ id, role }) => api.patch(`/admin/users/${id}/role`, { role }),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, accountStatus, reason }) =>
      api.patch(`/admin/users/${id}/status`, { accountStatus, reason }),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const handleStatusSelect = (userObj, nextStatus) => {
    let reason = '';
    if (nextStatus !== 'ACTIVE') {
      reason = window.prompt(
        t('निलंबन / प्रतिबंध / रद्दीकरण का कारण दर्ज करें (अनिवार्य):', 'Enter reason for suspension/ban/revocation (required):')
      );
      if (!reason || reason.trim().length < 3) return;
    }
    updateStatus.mutate({ id: userObj._id, accountStatus: nextStatus, reason: reason.trim() });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold">
          {t('उपयोगकर्ता एवं Co-Admin प्रबंधन', 'Users & Co-Admin Management')}
        </h1>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand text-white text-sm font-semibold hover:bg-brand-dark"
        >
          <UserPlus className="w-4 h-4" />
          {t('नया Co-Admin बनाएं', 'Create Co-Admin')}
        </button>
      </div>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>}

      {/* One-time credentials card shown right after creating a Co-Admin */}
      {createdCreds && (
        <div className="bg-emerald-50 border-2 border-emerald-600 p-5 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-emerald-900 text-base">
              {t(
                'Co-Admin लॉगिन विवरण (अभी सुरक्षित कर लें — पासवर्ड दोबारा नहीं दिखेगा)',
                'Co-Admin Credentials (Save now — password is shown only once)'
              )}
            </h2>
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? t('कॉपी हो गया!', 'Copied!') : t('सभी विवरण कॉपी करें', 'Copy Credentials')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs bg-white border border-emerald-300 p-3">
            <div>
              <span className="block text-ink-muted font-sans font-semibold mb-0.5">Co-Admin ID</span>
              <span className="font-bold text-ink select-all">{createdCreds.staffId}</span>
            </div>
            <div>
              <span className="block text-ink-muted font-sans font-semibold mb-0.5">Email</span>
              <span className="font-bold text-ink select-all">{createdCreds.email}</span>
            </div>
            <div>
              <span className="block text-ink-muted font-sans font-semibold mb-0.5">Password</span>
              <span className="font-bold text-ink select-all">{createdCreds.password}</span>
            </div>
          </div>
        </div>
      )}

      {/* Create Co-Admin Form */}
      {showCreateForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCoAdmin.mutate();
          }}
          className="bg-white border border-paper-border p-5 space-y-4 text-sm"
        >
          <h2 className="text-lg font-bold border-b border-gold pb-1.5">
            {t('नया सह-संपादक (Co-Admin) खाता बनाएं', 'Create New Co-Admin Account')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-xs mb-1">
                {t('पूरा नाम *', 'Full Name *')}
              </label>
              <input
                required
                minLength={2}
                value={coAdminForm.fullName}
                onChange={(e) => setCoAdminForm({ ...coAdminForm, fullName: e.target.value })}
                placeholder={t('उदा. अमित शुक्ला', 'e.g. Amit Shukla')}
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">
                {t('Co-Admin ID (वैकल्पिक — खाली छोड़ें तो स्वतः बनेगा)', 'Co-Admin ID (Optional — auto-generated)')}
              </label>
              <input
                value={coAdminForm.staffId}
                onChange={(e) => setCoAdminForm({ ...coAdminForm, staffId: e.target.value })}
                placeholder="SB-CA-001"
                className="w-full px-3 py-2 border border-paper-border uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">
                {t('ईमेल पता (वैकल्पिक — खाली छोड़ें तो स्वतः बनेगा)', 'Email (Optional — auto-generated)')}
              </label>
              <input
                type="email"
                value={coAdminForm.email}
                onChange={(e) => setCoAdminForm({ ...coAdminForm, email: e.target.value })}
                placeholder={t('खाली छोड़ें तो स्वतः बनेगा', 'Leave blank to auto-generate')}
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">
                {t('फ़ोन नंबर (वैकल्पिक)', 'Phone (Optional)')}
              </label>
              <input
                value={coAdminForm.phone}
                onChange={(e) => setCoAdminForm({ ...coAdminForm, phone: e.target.value })}
                placeholder="+91-..."
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-xs mb-1">
                {t(
                  'पासवर्ड (वैकल्पिक — न्यूनतम 8 अक्षर, खाली छोड़ें तो सुरक्षित पासवर्ड स्वतः बनेगा)',
                  'Password (Optional — min 8 chars, leave blank to auto-generate)'
                )}
              </label>
              <input
                type="text"
                minLength={8}
                value={coAdminForm.password}
                onChange={(e) => setCoAdminForm({ ...coAdminForm, password: e.target.value })}
                placeholder={t('खाली छोड़ें या नया पासवर्ड दर्ज करें', 'Leave blank to auto-generate')}
                className="w-full px-3 py-2 border border-paper-border font-mono"
              />
            </div>
          </div>
          <CoAdminPermissions
            value={coAdminForm.permissions}
            onChange={(permissions) => setCoAdminForm((form) => ({ ...form, permissions }))}
            disabled={createCoAdmin.isPending}
          />
          <button
            type="submit"
            disabled={createCoAdmin.isPending}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            {createCoAdmin.isPending
              ? t('बनाया जा रहा है...', 'Creating...')
              : t('Co-Admin बनाएं और लॉगिन विवरण प्राप्त करें', 'Create Co-Admin & Generate Credentials')}
          </button>
        </form>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm">
        <input
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder={t('नाम, ईमेल या स्टाफ ID खोजें...', 'Search name, email, or staff ID...')}
          className="sm:col-span-2 px-3 py-2 bg-white border border-paper-border"
        />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 bg-white border border-paper-border">
          <option value="">{t('सभी भूमिकाएं', 'All Roles')}</option>
          {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{isEnglish ? k : v}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-white border border-paper-border">
          <option value="">{t('सभी स्थितियां', 'All Statuses')}</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="BANNED">BANNED</option>
          <option value="REVOKED">REVOKED</option>
        </select>
      </div>

      {selectedUserDetail && (
        <div className="bg-white border-2 border-gold p-5 space-y-3 text-xs">
          <div className="flex justify-between items-center border-b border-paper-border pb-2">
            <h3 className="text-base font-bold text-ink">
              {selectedUserDetail.user?.fullName} ({selectedUserDetail.user?.email})
            </h3>
            <button type="button" onClick={() => setSelectedUserDetail(null)} className="px-2 py-1 border">
              {t('बंद करें', 'Close')}
            </button>
          </div>
          <p>
            <strong>Role:</strong> {selectedUserDetail.user?.role} |{' '}
            <strong>Status:</strong> {selectedUserDetail.user?.accountStatus} |{' '}
            <strong>Articles:</strong> {selectedUserDetail.articleCount || 0} |{' '}
            <strong>Complaints:</strong> {selectedUserDetail.complaints?.length || 0}
          </p>
          {selectedUserDetail.user?.statusReason && (
            <p className="text-red-700"><strong>Status Reason:</strong> {selectedUserDetail.user.statusReason}</p>
          )}
          {selectedUserDetail.user?.role === 'CO_ADMIN' && (
            <CoAdminPermissionEditor
              key={selectedUserDetail.user._id}
              user={selectedUserDetail.user}
              onSaved={(user) => {
                setSelectedUserDetail((detail) => detail?.user?._id === user._id ? { ...detail, user } : detail);
                setMsg(t('Co-Admin की अनुमतियां अपडेट हो गईं।', 'Co-admin permissions updated.'));
                qc.invalidateQueries({ queryKey: ['admin-users'] });
              }}
            />
          )}
          <button
            type="button"
            onClick={() => {
              const reason = window.prompt(t('खाता हटाने का कारण दर्ज करें:', 'Enter deletion reason:'));
              if (!reason) return;
              deleteUser.mutate({ id: selectedUserDetail.user._id, reason });
            }}
            className="px-3 py-1.5 bg-red-700 text-white font-semibold"
          >
            {t('खाता हटाएं (Soft Delete)', 'Soft Delete User')}
          </button>
        </div>
      )}

      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : (
        <div className="bg-white border border-paper-border overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-paper-subtle border-b border-paper-border text-xs uppercase">
              <tr>
                <th className="p-3">{t('नाम', 'Name')}</th>
                <th className="p-3">{t('स्टाफ ID', 'Staff ID')}</th>
                <th className="p-3">{t('ईमेल', 'Email')}</th>
                <th className="p-3">{t('भूमिका', 'Role')}</th>
                <th className="p-3">{t('स्थिति', 'Status')}</th>
                <th className="p-3">{t('विवरण', 'Details')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="p-3 font-semibold">{u.fullName}</td>
                  <td className="p-3 text-xs font-mono text-ink-secondary">{u.staffId || '—'}</td>
                  <td className="p-3 text-xs text-ink-secondary">{u.email}</td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={(e) => updateRole.mutate({ id: u._id, role: e.target.value })}
                      className="px-2 py-1 border border-paper-border bg-white text-xs"
                    >
                      {Object.entries(ROLE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{isEnglish ? k : v}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      value={u.accountStatus}
                      onChange={(e) => handleStatusSelect(u, e.target.value)}
                      className="px-2 py-1 border border-paper-border bg-white text-xs"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                      <option value="BANNED">BANNED</option>
                      <option value="REVOKED">REVOKED</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => openUserDetail(u._id)}
                      className="px-2.5 py-1 border border-paper-border text-xs font-semibold hover:border-brand"
                    >
                      {u.role === 'CO_ADMIN' ? t('विवरण और अनुमतियां', 'Details & permissions') : t('प्रोफ़ाइल', 'Inspect')}
                    </button>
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

export const AdminCategoriesPage = () => {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: '', nameHindi: '', slug: '', displayOrder: 0 });
  const [msg, setMsg] = useState('');

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get('/admin/categories')).data.data,
  });

  const create = useMutation({
    mutationFn: () => api.post('/admin/categories', { ...form, displayOrder: Number(form.displayOrder) || 0 }),
    onSuccess: () => {
      setForm({ name: '', nameHindi: '', slug: '', displayOrder: 0 });
      setMsg('नई श्रेणी जोड़ी गई।');
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      qc.invalidateQueries({ queryKey: ['public-categories'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: ({ id, isActive }) => isActive
      ? api.patch(`/admin/categories/${id}`, { isActive: true })
      : api.delete(`/admin/categories/${id}`),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      qc.invalidateQueries({ queryKey: ['public-categories'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">श्रेणी प्रबंधन</h1>
      {msg && <div className="p-3 bg-paper-subtle border text-sm">{msg}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
        className="bg-white border border-paper-border p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-sm"
      >
        <input required placeholder="हिंदी नाम" value={form.nameHindi} onChange={(e) => setForm({ ...form, nameHindi: e.target.value })} className="px-3 py-2 border" />
        <input required placeholder="English name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border" />
        <input placeholder="slug (optional)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 border" />
        <input type="number" placeholder="क्रम" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className="px-3 py-2 border" />
        <button type="submit" disabled={create.isPending} className="bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60">
          {create.isPending ? 'जोड़ा जा रहा है...' : 'जोड़ें'}
        </button>
      </form>
      <div className="bg-white border border-paper-border divide-y">
        {categories.map((c) => (
          <div key={c._id} className="p-3 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0"><strong>{c.nameHindi}</strong> ({c.name}) — <code>{c.slug}</code></span>
            <span className="flex shrink-0 items-center gap-3">
              <span className={`text-xs ${c.isActive ? 'text-emerald-700' : 'text-ink-muted'}`}>
                {c.isActive ? 'लैंडिंग पर दिख रही है' : 'लैंडिंग से छिपी'}
              </span>
              <span className="text-xs text-ink-muted">क्रम: {c.displayOrder}</span>
              <button
                type="button"
                onClick={() => {
                  if (c.isActive) {
                    if (window.confirm(`क्या आप "${c.nameHindi}" श्रेणी को लैंडिंग पेज से छिपाना चाहते हैं? श्रेणी और उससे जुड़ा डेटा सुरक्षित रहेगा।`)) {
                      remove.mutate({ id: c._id, isActive: false });
                    }
                  } else {
                    remove.mutate({ id: c._id, isActive: true });
                  }
                }}
                disabled={remove.isPending}
                className={`rounded p-1 disabled:opacity-50 ${
                  c.isActive
                    ? 'text-ink-secondary hover:bg-paper-subtle'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
                aria-label={`${c.isActive ? 'लैंडिंग से छिपाएं' : 'लैंडिंग पर दिखाएं'}: ${c.nameHindi}`}
                title={c.isActive ? 'लैंडिंग से छिपाएं' : 'लैंडिंग पर दिखाएं'}
              >
                {c.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminComplaintsPage = () => {
  const qc = useQueryClient();
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [notes, setNotes] = useState({});

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['admin-complaints', statusFilter, priorityFilter, q],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (statusFilter) p.set('status', statusFilter);
      if (priorityFilter) p.set('priority', priorityFilter);
      if (q) p.set('q', q);
      return (await api.get(`/admin/complaints?${p.toString()}`)).data.data;
    },
  });

  const update = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/admin/complaints/${id}`, payload),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-complaints'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('शिकायत एवं निवारण प्रबंधन', 'Complaint & Grievance Management')}
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('विषय या विवरण खोजें...', 'Search subject or description...')}
          className="px-3 py-2 bg-white border border-paper-border"
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-white border border-paper-border">
          <option value="">{t('सभी स्थितियां', 'All Statuses')}</option>
          {['OPEN', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED', 'REJECTED', 'DISMISSED', 'CLOSED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="px-3 py-2 bg-white border border-paper-border">
          <option value="">{t('सभी प्राथमिकताएं', 'All Priorities')}</option>
          {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}

      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : items.length === 0 ? (
        <p className="bg-white border border-paper-border p-6 text-sm text-ink-secondary">
          {t('कोई शिकायत नहीं है।', 'No complaints found.')}
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <div key={c._id} className="bg-white border border-paper-border p-4 text-sm space-y-3">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-bold">{c.subject} <span className="text-xs text-brand">({c.category})</span></p>
                  <p className="text-xs text-ink-muted">
                    {c.reporterName || c.userId?.fullName || 'Anonymous'} • {formatHindiDate(c.createdAt, true)}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={c.priority || 'MEDIUM'}
                    onChange={(e) => update.mutate({ id: c._id, payload: { priority: e.target.value } })}
                    className="px-2 py-1 border border-paper-border bg-white font-semibold"
                  >
                    {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <span className="font-semibold px-2 py-1 border bg-paper-subtle">{c.status}</span>
                </div>
              </div>
              <p className="text-ink-secondary">{c.description}</p>
              <div className="flex flex-wrap gap-2 items-center pt-1">
                <input
                  value={notes[c._id] ?? c.resolutionNote ?? ''}
                  onChange={(e) => setNotes({ ...notes, [c._id]: e.target.value })}
                  placeholder={t('आधिकारिक उत्तर / टिप्पणी लिखें...', 'Official response / note...')}
                  className="flex-1 min-w-[200px] px-3 py-1.5 border border-paper-border text-xs"
                />
                <button
                  onClick={() => update.mutate({ id: c._id, payload: { status: 'UNDER_REVIEW', resolutionNote: notes[c._id] ?? c.resolutionNote } })}
                  className="px-2.5 py-1.5 bg-blue-700 text-white text-xs font-semibold"
                >
                  UNDER_REVIEW
                </button>
                <button
                  onClick={() => update.mutate({ id: c._id, payload: { status: 'ESCALATED', resolutionNote: notes[c._id] ?? c.resolutionNote } })}
                  className="px-2.5 py-1.5 bg-amber-600 text-white text-xs font-semibold"
                >
                  ESCALATED
                </button>
                <button
                  onClick={() => update.mutate({ id: c._id, payload: { status: 'RESOLVED', resolutionNote: notes[c._id] || 'संपादकीय समीक्षा के पश्चात निवारण किया गया।' } })}
                  className="px-2.5 py-1.5 bg-emerald-700 text-white text-xs font-semibold"
                >
                  RESOLVED
                </button>
                <button
                  onClick={() => update.mutate({ id: c._id, payload: { status: 'DISMISSED', resolutionNote: notes[c._id] || 'पर्याप्त आधार नहीं।' } })}
                  className="px-2.5 py-1.5 border border-paper-border text-xs font-semibold"
                >
                  DISMISSED
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AdminAuditLogsPage = () => {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => (await api.get('/admin/audit-logs?limit=50')).data.data,
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">ऑडिट लॉग्स</h1>
      {isLoading ? (
        <p>लोड हो रहा है...</p>
      ) : (
        <div className="bg-white border border-paper-border overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-paper-subtle border-b uppercase">
              <tr>
                <th className="p-2.5">समय</th>
                <th className="p-2.5">क्रिया</th>
                <th className="p-2.5">इकाई</th>
                <th className="p-2.5">कर्ता</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="p-2.5 whitespace-nowrap">{formatHindiDate(l.createdAt, true)}</td>
                  <td className="p-2.5 font-mono font-semibold">{l.action}</td>
                  <td className="p-2.5">{l.entityType}</td>
                  <td className="p-2.5">{l.actorId?.fullName || 'सिस्टम'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
