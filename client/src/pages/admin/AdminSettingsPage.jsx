import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Save } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

export const AdminSettingsPage = () => {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get('/admin/settings')).data.data,
  });

  useEffect(() => {
    if (data && !form) {
      setForm({
        publicationName: data.publicationName || 'शब्दबाण',
        publicationNameEn: data.publicationNameEn || 'ShabdBan',
        tagline: data.tagline || '',
        contactEmail: data.contactEmail || '',
        contactPhone: data.contactPhone || '',
        officeAddress: data.officeAddress || '',
        grievanceOfficerName: data.grievanceOfficerName || '',
        grievanceOfficerEmail: data.grievanceOfficerEmail || '',
        socialLinks: {
          facebook: data.socialLinks?.facebook || '',
          twitter: data.socialLinks?.twitter || '',
          youtube: data.socialLinks?.youtube || '',
          instagram: data.socialLinks?.instagram || '',
        },
        showDemoBanner: Boolean(data.showDemoBanner),
        announcementEnabled: Boolean(data.announcementEnabled),
        announcementBanner: data.announcementBanner || '',
        breakingTickerEnabled: data.breakingTickerEnabled !== false,
        maintenanceMode: Boolean(data.maintenanceMode),
        maintenanceMessage: data.maintenanceMessage || '',
        seoDefaultTitle: data.seoDefaultTitle || '',
        seoDefaultDescription: data.seoDefaultDescription || '',
        adsEnabled: Boolean(data.adsEnabled),
        commentsEnabled: Boolean(data.commentsEnabled),
      });
    }
  }, [data, form]);

  const saveMutation = useMutation({
    mutationFn: () => api.patch('/admin/settings', form),
    onSuccess: (res) => {
      setMsg(res.data.message);
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
      qc.invalidateQueries({ queryKey: ['public-settings'] });
    },
    onError: (err) => setMsg(getErrorMessage(err)),
  });

  if (isLoading || !form) return <p>{t('सेटिंग्स लोड हो रही हैं...', 'Loading settings...')}</p>;

  return (
    <div className="max-w-4xl space-y-6">
      <SeoMeta title={t('वेबसाइट सेटिंग्स', 'Website Settings')} noIndex />
      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <Settings className="w-6 h-6 text-brand" />
        <h1 className="text-2xl font-extrabold">{t('वेबसाइट प्रबंधन एवं सेटिंग्स', 'Website Management & Settings')}</h1>
      </div>

      {msg && (
        <div className="p-3 bg-paper-subtle border border-paper-border text-sm font-medium">{msg}</div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="bg-white border border-paper-border p-6 space-y-6 text-sm"
      >
        <section className="space-y-3">
          <h2 className="font-bold text-base border-b border-gold pb-1">
            {t('प्रकाशन पहचान एवं संपर्क', 'Publication Branding & Contact')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-xs mb-1">प्रकाशन नाम (हिंदी)</label>
              <input value={form.publicationName} onChange={(e) => setForm({ ...form, publicationName: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">Publication Name (EN)</label>
              <input value={form.publicationNameEn} onChange={(e) => setForm({ ...form, publicationNameEn: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-xs mb-1">{t('टैगलाइन', 'Tagline')}</label>
              <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">{t('संपर्क ईमेल', 'Contact Email')}</label>
              <input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">{t('संपर्क फ़ोन', 'Contact Phone')}</label>
              <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-xs mb-1">{t('कार्यालय पता', 'Office Address')}</label>
              <input value={form.officeAddress} onChange={(e) => setForm({ ...form, officeAddress: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">{t('शिकायत अधिकारी नाम', 'Grievance Officer')}</label>
              <input value={form.grievanceOfficerName} onChange={(e) => setForm({ ...form, grievanceOfficerName: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div>
              <label className="block font-semibold text-xs mb-1">{t('शिकायत ईमेल', 'Grievance Email')}</label>
              <input type="email" value={form.grievanceOfficerEmail} onChange={(e) => setForm({ ...form, grievanceOfficerEmail: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-bold text-base border-b border-gold pb-1">
            {t('सोशल मीडिया एवं SEO डिफ़ॉल्ट', 'Social Media & SEO Defaults')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input placeholder="Facebook URL" value={form.socialLinks.facebook} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, facebook: e.target.value } })} className="px-3 py-2 border border-paper-border" />
            <input placeholder="X / Twitter URL" value={form.socialLinks.twitter} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, twitter: e.target.value } })} className="px-3 py-2 border border-paper-border" />
            <input placeholder="YouTube URL" value={form.socialLinks.youtube} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, youtube: e.target.value } })} className="px-3 py-2 border border-paper-border" />
            <input placeholder="Instagram URL" value={form.socialLinks.instagram} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, instagram: e.target.value } })} className="px-3 py-2 border border-paper-border" />
            <div className="sm:col-span-2">
              <label className="block font-semibold text-xs mb-1">Default SEO Title</label>
              <input value={form.seoDefaultTitle} onChange={(e) => setForm({ ...form, seoDefaultTitle: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-xs mb-1">Default SEO Description</label>
              <textarea rows={2} value={form.seoDefaultDescription} onChange={(e) => setForm({ ...form, seoDefaultDescription: e.target.value })} className="w-full px-3 py-2 border border-paper-border" />
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-bold text-base border-b border-gold pb-1">
            {t('घोषणा, टिकर एवं रखरखाव नियंत्रण', 'Announcements, Ticker & Maintenance')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.showDemoBanner} onChange={(e) => setForm({ ...form, showDemoBanner: e.target.checked })} className="accent-brand" />
              <span>{t('डेमो सूचना बैनर दिखाएं', 'Show Demo Notice Banner')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.breakingTickerEnabled} onChange={(e) => setForm({ ...form, breakingTickerEnabled: e.target.checked })} className="accent-brand" />
              <span>{t('ब्रेकिंग न्यूज़ टिकर सक्रिय रखें', 'Enable Breaking News Ticker')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })} className="accent-brand" />
              <span>{t('सार्वजनिक घोषणा बैनर सक्रिय करें', 'Enable Public Announcement Banner')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-red-700 font-semibold">
              <input type="checkbox" checked={form.maintenanceMode} onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })} className="accent-brand" />
              <span>{t('रखरखाव मोड (Maintenance Mode)', 'Enable Maintenance Mode')}</span>
            </label>
          </div>
          {form.announcementEnabled && (
            <input
              value={form.announcementBanner}
              onChange={(e) => setForm({ ...form, announcementBanner: e.target.value })}
              placeholder={t('सार्वजनिक घोषणा संदेश लिखें...', 'Enter public announcement banner text...')}
              className="w-full px-3 py-2 border border-paper-border"
            />
          )}
          {form.maintenanceMode && (
            <input
              value={form.maintenanceMessage}
              onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })}
              placeholder={t('रखरखाव संदेश...', 'Maintenance message...')}
              className="w-full px-3 py-2 border border-red-300 bg-red-50"
            />
          )}
        </section>

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saveMutation.isPending ? t('सहेजा जा रहा है...', 'Saving...') : t('सेटिंग्स सहेजें', 'Save Settings')}
        </button>
      </form>
    </div>
  );
};
