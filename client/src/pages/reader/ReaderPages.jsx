import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, Upload } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatHindiDate } from '../../utils/constants';
import { SeoMeta } from '../../components/common/SeoMeta';

export const ReaderProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
  });
  const [msg, setMsg] = useState('');

  const mutation = useMutation({
    mutationFn: () => api.patch('/reader/profile', form),
    onSuccess: async () => {
      await refreshUser();
      setMsg('प्रोफ़ाइल सफलतापूर्वक अपडेट की गई।');
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <SeoMeta title="मेरी प्रोफ़ाइल" noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">मेरी प्रोफ़ाइल</h1>
      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm">{msg}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="bg-white border border-paper-border p-6 space-y-4 text-sm"
      >
        <div>
          <label className="block font-semibold mb-1">ईमेल</label>
          <input value={user?.email || ''} disabled className="w-full px-3 py-2 border bg-paper-subtle text-ink-muted" />
        </div>
        <div>
          <label className="block font-semibold mb-1">पूरा नाम</label>
          <input
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">फ़ोन</label>
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">परिचय (Bio)</label>
          <textarea
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <button type="submit" className="px-5 py-2 bg-brand text-white font-semibold hover:bg-brand-dark">
          सहेजें
        </button>
      </form>
    </div>
  );
};

export const ReaderBookmarksPage = () => {
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['reader-bookmarks'],
    queryFn: async () => (await api.get('/reader/bookmarks')).data.data,
  });

  const removeMutation = useMutation({
    mutationFn: (articleId) => api.delete(`/reader/bookmarks/${articleId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reader-bookmarks'] }),
  });

  return (
    <div className="space-y-5">
      <SeoMeta title="सहेजे गए समाचार" noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">सहेजे गए समाचार</h1>
      {isLoading ? (
        <p className="text-ink-secondary">लोड हो रहा है...</p>
      ) : items.length === 0 ? (
        <p className="bg-white border border-paper-border p-6 text-sm text-ink-secondary">
          आपने अभी कोई समाचार सहेजा नहीं है।
        </p>
      ) : (
        <div className="space-y-3">
          {items.map(({ _id, article, savedAt }) => (
            <div key={_id} className="bg-white border border-paper-border p-4 flex items-center justify-between gap-4">
              <div>
                <Link to={`/news/${article.slug}`} className="font-bold text-ink hover:text-brand">
                  {article.headline}
                </Link>
                <p className="text-xs text-ink-muted mt-1">
                  सहेजा गया: {formatHindiDate(savedAt, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeMutation.mutate(article._id)}
                className="p-2 text-red-700 hover:bg-red-50 border border-paper-border"
                title="हटाएं"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ReaderComplaintsPage = () => {
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['reader-complaints'],
    queryFn: async () => (await api.get('/reader/complaints')).data.data,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold">मेरी शिकायतें</h1>
        <Link to="/complaints" className="px-3 py-1.5 bg-brand text-white text-xs font-semibold">
          नई शिकायत दर्ज करें
        </Link>
      </div>
      {isLoading ? (
        <p>लोड हो रहा है...</p>
      ) : items.length === 0 ? (
        <p className="bg-white border border-paper-border p-6 text-sm text-ink-secondary">
          कोई शिकायत दर्ज नहीं है।
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <div key={c._id} className="bg-white border border-paper-border p-4 text-sm">
              <div className="flex justify-between gap-2">
                <p className="font-bold">{c.subject}</p>
                <span className="px-2 py-0.5 text-xs font-semibold border bg-paper-subtle">
                  {c.status}
                </span>
              </div>
              <p className="text-ink-secondary mt-1">{c.description}</p>
              {c.resolutionNote && (
                <p className="mt-2 p-2 bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <strong>संपादकीय उत्तर:</strong> {c.resolutionNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ReporterApplicationPage = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: '',
    education: '',
    aadhaarNumber: '',
    panNumber: '',
    stateId: '',
    districtId: '',
    reportingArea: '',
    experience: '',
    biography: '',
    supportingInfo: '',
    documentIds: [],
  });
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [msg, setMsg] = useState('');
  const [uploadingType, setUploadingType] = useState('');

  const { data: app, isLoading } = useQuery({
    queryKey: ['my-reporter-app'],
    queryFn: async () => (await api.get('/reporter-applications/me')).data.data,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['public-locations'],
    queryFn: async () => (await api.get('/locations')).data.data,
  });

  const states = locations.filter((l) => l.type === 'STATE');
  const districts = locations.filter(
    (l) => l.type === 'DISTRICT' && (!form.stateId || String(l.parentId) === form.stateId)
  );

  const handleDocUpload = async (e, documentType) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingType(documentType);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('document', file);
      fd.append('documentType', documentType);
      const { data } = await api.post('/reporter-applications/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedDocs((prev) => [...prev, data.data]);
      setForm((prev) => ({
        ...prev,
        documentIds: [...prev.documentIds, data.data._id],
      }));
      setMsg(`${data.data.originalFilename} सुरक्षित रूप से अपलोड किया गया।`);
    } catch (err) {
      setMsg(getErrorMessage(err));
    } finally {
      setUploadingType('');
    }
  };

  const docSlots = [
    { type: 'PROFILE_PHOTO', label: 'संवाददाता की अपनी फोटो (Reporter Photo) *', accept: 'image/jpeg,image/png,image/webp' },
    { type: 'AADHAAR_CARD', label: 'आधार कार्ड (Aadhaar Card Proof) *', accept: '.pdf,image/jpeg,image/png,image/webp' },
    { type: 'PAN_CARD', label: 'पैन कार्ड (PAN Card Proof) *', accept: '.pdf,image/jpeg,image/png,image/webp' },
    { type: 'EDUCATION_PROOF', label: 'शिक्षा प्रमाण-पत्र (Education Proof)', accept: '.pdf,image/jpeg,image/png,image/webp' },
    { type: 'OTHER', label: 'अन्य सहायक दस्तावेज़ (Optional Documents)', accept: '.pdf,image/jpeg,image/png,image/webp' },
  ];

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post('/reporter-applications', {
        ...form,
        stateId: form.stateId || null,
        districtId: form.districtId || null,
      }),
    onSuccess: () => {
      setMsg('आपका संवाददाता आवेदन सह-संपादक (Co-Admin) की समीक्षा के लिए भेज दिया गया है।');
      qc.invalidateQueries({ queryKey: ['my-reporter-app'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  if (isLoading) return <p>लोड हो रहा है...</p>;

  return (
    <div className="max-w-3xl space-y-6">
      <SeoMeta title="संवाददाता आवेदन" noIndex />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        संवाददाता सत्यापन आवेदन (Reporter Verification Form)
      </h1>
      <p className="text-sm text-ink-secondary">
        आवेदन जमा करने के बाद यह सह-संपादक (Co-Admin) के पास समीक्षा हेतु जाएगा। सभी दस्तावेज़ एवं फोटो सुरक्षित एवं निजी रहते हैं।
      </p>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>}

      {app && (
        <div className="bg-white border border-paper-border p-5 space-y-2 text-sm">
          <p className="font-bold">वर्तमान आवेदन स्थिति: <span className="text-brand">{app.status}</span></p>
          <p className="text-ink-secondary">आवेदित नाम: {app.fullName} | फ़ोन: {app.phone}</p>
          {app.address && <p className="text-ink-secondary">पता: {app.address}</p>}
          {app.education && <p className="text-ink-secondary">शिक्षा: {app.education}</p>}
          {app.rejectionReason && (
            <p className="text-red-700 font-semibold">अस्वीकृति कारण: {app.rejectionReason}</p>
          )}
        </div>
      )}

      {user?.role !== 'READER' ? (
        <div className="bg-white border border-paper-border p-6 text-sm">
          आप पहले से ही <strong>{user?.role}</strong> भूमिका में सक्रिय हैं।
        </div>
      ) : (
        (!app || app.status === 'REJECTED') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMutation.mutate();
            }}
            className="bg-white border border-paper-border p-6 space-y-4 text-sm"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">पूरा नाम *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-paper-border"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">फ़ोन नंबर *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-paper-border"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">पूरा पता (Full Address) *</label>
              <textarea
                required
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="मकान नं., मोहल्ला/गांव, शहर, पिनकोड"
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">आधार कार्ड संख्या (Aadhaar Number)</label>
                <input
                  value={form.aadhaarNumber}
                  onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })}
                  placeholder="XXXX XXXX XXXX"
                  className="w-full px-3 py-2 border border-paper-border"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">पैन कार्ड संख्या (PAN Number)</label>
                <input
                  value={form.panNumber}
                  onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                  placeholder="ABCDE1234F"
                  className="w-full px-3 py-2 border border-paper-border uppercase"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">शिक्षा विवरण (Education Details)</label>
              <input
                value={form.education}
                onChange={(e) => setForm({ ...form, education: e.target.value })}
                placeholder="उदा. बी.जे.एम.सी. / स्नातक, विश्वविद्यालय, वर्ष"
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">राज्य</label>
                <select
                  value={form.stateId}
                  onChange={(e) => setForm({ ...form, stateId: e.target.value, districtId: '' })}
                  className="w-full px-3 py-2 border border-paper-border bg-white"
                >
                  <option value="">चुनें</option>
                  {states.map((s) => (
                    <option key={s._id} value={s._id}>{s.nameHindi}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">जिला</label>
                <select
                  value={form.districtId}
                  onChange={(e) => setForm({ ...form, districtId: e.target.value })}
                  className="w-full px-3 py-2 border border-paper-border bg-white"
                >
                  <option value="">चुनें</option>
                  {districts.map((d) => (
                    <option key={d._id} value={d._id}>{d.nameHindi}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">रिपोर्टिंग क्षेत्र</label>
              <input
                value={form.reportingArea}
                onChange={(e) => setForm({ ...form, reportingArea: e.target.value })}
                placeholder="उदा. लखनऊ, शिक्षा, स्थानीय प्रशासन"
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">पत्रकारिता अनुभव</label>
              <textarea
                rows={2}
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value })}
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">संक्षिप्त परिचय (Bio)</label>
              <textarea
                rows={2}
                value={form.biography}
                onChange={(e) => setForm({ ...form, biography: e.target.value })}
                className="w-full px-3 py-2 border border-paper-border"
              />
            </div>

            {/* Typed Document & Photo Upload Slots */}
            <div className="p-4 bg-paper-subtle border border-paper-border space-y-3">
              <p className="font-bold text-sm">फोटो एवं पहचान दस्तावेज़ अपलोड (निजी एवं सुरक्षित)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {docSlots.map((slot) => {
                  const uploaded = uploadedDocs.filter((d) => d.documentType === slot.type);
                  return (
                    <div key={slot.type} className="bg-white border border-paper-border p-3 space-y-2">
                      <p className="text-xs font-semibold text-ink">{slot.label}</p>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-paper-subtle border border-paper-border cursor-pointer hover:border-brand text-xs font-semibold">
                        <Upload className="w-3.5 h-3.5 text-brand" />
                        <span>
                          {uploadingType === slot.type ? 'अपलोड हो रहा है...' : 'फ़ाइल चुनें'}
                        </span>
                        <input
                          type="file"
                          accept={slot.accept}
                          className="hidden"
                          onChange={(e) => handleDocUpload(e, slot.type)}
                        />
                      </label>
                      {uploaded.length > 0 && (
                        <ul className="text-[11px] text-emerald-800 space-y-0.5">
                          {uploaded.map((d) => (
                            <li key={d._id}>✓ {d.originalFilename}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="px-6 py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
            >
              {submitMutation.isPending ? 'जमा हो रहा है...' : 'सत्यापन हेतु आवेदन जमा करें'}
            </button>
          </form>
        )
      )}
    </div>
  );
};
