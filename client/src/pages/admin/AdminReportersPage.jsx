import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserCheck, ShieldAlert, RotateCcw } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatHindiDate } from '../../utils/constants';
import { SeoMeta } from '../../components/common/SeoMeta';

export const AdminReportersPage = () => {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState(null);

  const { data: reporters = [], isLoading } = useQuery({
    queryKey: ['admin-reporters', statusFilter],
    queryFn: async () =>
      (await api.get(`/admin/reporters${statusFilter ? `?status=${statusFilter}` : ''}`)).data.data,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['public-locations'],
    queryFn: async () => (await api.get('/locations')).data.data,
  });

  const updateReporter = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/admin/reporters/${id}`, payload),
    onSuccess: (res) => {
      setMsg(res.data.message);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['admin-reporters'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const handleStatusChange = (rep, nextStatus) => {
    let statusReason = '';
    if (nextStatus !== 'ACTIVE') {
      statusReason = window.prompt(
        t('निलंबन/रद्दीकरण का कारण दर्ज करें (अनिवार्य):', 'Enter reason for suspension/revocation (required):')
      );
      if (!statusReason || statusReason.trim().length < 3) return;
    }
    updateReporter.mutate({
      id: rep._id,
      payload: { status: nextStatus, statusReason: statusReason.trim() },
    });
  };

  const states = locations.filter((l) => l.type === 'STATE');
  const districts = locations.filter(
    (l) => l.type === 'DISTRICT' && (!editing?.stateId || String(l.parentId) === editing.stateId)
  );

  return (
    <div className="space-y-6">
      <SeoMeta title={t('संवाददाता प्रबंधन', 'Reporter Management')} noIndex />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <div className="flex items-center gap-2">
          <UserCheck className="w-6 h-6 text-brand" />
          <h1 className="text-2xl font-extrabold">{t('संवाददाता प्रबंधन', 'Reporter Management')}</h1>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 bg-white border border-paper-border text-sm"
        >
          <option value="">{t('सभी स्थितियां', 'All Statuses')}</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="REVOKED">REVOKED</option>
        </select>
      </div>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>}

      {editing && (
        <div className="bg-white border-2 border-gold p-5 space-y-3 text-sm">
          <h2 className="font-bold">
            {t('संवाददाता असाइनमेंट अपडेट:', 'Update Reporter Assignment:')} {editing.displayName}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              value={editing.designation}
              onChange={(e) => setEditing({ ...editing, designation: e.target.value })}
              placeholder={t('पदनाम', 'Designation')}
              className="px-3 py-2 border border-paper-border"
            />
            <select
              value={editing.stateId}
              onChange={(e) => setEditing({ ...editing, stateId: e.target.value, districtId: '' })}
              className="px-3 py-2 border border-paper-border bg-white"
            >
              <option value="">{t('राज्य चुनें', 'Select State')}</option>
              {states.map((s) => <option key={s._id} value={s._id}>{s.nameHindi}</option>)}
            </select>
            <select
              value={editing.districtId}
              onChange={(e) => setEditing({ ...editing, districtId: e.target.value })}
              className="px-3 py-2 border border-paper-border bg-white"
            >
              <option value="">{t('जिला चुनें', 'Select District')}</option>
              {districts.map((d) => <option key={d._id} value={d._id}>{d.nameHindi}</option>)}
            </select>
            <input
              value={editing.reportingArea}
              onChange={(e) => setEditing({ ...editing, reportingArea: e.target.value })}
              placeholder={t('रिपोर्टिंग क्षेत्र', 'Reporting Area')}
              className="px-3 py-2 border border-paper-border"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                updateReporter.mutate({
                  id: editing._id,
                  payload: {
                    designation: editing.designation,
                    reportingArea: editing.reportingArea,
                    stateId: editing.stateId || null,
                    districtId: editing.districtId || null,
                  },
                })
              }
              className="px-4 py-1.5 bg-brand text-white text-xs font-semibold"
            >
              {t('सहेजें', 'Save')}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-1.5 border text-xs">
              {t('रद्द करें', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <p>{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : reporters.length === 0 ? (
        <div className="bg-white border border-paper-border p-8 text-center text-sm text-ink-secondary">
          {t('कोई संवाददाता रिकॉर्ड उपलब्ध नहीं है।', 'No reporter profiles found.')}
        </div>
      ) : (
        <div className="bg-white border border-paper-border overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-paper-subtle border-b border-paper-border text-xs uppercase">
              <tr>
                <th className="p-3">{t('संवाददाता / ID', 'Reporter / ID')}</th>
                <th className="p-3">{t('स्थान / क्षेत्र', 'Location / Area')}</th>
                <th className="p-3">{t('समाचार प्रदर्शन', 'Article Stats')}</th>
                <th className="p-3">{t('सत्यापनकर्ता', 'Verified By')}</th>
                <th className="p-3">{t('स्थिति', 'Status')}</th>
                <th className="p-3">{t('कार्रवाई', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border">
              {reporters.map((r) => (
                <tr key={r._id}>
                  <td className="p-3">
                    <p className="font-bold">{r.displayName}</p>
                    <p className="text-xs text-ink-muted">{r.userId?.email}</p>
                    {r.reporterCode && <p className="text-[11px] font-mono text-brand">{r.reporterCode}</p>}
                  </td>
                  <td className="p-3 text-xs">
                    <p>{r.stateId?.nameHindi || '—'} {r.districtId?.nameHindi ? `/ ${r.districtId.nameHindi}` : ''}</p>
                    <p className="text-ink-muted">{r.reportingArea || r.designation}</p>
                  </td>
                  <td className="p-3 text-xs font-mono">
                    Total: {r.stats?.total || 0} | Pub: {r.stats?.published || 0} | Rej: {r.stats?.rejected || 0}
                  </td>
                  <td className="p-3 text-xs">
                    <p>{r.approvedBy?.fullName || '—'}</p>
                    <p className="text-ink-muted">{formatHindiDate(r.approvedAt)}</p>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 text-xs font-semibold border ${r.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-red-50 text-red-800 border-red-300'}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="p-3 flex flex-wrap gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          _id: r._id,
                          displayName: r.displayName,
                          designation: r.designation || '',
                          reportingArea: r.reportingArea || '',
                          stateId: r.stateId?._id || '',
                          districtId: r.districtId?._id || '',
                        })
                      }
                      className="px-2.5 py-1 border border-paper-border hover:border-brand font-semibold"
                    >
                      {t('क्षेत्र बदलें', 'Assign')}
                    </button>
                    {r.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(r, 'SUSPENDED')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-300 text-red-700 hover:bg-red-50 font-semibold"
                      >
                        <ShieldAlert className="w-3 h-3" /> {t('निलंबित', 'Suspend')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(r, 'ACTIVE')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-emerald-300 text-emerald-700 hover:bg-emerald-50 font-semibold"
                      >
                        <RotateCcw className="w-3 h-3" /> {t('पुनः सक्रिय', 'Restore')}
                      </button>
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
