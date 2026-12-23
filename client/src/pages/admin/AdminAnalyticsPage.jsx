import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, BookOpen, Users, Bookmark, ThumbsUp } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { SeoMeta } from '../../components/common/SeoMeta';

export const AdminAnalyticsPage = () => {
  const { t } = useLanguage();
  const [range, setRange] = useState('30d');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-analytics', range],
    queryFn: async () => (await api.get(`/admin/analytics?range=${range}`)).data.data,
  });

  const downloadCsv = (type) => {
    window.open(`/api/v1/admin/analytics/export?type=${type}`, '_blank');
  };

  if (isLoading) return <p>{t('विश्लेषण लोड हो रहा है...', 'Loading analytics...')}</p>;

  const summary = data?.summary || {};
  const readsByDay = data?.readsByDay || [];
  const maxReads = Math.max(1, ...readsByDay.map((d) => d.reads));
  const categoryPerformance = data?.categoryPerformance || [];
  const maxCat = Math.max(1, ...categoryPerformance.map((c) => c.count));
  const locationReadership = data?.locationReadership || [];
  const topArticles = data?.topArticles || [];
  const reactionBreakdown = data?.reactionBreakdown || [];
  const complaintStats = data?.complaintStats || [];

  return (
    <div className="space-y-6">
      <SeoMeta title={t('एनालिटिक्स एवं रिपोर्ट्स', 'Analytics & Reports')} noIndex />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-brand" />
          <h1 className="text-2xl font-extrabold">{t('एनालिटिक्स एवं रिपोर्ट्स', 'Analytics & Reports')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="px-3 py-1.5 bg-white border border-paper-border font-semibold"
          >
            <option value="7d">{t('पिछले 7 दिन', 'Last 7 days')}</option>
            <option value="30d">{t('पिछले 30 दिन', 'Last 30 days')}</option>
            <option value="90d">{t('पिछले 90 दिन', 'Last 90 days')}</option>
            <option value="all">{t('अब तक सभी', 'All time')}</option>
          </select>
          <button
            type="button"
            onClick={() => downloadCsv('articles')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-white font-semibold hover:bg-neutral-800"
          >
            <Download className="w-3.5 h-3.5" /> CSV: {t('समाचार', 'Articles')}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('users')}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-paper-border bg-white font-semibold hover:border-brand"
          >
            <Download className="w-3.5 h-3.5" /> CSV: {t('उपयोगकर्ता', 'Users')}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('complaints')}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-paper-border bg-white font-semibold hover:border-brand"
          >
            <Download className="w-3.5 h-3.5" /> CSV: {t('शिकायतें', 'Complaints')}
          </button>
        </div>
      </div>

      {/* Real KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-paper-border p-4">
          <p className="text-xs text-ink-secondary font-semibold flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-brand" /> {t('कुल पठन (Reads)', 'Total Reads')}
          </p>
          <p className="text-2xl font-extrabold mt-1">{summary.totalReads || 0}</p>
        </div>
        <div className="bg-white border border-paper-border p-4">
          <p className="text-xs text-ink-secondary font-semibold flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-feather-teal" /> {t('विशिष्ट पाठक', 'Unique Readers')}
          </p>
          <p className="text-2xl font-extrabold mt-1">{summary.uniqueReaders || 0}</p>
        </div>
        <div className="bg-white border border-paper-border p-4">
          <p className="text-xs text-ink-secondary font-semibold flex items-center gap-1">
            <ThumbsUp className="w-3.5 h-3.5 text-gold" /> {t('कुल प्रतिक्रियाएं', 'Total Reactions')}
          </p>
          <p className="text-2xl font-extrabold mt-1">{summary.totalReactions || 0}</p>
        </div>
        <div className="bg-white border border-paper-border p-4">
          <p className="text-xs text-ink-secondary font-semibold flex items-center gap-1">
            <Bookmark className="w-3.5 h-3.5 text-brand" /> {t('सहेजे गए (Bookmarks)', 'Bookmarks')}
          </p>
          <p className="text-2xl font-extrabold mt-1">{summary.totalBookmarks || 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Traffic Trend Chart */}
        <div className="bg-white border border-paper-border p-5 space-y-3">
          <h2 className="font-bold text-base border-b border-gold pb-1.5">
            {t('दैनिक पाठक पठन प्रवृत्ति', 'Daily Reading Activity')}
          </h2>
          {readsByDay.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              {t('इस अवधि में कोई पठन डेटा दर्ज नहीं है।', 'No reading activity recorded in this period.')}
            </p>
          ) : (
            <div className="space-y-2">
              {readsByDay.slice(-14).map((d) => (
                <div key={d.date} className="flex items-center gap-2 text-xs">
                  <span className="w-24 font-mono text-ink-muted shrink-0">{d.date}</span>
                  <div className="flex-1 bg-paper-subtle h-4 overflow-hidden">
                    <div
                      className="h-full bg-brand"
                      style={{ width: `${Math.max(4, Math.round((d.reads / maxReads) * 100))}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-semibold">{d.reads} ({d.uniqueReaders})</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Category Performance Chart */}
        <div className="bg-white border border-paper-border p-5 space-y-3">
          <h2 className="font-bold text-base border-b border-gold pb-1.5">
            {t('श्रेणी अनुसार प्रकाशित समाचार', 'Published News by Category')}
          </h2>
          {categoryPerformance.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">{t('कोई डेटा नहीं।', 'No data.')}</p>
          ) : (
            <div className="space-y-2">
              {categoryPerformance.slice(0, 10).map((c) => (
                <div key={c.category} className="flex items-center gap-2 text-xs">
                  <span className="w-32 truncate font-semibold">{c.category}</span>
                  <div className="flex-1 bg-paper-subtle h-4 overflow-hidden">
                    <div
                      className="h-full bg-gold"
                      style={{ width: `${Math.max(5, Math.round((c.count / maxCat) * 100))}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-bold">{c.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Read Articles */}
        <div className="lg:col-span-2 bg-white border border-paper-border p-5 space-y-3">
          <h2 className="font-bold text-base border-b border-gold pb-1.5">
            {t('सर्वाधिक पढ़े गए समाचार', 'Most Read Articles')}
          </h2>
          {topArticles.length === 0 ? (
            <p className="text-xs text-ink-muted py-4">{t('कोई पठन डेटा उपलब्ध नहीं।', 'No read data yet.')}</p>
          ) : (
            <div className="divide-y divide-paper-border text-xs">
              {topArticles.map((art, i) => (
                <div key={art._id} className="py-2.5 flex justify-between gap-3">
                  <span className="font-semibold truncate">
                    {i + 1}. {art.headline}
                  </span>
                  <span className="shrink-0 text-ink-muted font-mono">
                    {art.reads} reads • {art.avgProgress}% avg
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reactions, Locations & Complaints Summary */}
        <div className="bg-white border border-paper-border p-5 space-y-4 text-xs">
          <div>
            <h3 className="font-bold text-sm border-b border-gold pb-1 mb-2">
              {t('प्रतिक्रियाएं एवं शिकायतें', 'Reactions & Complaints')}
            </h3>
            <div className="space-y-1">
              {reactionBreakdown.map((r) => (
                <div key={r._id} className="flex justify-between">
                  <span>{r._id}</span>
                  <strong>{r.count}</strong>
                </div>
              ))}
              {complaintStats.map((c) => (
                <div key={c._id} className="flex justify-between text-ink-secondary">
                  <span>Complaint: {c._id}</span>
                  <strong>{c.count}</strong>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-bold text-sm border-b border-gold pb-1 mb-2">
              {t('शीर्ष जिले', 'Top Locations')}
            </h3>
            {locationReadership.length === 0 ? (
              <p className="text-ink-muted">{t('कोई डेटा नहीं।', 'No data.')}</p>
            ) : (
              <div className="space-y-1">
                {locationReadership.map((l) => (
                  <div key={l.location} className="flex justify-between">
                    <span>{l.location}</span>
                    <strong>{l.count}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
