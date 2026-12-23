import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { IndianRupee, Wallet, Send, Building2 } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

const formatInr = (paise = 0) => `₹${(Number(paise || 0) / 100).toFixed(2)}`;

export const ReporterFinancePage = () => {
  const { t, formatDate } = useLanguage();
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');
  const [withdrawRupees, setWithdrawRupees] = useState('');
  const [withdrawRemarks, setWithdrawRemarks] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [accForm, setAccForm] = useState({
    accountHolderName: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
    preferredMethod: 'UPI',
  });

  const { data: overview, isLoading } = useQuery({
    queryKey: ['reporter-finance-overview'],
    queryFn: async () => (await api.get('/reporter/finance/overview')).data.data,
  });

  const { data: earnings = [] } = useQuery({
    queryKey: ['reporter-finance-earnings', statusFilter],
    queryFn: async () =>
      (await api.get(`/reporter/finance/earnings${statusFilter ? `?status=${statusFilter}` : ''}`)).data.data,
  });

  const { data: account } = useQuery({
    queryKey: ['reporter-finance-account'],
    queryFn: async () => (await api.get('/reporter/finance/payout-account')).data.data,
  });

  const { data: payouts = [] } = useQuery({
    queryKey: ['reporter-finance-payouts'],
    queryFn: async () => (await api.get('/reporter/finance/payouts')).data.data,
  });

  useEffect(() => {
    if (account) {
      setAccForm((prev) => ({
        ...prev,
        accountHolderName: account.accountHolderName || '',
        bankName: account.bankName || '',
        ifscCode: account.ifscCode || '',
        upiId: account.upiId || '',
        preferredMethod: account.preferredMethod || 'UPI',
      }));
    }
  }, [account]);

  const saveAccount = useMutation({
    mutationFn: () => api.put('/reporter/finance/payout-account', accForm),
    onSuccess: (r) => {
      setMsg(r.data.message);
      qc.invalidateQueries({ queryKey: ['reporter-finance-account'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  const requestPayout = useMutation({
    mutationFn: () =>
      api.post('/reporter/finance/payouts', {
        requestedPaise: Math.round(Number(withdrawRupees) * 100),
        remarks: withdrawRemarks,
      }),
    onSuccess: (r) => {
      setMsg(r.data.message);
      setWithdrawRupees('');
      setWithdrawRemarks('');
      qc.invalidateQueries({ queryKey: ['reporter-finance-overview'] });
      qc.invalidateQueries({ queryKey: ['reporter-finance-payouts'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  if (isLoading) return <p>{t('वित्तीय विवरण लोड हो रहा है...', 'Loading financial dashboard...')}</p>;

  const kpis = [
    { label: t('उपलब्ध बैलेंस', 'Available Balance'), value: formatInr(overview?.availableBalancePaise) },
    { label: t('कुल आजीवन कमाई', 'Lifetime Earnings'), value: formatInr(overview?.lifetimeEarningsPaise) },
    { label: t('इस माह की कमाई', 'This Month'), value: formatInr(overview?.currentMonthEarningsPaise) },
    { label: t('लंबित कमाई', 'Pending Earnings'), value: formatInr(overview?.pendingEarningsPaise) },
    { label: t('प्रक्रियाधीन निकासी', 'Processing Payouts'), value: formatInr(overview?.processingPaise) },
    { label: t('कुल भुगतान प्राप्त', 'Total Paid'), value: formatInr(overview?.paidPaise) },
  ];

  return (
    <div className="space-y-6">
      <SeoMeta title={t('कमाई एवं भुगतान', 'Earnings & Payouts')} noIndex />

      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <IndianRupee className="w-6 h-6 text-brand" />
        <h1 className="text-2xl font-extrabold">{t('संवाददाता कमाई एवं भुगतान डैशबोर्ड', 'Reporter Earnings & Payouts')}</h1>
      </div>

      {msg && <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white border border-paper-border p-4">
            <p className="text-xs text-ink-secondary font-semibold">{k.label}</p>
            <p className="text-xl font-extrabold text-ink mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Withdrawal Request Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestPayout.mutate();
          }}
          className="bg-white border border-paper-border p-5 space-y-3 text-sm"
        >
          <h2 className="font-bold text-base border-b border-gold pb-1 flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-brand" />
            {t('निकासी अनुरोध (मैनुअल भुगतान)', 'Request Withdrawal (Manual Payout)')}
          </h2>
          <p className="text-xs text-ink-muted">
            {t('न्यूनतम निकासी:', 'Minimum withdrawal:')} {formatInr(overview?.minWithdrawalPaise)} |{' '}
            {t('उपलब्ध:', 'Available:')} {formatInr(overview?.availableBalancePaise)}
          </p>
          <div>
            <label className="block font-semibold text-xs mb-1">{t('राशि (₹ में) *', 'Amount (INR ₹) *')}</label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={withdrawRupees}
              onChange={(e) => setWithdrawRupees(e.target.value)}
              placeholder="500.00"
              className="w-full px-3 py-2 border border-paper-border"
            />
          </div>
          <input
            value={withdrawRemarks}
            onChange={(e) => setWithdrawRemarks(e.target.value)}
            placeholder={t('टिप्पणी (वैकल्पिक)', 'Remarks (optional)')}
            className="w-full px-3 py-2 border border-paper-border"
          />
          <button
            type="submit"
            disabled={requestPayout.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {t('निकासी अनुरोध भेजें', 'Submit Withdrawal Request')}
          </button>
        </form>

        {/* Payout Account Settings */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveAccount.mutate();
          }}
          className="bg-white border border-paper-border p-5 space-y-3 text-sm"
        >
          <h2 className="font-bold text-base border-b border-gold pb-1 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-feather-teal" />
            {t('भुगतान खाता विवरण (UPI / बैंक)', 'Payout Account Details')}
          </h2>
          {account?.accountNumberMasked && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1">
              {t('सहेजा गया खाता:', 'Saved account:')} {account.accountNumberMasked} ({account.ifscCode})
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input required value={accForm.accountHolderName} onChange={(e) => setAccForm({ ...accForm, accountHolderName: e.target.value })} placeholder={t('खाताधारक का नाम *', 'Account Holder Name *')} className="px-3 py-2 border border-paper-border" />
            <select value={accForm.preferredMethod} onChange={(e) => setAccForm({ ...accForm, preferredMethod: e.target.value })} className="px-3 py-2 border border-paper-border bg-white">
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
            </select>
            <input value={accForm.upiId} onChange={(e) => setAccForm({ ...accForm, upiId: e.target.value })} placeholder="UPI ID (e.g. name@upi)" className="px-3 py-2 border border-paper-border" />
            <input value={accForm.bankName} onChange={(e) => setAccForm({ ...accForm, bankName: e.target.value })} placeholder={t('बैंक का नाम', 'Bank Name')} className="px-3 py-2 border border-paper-border" />
            <input value={accForm.accountNumber} onChange={(e) => setAccForm({ ...accForm, accountNumber: e.target.value })} placeholder={t('खाता संख्या (बैंक ट्रांसफर हेतु)', 'Account Number')} className="px-3 py-2 border border-paper-border" />
            <input value={accForm.ifscCode} onChange={(e) => setAccForm({ ...accForm, ifscCode: e.target.value.toUpperCase() })} placeholder="IFSC Code" className="px-3 py-2 border border-paper-border uppercase" />
          </div>
          <button type="submit" className="px-4 py-2 bg-ink text-white text-xs font-semibold hover:bg-neutral-800">
            {t('खाता विवरण सहेजें', 'Save Payout Account')}
          </button>
        </form>
      </div>

      {/* Earnings List */}
      <div className="bg-white border border-paper-border p-5 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2 border-b border-gold pb-1.5">
          <h2 className="font-bold text-base">{t('मेरी कमाई का विवरण', 'Earnings Ledger')}</h2>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-2.5 py-1 border bg-white text-xs">
            <option value="">{t('सभी', 'All')}</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PAID">PAID</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
        {earnings.length === 0 ? (
          <p className="text-xs text-ink-muted py-4">{t('अभी कोई कमाई प्रविष्टि नहीं है।', 'No earnings recorded yet.')}</p>
        ) : (
          <div className="divide-y divide-paper-border text-xs">
            {earnings.map((e) => (
              <div key={e._id} className="py-2.5 flex justify-between gap-3">
                <div>
                  <p className="font-bold">{e.earningType} — {formatInr(e.amountPaise)}</p>
                  <p className="text-ink-muted">{e.description || e.articleId?.slug || '—'} • {formatDate(e.createdAt, true)}</p>
                </div>
                <span className="px-2 py-0.5 border bg-paper-subtle font-semibold h-fit">{e.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payout History */}
      <div className="bg-white border border-paper-border p-5 space-y-3">
        <h2 className="font-bold text-base border-b border-gold pb-1.5">{t('निकासी एवं भुगतान इतिहास', 'Payout Request History')}</h2>
        {payouts.length === 0 ? (
          <p className="text-xs text-ink-muted py-4">{t('अभी कोई निकासी अनुरोध नहीं है।', 'No payout requests yet.')}</p>
        ) : (
          <div className="divide-y divide-paper-border text-xs">
            {payouts.map((p) => (
              <div key={p._id} className="py-2.5 flex flex-wrap justify-between gap-3">
                <div>
                  <p className="font-bold font-mono">{p.payoutCode} — {formatInr(p.requestedPaise)}</p>
                  <p className="text-ink-muted">
                    {p.method} {p.referenceNumber ? `• Ref: ${p.referenceNumber}` : ''} • {formatDate(p.createdAt, true)}
                  </p>
                </div>
                <span className="px-2 py-0.5 border bg-paper-subtle font-semibold h-fit">{p.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
