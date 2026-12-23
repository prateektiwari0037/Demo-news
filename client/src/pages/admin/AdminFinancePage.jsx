import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { IndianRupee, Download, Printer, Plus, Check, X } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

const formatInr = (paise = 0) => `₹${(Number(paise || 0) / 100).toFixed(2)}`;
const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);

export const AdminFinancePage = () => {
  const { t, formatDate } = useLanguage();
  const qc = useQueryClient();
  const [tab, setTab] = useState('overview');
  const [msg, setMsg] = useState('');
  const [printInvoice, setPrintInvoice] = useState(null);

  // Forms
  const [advForm, setAdvForm] = useState({ businessName: '', contactPerson: '', email: '', phone: '', gstin: '' });
  const [cmpForm, setCmpForm] = useState({ name: '', advertiserId: '', placement: 'SIDEBAR', startDate: '', endDate: '', agreedRupees: '' });
  const [adForm, setAdForm] = useState({ title: '', advertiserId: '', campaignId: '', placement: 'SIDEBAR', destinationUrl: '', desktopImageUrl: '', startDate: '', endDate: '', status: 'ACTIVE' });
  const [payForm, setPayForm] = useState({ payerName: '', advertiserId: '', campaignId: '', invoiceId: '', rupees: '', method: 'UPI', referenceNumber: '', category: 'ADVERTISEMENT' });
  const [invForm, setInvForm] = useState({ advertiserId: '', campaignId: '', description: '', baseRupees: '', discountRupees: '0' });
  const [earnForm, setEarnForm] = useState({ reporterId: '', earningType: 'MANUAL', rupees: '', description: '', autoApprove: true });
  const [expForm, setExpForm] = useState({ category: 'HOSTING_SERVER', rupees: '', description: '', method: 'BANK_TRANSFER', referenceNumber: '' });

  const { data: overview } = useQuery({
    queryKey: ['finance-overview'],
    queryFn: async () => (await api.get('/admin/finance/overview')).data.data,
  });
  const { data: advertisers = [] } = useQuery({
    queryKey: ['finance-advertisers'],
    queryFn: async () => (await api.get('/admin/finance/advertisers')).data.data,
  });
  const { data: campaigns = [] } = useQuery({
    queryKey: ['finance-campaigns'],
    queryFn: async () => (await api.get('/admin/finance/campaigns')).data.data,
  });
  const { data: ads = [] } = useQuery({
    queryKey: ['finance-ads'],
    queryFn: async () => (await api.get('/admin/finance/ads')).data.data,
  });
  const { data: payments = [] } = useQuery({
    queryKey: ['finance-payments'],
    queryFn: async () => (await api.get('/admin/finance/payments')).data.data,
  });
  const { data: invoices = [] } = useQuery({
    queryKey: ['finance-invoices'],
    queryFn: async () => (await api.get('/admin/finance/invoices')).data.data,
  });
  const { data: earnings = [] } = useQuery({
    queryKey: ['finance-earnings'],
    queryFn: async () => (await api.get('/admin/finance/earnings')).data.data,
  });
  const { data: payouts = [] } = useQuery({
    queryKey: ['finance-payouts'],
    queryFn: async () => (await api.get('/admin/finance/payouts')).data.data,
  });
  const { data: expenses = [] } = useQuery({
    queryKey: ['finance-expenses'],
    queryFn: async () => (await api.get('/admin/finance/expenses')).data.data,
  });
  const { data: reporters = [] } = useQuery({
    queryKey: ['finance-reporters'],
    queryFn: async () => (await api.get('/admin/finance/reporters')).data.data,
  });

  const refreshAll = () => {
    ['finance-overview', 'finance-advertisers', 'finance-campaigns', 'finance-ads', 'finance-payments', 'finance-invoices', 'finance-earnings', 'finance-payouts', 'finance-expenses', 'public-ads'].forEach((k) =>
      qc.invalidateQueries({ queryKey: [k] })
    );
  };

  const handleAdImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('altText', adForm.title || file.name);
      const { data } = await api.post('/media/upload/image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAdForm((prev) => ({ ...prev, desktopImageUrl: data.data.publicUrl }));
      setMsg(t('विज्ञापन इमेज अपलोड हो गई।', 'Ad image uploaded.'));
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const runAction = useMutation({
    mutationFn: ({ method = 'post', url, body }) => api[method](url, body),
    onSuccess: (res) => {
      setMsg(res.data.message || 'Success');
      refreshAll();
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const tabs = [
    { id: 'overview', label: t('वित्तीय सारांश', 'Overview') },
    { id: 'advertisers', label: t('विज्ञापनदाता', 'Advertisers') },
    { id: 'campaigns', label: t('अभियान', 'Campaigns') },
    { id: 'ads', label: t('विज्ञापन', 'Ads') },
    { id: 'payments', label: t('मैनुअल भुगतान एवं इनवॉइस', 'Payments & Invoices') },
    { id: 'reporters', label: t('संवाददाता कमाई व निकासी', 'Earnings & Payouts') },
    { id: 'expenses', label: t('व्यय प्रबंधन', 'Expenses') },
  ];

  return (
    <div className="space-y-6">
      <SeoMeta title={t('मुद्रीकरण एवं वित्त प्रबंधन', 'Monetization & Finance')} noIndex />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <div className="flex items-center gap-2">
          <IndianRupee className="w-6 h-6 text-brand" />
          <h1 className="text-2xl font-extrabold">{t('मुद्रीकरण एवं वित्तीय प्रबंधन', 'Monetization & Financial Control')}</h1>
        </div>
        <button
          type="button"
          onClick={() => window.open('/api/v1/admin/finance/payments/export', '_blank')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-ink text-white text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5" /> CSV: {t('भुगतान रिकॉर्ड', 'Export Payments')}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-paper-border pb-2 text-xs">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`px-3 py-1.5 font-semibold border ${
              tab === tb.id ? 'bg-brand text-white border-brand' : 'bg-white border-paper-border hover:border-gold'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>}

      {/* Printable Invoice Modal */}
      {printInvoice && (
        <div className="bg-white border-2 border-ink p-6 space-y-3 text-sm">
          <div className="flex justify-between items-start border-b border-paper-border pb-3">
            <div>
              <h2 className="text-xl font-extrabold text-brand">ShabdBan (शब्दबाण) — INVOICE</h2>
              <p className="text-xs text-ink-muted">Invoice #: {printInvoice.invoiceNumber}</p>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1 bg-ink text-white text-xs font-semibold">
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
              <button onClick={() => setPrintInvoice(null)} className="px-3 py-1 border text-xs">Close</button>
            </div>
          </div>
          <p><strong>Billed To:</strong> {printInvoice.advertiserId?.businessName} ({printInvoice.advertiserId?.advertiserCode})</p>
          <p><strong>Description:</strong> {printInvoice.description}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-paper-border text-xs">
            <div>Base: <strong>{formatInr(printInvoice.baseAmountPaise)}</strong></div>
            <div>Tax: <strong>{formatInr(printInvoice.taxAmountPaise)}</strong></div>
            <div>Total Payable: <strong>{formatInr(printInvoice.totalPayablePaise)}</strong></div>
            <div>Outstanding: <strong className="text-brand">{formatInr(printInvoice.outstandingPaise)}</strong></div>
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: t('कुल सत्यापित राजस्व', 'Total Verified Revenue'), value: formatInr(overview.totalVerifiedRevenuePaise) },
            { label: t('मासिक राजस्व', 'Monthly Revenue'), value: formatInr(overview.monthlyRevenuePaise) },
            { label: t('बकाया प्राप्तियां', 'Outstanding Receivables'), value: formatInr(overview.outstandingReceivablesPaise) },
            { label: t('शुद्ध नकदी प्रवाह (Cash Flow)', 'Net Recorded Cash Flow'), value: formatInr(overview.netCashFlowPaise) },
            { label: t('विज्ञापन राजस्व', 'Ad Revenue'), value: formatInr(overview.adRevenuePaise) },
            { label: t('प्रायोजित सामग्री राजस्व', 'Sponsored Revenue'), value: formatInr(overview.sponsoredRevenuePaise) },
            { label: t('लंबित संवाददाता देनदारी', 'Reporter Liabilities'), value: formatInr(overview.pendingReporterLiabilitiesPaise) },
            { label: t('कुल परिचालन व्यय', 'Recorded Expenses'), value: formatInr(overview.totalExpensesPaise) },
            { label: t('सक्रिय विज्ञापन / अभियान', 'Active Ads / Campaigns'), value: `${overview.activeAds} / ${overview.activeCampaigns}` },
            { label: t('लंबित भुगतान सत्यापन', 'Pending Payment Verifications'), value: overview.pendingVerifications },
            { label: t('लंबित निकासी अनुरोध', 'Pending Payout Requests'), value: overview.pendingPayouts },
            { label: t('पूर्ण संवाददाता भुगतान', 'Completed Payouts'), value: formatInr(overview.completedPayoutsPaise) },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-paper-border p-4">
              <p className="text-xs text-ink-secondary font-semibold">{k.label}</p>
              <p className="text-xl font-extrabold text-ink mt-1">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: ADVERTISERS */}
      {tab === 'advertisers' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate({ url: '/admin/finance/advertisers', body: advForm });
              setAdvForm({ businessName: '', contactPerson: '', email: '', phone: '', gstin: '' });
            }}
            className="bg-white border border-paper-border p-4 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs"
          >
            <input required value={advForm.businessName} onChange={(e) => setAdvForm({ ...advForm, businessName: e.target.value })} placeholder={t('व्यापार नाम *', 'Business Name *')} className="px-2.5 py-2 border" />
            <input value={advForm.contactPerson} onChange={(e) => setAdvForm({ ...advForm, contactPerson: e.target.value })} placeholder={t('संपर्क व्यक्ति', 'Contact Person')} className="px-2.5 py-2 border" />
            <input value={advForm.email} onChange={(e) => setAdvForm({ ...advForm, email: e.target.value })} placeholder="Email" className="px-2.5 py-2 border" />
            <input value={advForm.phone} onChange={(e) => setAdvForm({ ...advForm, phone: e.target.value })} placeholder={t('फ़ोन', 'Phone')} className="px-2.5 py-2 border" />
            <input value={advForm.gstin} onChange={(e) => setAdvForm({ ...advForm, gstin: e.target.value })} placeholder="GSTIN" className="px-2.5 py-2 border uppercase" />
            <button type="submit" className="bg-brand text-white font-semibold px-3 py-2 flex items-center justify-center gap-1">
              <Plus className="w-3.5 h-3.5" /> {t('जोड़ें', 'Register')}
            </button>
          </form>
          <div className="bg-white border border-paper-border divide-y text-xs">
            {advertisers.map((a) => (
              <div key={a._id} className="p-3 flex justify-between items-center">
                <div>
                  <p className="font-bold">{a.businessName} <span className="font-mono text-brand">({a.advertiserCode})</span></p>
                  <p className="text-ink-muted">{a.contactPerson} • {a.email} • {a.phone} {a.gstin ? `• GSTIN: ${a.gstin}` : ''}</p>
                </div>
                <span className="px-2 py-0.5 border bg-paper-subtle font-semibold">{a.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CAMPAIGNS */}
      {tab === 'campaigns' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate({
                url: '/admin/finance/campaigns',
                body: { ...cmpForm, agreedAmountPaise: toPaise(cmpForm.agreedRupees) },
              });
              setCmpForm({ name: '', advertiserId: '', placement: 'SIDEBAR', startDate: '', endDate: '', agreedRupees: '' });
            }}
            className="bg-white border border-paper-border p-4 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs"
          >
            <input required value={cmpForm.name} onChange={(e) => setCmpForm({ ...cmpForm, name: e.target.value })} placeholder={t('अभियान नाम *', 'Campaign Name *')} className="px-2.5 py-2 border" />
            <select required value={cmpForm.advertiserId} onChange={(e) => setCmpForm({ ...cmpForm, advertiserId: e.target.value })} className="px-2.5 py-2 border bg-white">
              <option value="">{t('विज्ञापनदाता *', 'Advertiser *')}</option>
              {advertisers.map((a) => <option key={a._id} value={a._id}>{a.businessName}</option>)}
            </select>
            <input required type="number" value={cmpForm.agreedRupees} onChange={(e) => setCmpForm({ ...cmpForm, agreedRupees: e.target.value })} placeholder={t('राशि (₹) *', 'Amount (₹) *')} className="px-2.5 py-2 border" />
            <input required type="date" value={cmpForm.startDate} onChange={(e) => setCmpForm({ ...cmpForm, startDate: e.target.value })} className="px-2.5 py-2 border" />
            <input required type="date" value={cmpForm.endDate} onChange={(e) => setCmpForm({ ...cmpForm, endDate: e.target.value })} className="px-2.5 py-2 border" />
            <button type="submit" className="bg-brand text-white font-semibold px-3 py-2">{t('अभियान बनाएं', 'Create')}</button>
          </form>
          <div className="bg-white border border-paper-border divide-y text-xs">
            {campaigns.map((c) => (
              <div key={c._id} className="p-3 flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-bold">{c.name} <span className="font-mono text-brand">({c.campaignCode})</span></p>
                  <p className="text-ink-muted">
                    {c.advertiserId?.businessName} • Payable: {formatInr(c.payableAmountPaise)} • Paid: {formatInr(c.receivedPaise)} • Outstanding: <strong className="text-brand">{formatInr(c.outstandingPaise)}</strong>
                  </p>
                </div>
                <span className="px-2 py-0.5 border bg-paper-subtle font-semibold h-fit">{c.paymentStatus} / {c.campaignStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ADVERTISEMENTS */}
      {tab === 'ads' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate({ url: '/admin/finance/ads', body: adForm });
              setAdForm({ title: '', advertiserId: '', campaignId: '', placement: 'SIDEBAR', destinationUrl: '', desktopImageUrl: '', startDate: '', endDate: '', status: 'ACTIVE' });
            }}
            className="bg-white border border-paper-border p-4 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
          >
            <input required value={adForm.title} onChange={(e) => setAdForm({ ...adForm, title: e.target.value })} placeholder={t('विज्ञापन शीर्षक *', 'Ad Title *')} className="px-2.5 py-2 border" />
            <select required value={adForm.advertiserId} onChange={(e) => setAdForm({ ...adForm, advertiserId: e.target.value })} className="px-2.5 py-2 border bg-white">
              <option value="">{t('विज्ञापनदाता *', 'Advertiser *')}</option>
              {advertisers.map((a) => <option key={a._id} value={a._id}>{a.businessName}</option>)}
            </select>
            <select value={adForm.placement} onChange={(e) => setAdForm({ ...adForm, placement: e.target.value })} className="px-2.5 py-2 border bg-white">
              <option value="SIDEBAR">SIDEBAR</option>
              <option value="IN_ARTICLE">IN_ARTICLE</option>
              <option value="HOMEPAGE_TOP">HOMEPAGE_TOP</option>
              <option value="HEADER">HEADER</option>
              <option value="FOOTER">FOOTER</option>
            </select>
            <input required value={adForm.destinationUrl} onChange={(e) => setAdForm({ ...adForm, destinationUrl: e.target.value })} placeholder="https://destination-url.com *" className="px-2.5 py-2 border" />
            <div className="flex gap-1">
              <input value={adForm.desktopImageUrl} onChange={(e) => setAdForm({ ...adForm, desktopImageUrl: e.target.value })} placeholder={t('इमेज URL या अपलोड करें', 'Image URL or upload')} className="flex-1 min-w-0 px-2.5 py-2 border" />
              <label className="px-2.5 py-2 bg-paper-subtle border border-paper-border cursor-pointer font-semibold whitespace-nowrap hover:border-brand">
                Upload
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAdImageUpload} />
              </label>
            </div>
            <input required type="date" value={adForm.startDate} onChange={(e) => setAdForm({ ...adForm, startDate: e.target.value })} className="px-2.5 py-2 border" />
            <input required type="date" value={adForm.endDate} onChange={(e) => setAdForm({ ...adForm, endDate: e.target.value })} className="px-2.5 py-2 border" />
            <button type="submit" className="bg-brand text-white font-semibold px-3 py-2">{t('विज्ञापन जोड़ें', 'Add Ad')}</button>
          </form>
          <div className="bg-white border border-paper-border divide-y text-xs">
            {ads.map((ad) => (
              <div key={ad._id} className="p-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-bold">{ad.title} ({ad.placement})</p>
                  <p className="text-ink-muted">
                    {ad.advertiserId?.businessName} • Impressions: {ad.impressionCount} • Clicks: {ad.clickCount} • CTR:{' '}
                    {ad.impressionCount > 0 ? ((ad.clickCount / ad.impressionCount) * 100).toFixed(2) : '0.00'}%
                  </p>
                </div>
                <div className="flex gap-1.5 items-center">
                  <span className="px-2 py-0.5 border bg-paper-subtle font-semibold">{ad.status}</span>
                  {ad.status !== 'ACTIVE' && (
                    <button onClick={() => runAction.mutate({ method: 'patch', url: `/admin/finance/ads/${ad._id}/status`, body: { status: 'ACTIVE' } })} className="px-2 py-1 bg-emerald-700 text-white font-semibold">Activate</button>
                  )}
                  {ad.status === 'ACTIVE' && (
                    <button onClick={() => runAction.mutate({ method: 'patch', url: `/admin/finance/ads/${ad._id}/status`, body: { status: 'PAUSED' } })} className="px-2 py-1 border font-semibold">Pause</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: MANUAL PAYMENTS & INVOICES */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction.mutate({
                  url: '/admin/finance/payments',
                  body: { ...payForm, amountReceivedPaise: toPaise(payForm.rupees) },
                });
                setPayForm({ payerName: '', advertiserId: '', campaignId: '', invoiceId: '', rupees: '', method: 'UPI', referenceNumber: '', category: 'ADVERTISEMENT' });
              }}
              className="bg-white border border-paper-border p-4 space-y-2.5 text-xs"
            >
              <h3 className="font-bold text-sm border-b border-gold pb-1">{t('मैनुअल भुगतान दर्ज करें (ऑफलाइन)', 'Record Manual Payment')}</h3>
              <div className="grid grid-cols-2 gap-2">
                <input required value={payForm.payerName} onChange={(e) => setPayForm({ ...payForm, payerName: e.target.value })} placeholder={t('भुगतानकर्ता नाम *', 'Payer Name *')} className="px-2.5 py-2 border" />
                <input required type="number" step="0.01" value={payForm.rupees} onChange={(e) => setPayForm({ ...payForm, rupees: e.target.value })} placeholder={t('राशि (₹) *', 'Amount (₹) *')} className="px-2.5 py-2 border" />
                <select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })} className="px-2.5 py-2 border bg-white">
                  {['UPI', 'BANK_TRANSFER', 'NEFT', 'RTGS', 'IMPS', 'CASH', 'CHEQUE', 'OTHER'].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <input value={payForm.referenceNumber} onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })} placeholder="UTR / Ref No." className="px-2.5 py-2 border" />
                <select value={payForm.campaignId} onChange={(e) => setPayForm({ ...payForm, campaignId: e.target.value })} className="px-2.5 py-2 border bg-white">
                  <option value="">{t('अभियान लिंक (वैकल्पिक)', 'Link Campaign')}</option>
                  {campaigns.map((c) => <option key={c._id} value={c._id}>{c.campaignCode} - {c.name}</option>)}
                </select>
                <select value={payForm.invoiceId} onChange={(e) => setPayForm({ ...payForm, invoiceId: e.target.value })} className="px-2.5 py-2 border bg-white">
                  <option value="">{t('इनवॉइस लिंक (वैकल्पिक)', 'Link Invoice')}</option>
                  {invoices.map((i) => <option key={i._id} value={i._id}>{i.invoiceNumber}</option>)}
                </select>
              </div>
              <button type="submit" className="px-4 py-2 bg-brand text-white font-semibold">{t('भुगतान प्रविष्टि जोड़ें', 'Record Payment')}</button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction.mutate({
                  url: '/admin/finance/invoices',
                  body: {
                    advertiserId: invForm.advertiserId,
                    campaignId: invForm.campaignId || null,
                    description: invForm.description,
                    baseAmountPaise: toPaise(invForm.baseRupees),
                    discountPaise: toPaise(invForm.discountRupees),
                  },
                });
                setInvForm({ advertiserId: '', campaignId: '', description: '', baseRupees: '', discountRupees: '0' });
              }}
              className="bg-white border border-paper-border p-4 space-y-2.5 text-xs"
            >
              <h3 className="font-bold text-sm border-b border-gold pb-1">{t('नया इनवॉइस जनरेट करें', 'Generate Invoice')}</h3>
              <div className="grid grid-cols-2 gap-2">
                <select required value={invForm.advertiserId} onChange={(e) => setInvForm({ ...invForm, advertiserId: e.target.value })} className="px-2.5 py-2 border bg-white">
                  <option value="">{t('विज्ञापनदाता *', 'Advertiser *')}</option>
                  {advertisers.map((a) => <option key={a._id} value={a._id}>{a.businessName}</option>)}
                </select>
                <input required type="number" step="0.01" value={invForm.baseRupees} onChange={(e) => setInvForm({ ...invForm, baseRupees: e.target.value })} placeholder={t('मूल राशि (₹) *', 'Base Amount (₹) *')} className="px-2.5 py-2 border" />
                <input required value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} placeholder={t('सेवा विवरण *', 'Description *')} className="col-span-2 px-2.5 py-2 border" />
              </div>
              <button type="submit" className="px-4 py-2 bg-ink text-white font-semibold">{t('इनवॉइस बनाएं', 'Create Invoice')}</button>
            </form>
          </div>

          <div className="bg-white border border-paper-border divide-y text-xs">
            <p className="p-3 font-bold bg-paper-subtle">Payments ({payments.length})</p>
            {payments.map((p) => (
              <div key={p._id} className="p-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-bold font-mono">{p.paymentCode} — {formatInr(p.amountReceivedPaise)} ({p.method})</p>
                  <p className="text-ink-muted">{p.payerName} • Ref: {p.referenceNumber || '—'} • {formatDate(p.paymentDate)}</p>
                </div>
                <div className="flex gap-1.5 items-center">
                  <span className="px-2 py-0.5 border bg-paper-subtle font-semibold">{p.verificationStatus}</span>
                  {p.verificationStatus === 'PENDING_VERIFICATION' && (
                    <>
                      <button onClick={() => runAction.mutate({ url: `/admin/finance/payments/${p._id}/verify`, body: { action: 'VERIFY' } })} className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-700 text-white font-semibold"><Check className="w-3 h-3" /> Verify</button>
                      <button onClick={() => runAction.mutate({ url: `/admin/finance/payments/${p._id}/verify`, body: { action: 'REJECT' } })} className="inline-flex items-center gap-1 px-2 py-1 bg-red-700 text-white font-semibold"><X className="w-3 h-3" /> Reject</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-paper-border divide-y text-xs">
            <p className="p-3 font-bold bg-paper-subtle">Invoices ({invoices.length})</p>
            {invoices.map((inv) => (
              <div key={inv._id} className="p-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-bold font-mono">{inv.invoiceNumber} — {formatInr(inv.totalPayablePaise)} (Paid: {formatInr(inv.verifiedPaidPaise)})</p>
                  <p className="text-ink-muted">{inv.advertiserId?.businessName} • {inv.description}</p>
                </div>
                <div className="flex gap-2 items-center">
                  <span className="px-2 py-0.5 border bg-paper-subtle font-semibold">{inv.paymentStatus}</span>
                  <button onClick={() => setPrintInvoice(inv)} className="inline-flex items-center gap-1 px-2 py-1 border border-paper-border hover:border-brand font-semibold">
                    <Printer className="w-3 h-3" /> View/Print
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: REPORTER EARNINGS & PAYOUTS */}
      {tab === 'reporters' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate({
                url: '/admin/finance/earnings',
                body: { ...earnForm, amountPaise: toPaise(earnForm.rupees) },
              });
              setEarnForm({ reporterId: '', earningType: 'MANUAL', rupees: '', description: '', autoApprove: true });
            }}
            className="bg-white border border-paper-border p-4 grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs"
          >
            <select required value={earnForm.reporterId} onChange={(e) => setEarnForm({ ...earnForm, reporterId: e.target.value })} className="px-2.5 py-2 border bg-white">
              <option value="">{t('संवाददाता चुनें *', 'Select Reporter *')}</option>
              {reporters.map((r) => <option key={r._id} value={r.userId?._id}>{r.displayName}</option>)}
            </select>
            <select value={earnForm.earningType} onChange={(e) => setEarnForm({ ...earnForm, earningType: e.target.value })} className="px-2.5 py-2 border bg-white">
              {['MANUAL', 'PER_ARTICLE', 'MONTHLY_FIXED', 'SPECIAL_ASSIGNMENT', 'BREAKING_BONUS', 'PERFORMANCE_BONUS'].map((et) => <option key={et} value={et}>{et}</option>)}
            </select>
            <input required type="number" step="0.01" value={earnForm.rupees} onChange={(e) => setEarnForm({ ...earnForm, rupees: e.target.value })} placeholder={t('राशि (₹) *', 'Amount (₹) *')} className="px-2.5 py-2 border" />
            <input value={earnForm.description} onChange={(e) => setEarnForm({ ...earnForm, description: e.target.value })} placeholder={t('विवरण', 'Description')} className="px-2.5 py-2 border" />
            <button type="submit" className="bg-brand text-white font-semibold px-3 py-2">{t('कमाई जोड़ें', 'Grant Earning')}</button>
          </form>

          <div className="bg-white border border-paper-border divide-y text-xs">
            <p className="p-3 font-bold bg-paper-subtle">Payout Requests ({payouts.length})</p>
            {payouts.map((po) => (
              <div key={po._id} className="p-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-bold font-mono">{po.payoutCode} — {formatInr(po.requestedPaise)} ({po.reporterId?.fullName})</p>
                  <p className="text-ink-muted">{po.method} {po.referenceNumber ? `• Ref: ${po.referenceNumber}` : ''}</p>
                </div>
                <div className="flex gap-1.5 items-center">
                  <span className="px-2 py-0.5 border bg-paper-subtle font-semibold">{po.status}</span>
                  {!['PAID', 'REJECTED', 'CANCELLED'].includes(po.status) && (
                    <>
                      <button
                        onClick={() => {
                          const ref = window.prompt('Enter bank/UPI transaction reference (UTR):');
                          if (!ref) return;
                          runAction.mutate({ url: `/admin/finance/payouts/${po._id}/process`, body: { status: 'PAID', referenceNumber: ref } });
                        }}
                        className="px-2.5 py-1 bg-emerald-700 text-white font-semibold"
                      >
                        Mark Paid
                      </button>
                      <button
                        onClick={() => runAction.mutate({ url: `/admin/finance/payouts/${po._id}/process`, body: { status: 'REJECTED', remarks: 'Rejected by Admin' } })}
                        className="px-2.5 py-1 bg-red-700 text-white font-semibold"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-paper-border divide-y text-xs">
            <p className="p-3 font-bold bg-paper-subtle">Reporter Earnings ({earnings.length})</p>
            {earnings.map((er) => (
              <div key={er._id} className="p-3 flex justify-between items-center">
                <div>
                  <p className="font-bold">{er.reporterId?.fullName} — {formatInr(er.amountPaise)} ({er.earningType})</p>
                  <p className="text-ink-muted">{er.description}</p>
                </div>
                <span className="px-2 py-0.5 border bg-paper-subtle font-semibold">{er.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: BUSINESS EXPENSES */}
      {tab === 'expenses' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate({
                url: '/admin/finance/expenses',
                body: { ...expForm, amountPaise: toPaise(expForm.rupees) },
              });
              setExpForm({ category: 'HOSTING_SERVER', rupees: '', description: '', method: 'BANK_TRANSFER', referenceNumber: '' });
            }}
            className="bg-white border border-paper-border p-4 grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs"
          >
            <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="px-2.5 py-2 border bg-white">
              {['HOSTING_SERVER', 'EMPLOYEE_REMUNERATION', 'MARKETING', 'TRAVEL', 'EQUIPMENT', 'OFFICE', 'MISCELLANEOUS'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input required type="number" step="0.01" value={expForm.rupees} onChange={(e) => setExpForm({ ...expForm, rupees: e.target.value })} placeholder={t('राशि (₹) *', 'Amount (₹) *')} className="px-2.5 py-2 border" />
            <input required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} placeholder={t('विवरण *', 'Description *')} className="px-2.5 py-2 border" />
            <input value={expForm.referenceNumber} onChange={(e) => setExpForm({ ...expForm, referenceNumber: e.target.value })} placeholder="Ref No." className="px-2.5 py-2 border" />
            <button type="submit" className="bg-brand text-white font-semibold px-3 py-2">{t('व्यय जोड़ें', 'Record Expense')}</button>
          </form>
          <div className="bg-white border border-paper-border divide-y text-xs">
            {expenses.map((ex) => (
              <div key={ex._id} className="p-3 flex justify-between">
                <div>
                  <p className="font-bold font-mono">{ex.expenseCode} — {formatInr(ex.amountPaise)} ({ex.category})</p>
                  <p className="text-ink-muted">{ex.description} • {formatDate(ex.expenseDate)}</p>
                </div>
                <span className="px-2 py-0.5 border bg-paper-subtle font-semibold h-fit">{ex.approvalStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
