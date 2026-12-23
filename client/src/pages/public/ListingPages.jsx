import { useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ChevronRight, Zap, MapPin, X } from 'lucide-react';
import { api } from '../../services/api';
import { ArticleCard } from '../../components/news/ArticleCard';
import { SeoMeta } from '../../components/common/SeoMeta';
import { useLanguage } from '../../context/LanguageContext';

export const LatestNewsPage = () => {
  const { lang, t } = useLanguage();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ['latest-news', page, lang],
    queryFn: async () => (await api.get(`/news/latest?page=${page}&limit=12`, { params: { language: lang } })).data,
  });

  const articles = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <SeoMeta title={t('ताज़ा खबरें', 'Latest News')} canonicalPath="/latest" />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('ताज़ा खबरें', 'Latest News')}
      </h1>
      {isLoading ? (
        <p className="text-ink-secondary py-10 text-center">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : articles.length === 0 ? (
        <p className="bg-white border border-paper-border p-8 text-center text-ink-secondary">
          {t('कोई समाचार उपलब्ध नहीं है।', 'No news available.')}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {articles.map((art) => (
              <ArticleCard key={art._id} article={art} />
            ))}
          </div>
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 bg-white border border-paper-border text-sm disabled:opacity-50"
              >
                {t('पिछला', 'Previous')}
              </button>
              <span className="text-sm text-ink-secondary">
                {t('पृष्ठ', 'Page')} {meta.page} / {meta.totalPages}
              </span>
              <button
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 bg-white border border-paper-border text-sm disabled:opacity-50"
              >
                {t('अगला', 'Next')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const BreakingNewsPage = () => {
  const { lang, t } = useLanguage();
  const { data: articles = [], isLoading } = useQuery({
    queryKey: ['breaking-news-page', lang],
    queryFn: async () => (await api.get('/news/breaking?limit=20', { params: { language: lang } })).data.data,
  });

  return (
    <div className="space-y-6">
      <SeoMeta title={t('ब्रेकिंग न्यूज़', 'Breaking News')} canonicalPath="/breaking" />
      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <Zap className="w-6 h-6 text-brand fill-brand" />
        <h1 className="text-2xl font-extrabold text-ink">
          {t('ब्रेकिंग न्यूज़', 'Breaking News')}
        </h1>
      </div>
      {isLoading ? (
        <p className="text-ink-secondary py-10 text-center">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : articles.length === 0 ? (
        <div className="bg-white border border-paper-border p-10 text-center space-y-3">
          <p className="text-ink-secondary">
            {t('इस समय कोई सक्रिय ब्रेकिंग न्यूज़ नहीं है।', 'No active breaking news at the moment.')}
          </p>
          <Link to="/latest" className="inline-block px-4 py-2 bg-brand text-white text-sm font-semibold">
            {t('ताज़ा खबरें देखें', 'View Latest News')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
    </div>
  );
};

export const CategoryPage = () => {
  const { lang, pickName, t } = useLanguage();
  const { slug } = useParams();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['category-news', slug, page, lang],
    queryFn: async () => (await api.get(`/categories/${slug}/news?page=${page}&limit=12`, { params: { language: lang } })).data,
  });

  const category = data?.data?.category;
  const articles = data?.data?.articles || [];

  return (
    <div className="space-y-6">
      <SeoMeta
        title={category ? pickName(category) : t('श्रेणी समाचार', 'Category News')}
        canonicalPath={`/category/${slug}`}
      />
      <nav className="flex items-center gap-1 text-xs text-ink-muted">
        <Link to="/" className="hover:text-brand">{t('होम', 'Home')}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-brand font-semibold">{category ? pickName(category) : slug}</span>
      </nav>
      <div className="border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold text-ink">
          {category ? pickName(category) : slug}
        </h1>
        {category?.description && (
          <p className="text-sm text-ink-secondary mt-1">{category.description}</p>
        )}
      </div>
      {isLoading ? (
        <p className="text-ink-secondary py-10 text-center">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : articles.length === 0 ? (
        <p className="bg-white border border-paper-border p-8 text-center text-ink-secondary">
          {t('इस श्रेणी में अभी कोई प्रकाशित समाचार उपलब्ध नहीं है।', 'No published news in this category yet.')}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
      {data?.meta?.totalPages > 1 && (
        <div className="flex justify-center gap-3 pt-4">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 border bg-white text-sm disabled:opacity-50">
            {t('पिछला', 'Previous')}
          </button>
          <span className="text-sm py-1.5">{t('पृष्ठ', 'Page')} {page} / {data.meta.totalPages}</span>
          <button disabled={page >= data.meta.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border bg-white text-sm disabled:opacity-50">
            {t('अगला', 'Next')}
          </button>
        </div>
      )}
    </div>
  );
};

export const StateNewsPage = () => {
  const { stateSlug } = useParams();
  const { lang, pickName, t } = useLanguage();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['state-news', stateSlug, page, lang],
    queryFn: async () => (await api.get(`/public/states/${stateSlug}/news?page=${page}&limit=12`, { params: { language: lang } })).data,
  });

  const state = data?.data?.state;
  const districts = data?.data?.districts || [];
  const articles = data?.data?.articles || [];

  return (
    <div className="space-y-6">
      <SeoMeta
        title={state ? `${pickName(state)} ${t('समाचार', 'News')}` : t('राज्य समाचार', 'State News')}
        canonicalPath={`/state/${stateSlug}`}
      />
      <nav className="flex items-center gap-1 text-xs text-ink-muted">
        <Link to="/" className="hover:text-brand">{t('होम', 'Home')}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-brand font-semibold">{state ? pickName(state) : stateSlug}</span>
      </nav>
      <div className="flex items-center gap-2 border-b-2 border-brand pb-2">
        <MapPin className="w-6 h-6 text-feather-teal" />
        <h1 className="text-2xl font-extrabold text-ink">
          {state ? `${pickName(state)} — ${t('ताज़ा खबरें', 'Latest News')}` : stateSlug}
        </h1>
      </div>

      {districts.length > 0 && (
        <div className="bg-white border border-paper-border p-4">
          <p className="text-xs font-bold uppercase text-ink-muted mb-2">
            {t('जिले चुनें', 'Select District')}
          </p>
          <div className="flex flex-wrap gap-2">
            {districts.map((d) => (
              <Link
                key={d._id}
                to={`/district/${stateSlug}/${d.slug}`}
                className="px-3 py-1 bg-paper-subtle border border-paper-border text-xs font-semibold hover:border-brand hover:text-brand"
              >
                {pickName(d)}
              </Link>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="py-10 text-center text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : articles.length === 0 ? (
        <p className="bg-white border border-paper-border p-8 text-center text-ink-secondary">
          {t('इस राज्य में अभी कोई प्रकाशित समाचार उपलब्ध नहीं है।', 'No published news for this state yet.')}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
    </div>
  );
};

export const DistrictNewsPage = () => {
  const { stateSlug, districtSlug } = useParams();
  const { lang, pickName, t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || '';

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/categories', { params: { language: lang } })).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['district-news', stateSlug, districtSlug, category, lang],
    queryFn: async () => {
      const qs = category ? `?category=${encodeURIComponent(category)}&limit=24` : '?limit=24';
      return (await api.get(`/public/districts/${stateSlug}/${districtSlug}/news${qs}`, { params: { language: lang } })).data;
    },
  });

  const state = data?.data?.state;
  const district = data?.data?.district;
  const articles = data?.data?.articles || [];

  return (
    <div className="space-y-6">
      <SeoMeta
        title={district ? `${pickName(district)} ${t('समाचार', 'News')}` : t('जिला समाचार', 'District News')}
        canonicalPath={`/district/${stateSlug}/${districtSlug}`}
      />
      <nav className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
        <Link to="/" className="hover:text-brand">{t('होम', 'Home')}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to={`/state/${stateSlug}`} className="hover:text-brand">
          {state ? pickName(state) : stateSlug}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-brand font-semibold">
          {district ? pickName(district) : districtSlug}
        </span>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-2">
        <h1 className="text-2xl font-extrabold text-ink">
          {district
            ? `${pickName(district)} ${t('समाचार', 'News')} | ${state ? pickName(state) : ''}`
            : districtSlug}
        </h1>
        <select
          value={category}
          onChange={(e) => {
            if (e.target.value) setSearchParams({ category: e.target.value });
            else setSearchParams({});
          }}
          className="px-3 py-1.5 bg-white border border-paper-border text-sm"
        >
          <option value="">{t('सभी श्रेणियां', 'All Categories')}</option>
          {categories.map((c) => (
            <option key={c._id} value={c.slug}>{pickName(c)}</option>
          ))}
        </select>
      </div>
      {isLoading ? (
        <p className="py-10 text-center text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : articles.length === 0 ? (
        <p className="bg-white border border-paper-border p-8 text-center text-ink-secondary">
          {t('इस जिले में अभी कोई प्रकाशित समाचार उपलब्ध नहीं है।', 'No published news for this district yet.')}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
    </div>
  );
};

export const LocationNewsPage = () => {
  const { lang, pickName, t } = useLanguage();
  const { id } = useParams();
  const { data, isLoading } = useQuery({
    queryKey: ['location-news', id, lang],
    queryFn: async () => (await api.get(`/locations/${id}/news?limit=24`, { params: { language: lang } })).data,
  });

  const loc = data?.data?.location;
  const articles = data?.data?.articles || [];

  return (
    <div className="space-y-6">
      <SeoMeta
        title={loc ? `${loc.nameHindi} समाचार` : 'क्षेत्रीय समाचार'}
        canonicalPath={`/location/${id}`}
      />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {loc ? pickName(loc) : t('क्षेत्रीय समाचार', 'Regional News')}
      </h1>
      {isLoading ? (
        <p className="py-10 text-center text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>
      ) : articles.length === 0 ? (
        <p className="bg-white border border-paper-border p-8 text-center text-ink-secondary">
          {t('इस क्षेत्र में अभी कोई प्रकाशित समाचार उपलब्ध नहीं है।', 'No published news found for this location.')}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
    </div>
  );
};

export const SearchPage = () => {
  const { lang, t, pickName } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const stateId = searchParams.get('stateId') || '';
  const locationId = searchParams.get('locationId') || '';
  const [input, setInput] = useState(q);

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/categories', { params: { language: lang } })).data.data,
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['public-locations'],
    queryFn: async () => (await api.get('/locations', { params: { language: lang } })).data.data,
  });

  const states = locations.filter((l) => l.type === 'STATE');
  const districts = locations.filter(
    (l) => l.type === 'DISTRICT' && (!stateId || String(l.parentId) === stateId)
  );

  const { data, isLoading } = useQuery({
    queryKey: ['search-news', q, category, stateId, locationId, lang],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (category) params.set('category', category);
      if (stateId) params.set('stateId', stateId);
      if (locationId) params.set('locationId', locationId);
      params.set('limit', '24');
      return (await api.get(`/search?${params.toString()}`, { params: { language: lang } })).data;
    },
  });

  const articles = data?.data || [];
  const total = data?.meta?.total ?? articles.length;

  const updateFilter = (patch) => {
    const next = Object.fromEntries(searchParams.entries());
    Object.entries(patch).forEach(([k, v]) => {
      if (v) next[k] = v;
      else delete next[k];
    });
    setSearchParams(next);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateFilter({ q: input.trim() });
  };

  const clearFilters = () => {
    setInput('');
    setSearchParams({});
  };

  return (
    <div className="space-y-6">
      <SeoMeta
        title={q ? `${t('खोज:', 'Search:')} ${q}` : t('समाचार खोजें', 'Search News')}
        canonicalPath="/search"
        noIndex
      />
      <h1 className="text-2xl font-extrabold border-b-2 border-brand pb-2">
        {t('समाचार खोजें', 'Search News')}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-3 bg-white border border-paper-border p-4">
        <div className="flex gap-2">
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(
              'हिंदी या अंग्रेजी में शब्द, शीर्षक या स्थान खोजें...',
              'Search keywords, headlines or locations...'
            )}
            className="flex-1 px-3 py-2.5 bg-white border border-paper-border text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-brand text-white text-sm font-semibold hover:bg-brand-dark"
          >
            <Search className="w-4 h-4" />
            {t('खोजें', 'Search')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm">
          <select
            value={category}
            onChange={(e) => updateFilter({ category: e.target.value })}
            className="px-3 py-2 border border-paper-border bg-white"
          >
            <option value="">{t('सभी श्रेणियां', 'All Categories')}</option>
            {categories.map((c) => (
              <option key={c._id} value={c.slug}>{pickName(c)}</option>
            ))}
          </select>
          <select
            value={stateId}
            onChange={(e) => updateFilter({ stateId: e.target.value, locationId: '' })}
            className="px-3 py-2 border border-paper-border bg-white"
          >
            <option value="">{t('सभी राज्य', 'All States')}</option>
            {states.map((s) => (
              <option key={s._id} value={s._id}>{pickName(s)}</option>
            ))}
          </select>
          <select
            value={locationId}
            onChange={(e) => updateFilter({ locationId: e.target.value })}
            className="px-3 py-2 border border-paper-border bg-white"
          >
            <option value="">{t('सभी जिले', 'All Districts')}</option>
            {districts.map((d) => (
              <option key={d._id} value={d._id}>{pickName(d)}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 border border-paper-border text-xs font-semibold hover:bg-paper-subtle"
          >
            <X className="w-3.5 h-3.5" />
            {t('फ़िल्टर साफ़ करें', 'Clear Filters')}
          </button>
        </div>
      </form>

      <p className="text-xs text-ink-muted font-semibold">
        {total} {t('परिणाम मिले', 'results found')}
      </p>

      {isLoading ? (
        <p className="py-10 text-center text-ink-secondary">{t('खोज की जा रही है...', 'Searching...')}</p>
      ) : articles.length === 0 ? (
        <div className="bg-white border border-paper-border p-10 text-center space-y-3">
          <p className="text-ink-secondary font-semibold">
            {t('आपकी खोज से संबंधित कोई खबर नहीं मिली।', 'No news articles matched your search.')}
          </p>
          <div className="flex justify-center gap-3 text-sm">
            <button onClick={clearFilters} className="px-4 py-2 border border-paper-border font-semibold">
              {t('फ़िल्टर हटाएं', 'Clear Filters')}
            </button>
            <Link to="/latest" className="px-4 py-2 bg-brand text-white font-semibold">
              {t('ताज़ा खबरें देखें', 'Latest News')}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
    </div>
  );
};

export const ReporterProfilePage = () => {
  const { id } = useParams();
  const { lang, t } = useLanguage();
  const { data, isLoading } = useQuery({
    queryKey: ['reporter-profile', id, lang],
    queryFn: async () => (await api.get(`/reporters/${id}`, { params: { language: lang } })).data.data,
  });

  if (isLoading) return <p className="py-10 text-center text-ink-secondary">{t('लोड हो रहा है...', 'Loading...')}</p>;
  if (!data?.reporter) {
    return (
      <div className="bg-white border border-paper-border p-8 text-center">
        <p>{t('संवाददाता प्रोफ़ाइल नहीं मिली।', 'Author profile not found.')}</p>
        <Link to="/" className="text-brand text-sm font-semibold">{t('मुख्य पृष्ठ', 'Home')}</Link>
      </div>
    );
  }

  const { reporter, articles = [] } = data;
  return (
    <div className="space-y-6">
      <SeoMeta title={reporter.fullName} canonicalPath={`/author/${id}`} />
      <div className="bg-white border border-paper-border p-6">
        <h1 className="text-2xl font-extrabold text-ink">{reporter.fullName}</h1>
        <p className="text-sm font-semibold text-brand mt-0.5">{reporter.designation}</p>
        {reporter.reportingArea && (
          <p className="text-xs text-ink-muted mt-1">{t('क्षेत्र:', 'Area:')} {reporter.reportingArea}</p>
        )}
        {reporter.bio && (
          <p className="text-sm text-ink-secondary mt-3 max-w-2xl">{reporter.bio}</p>
        )}
      </div>

      <h2 className="text-xl font-extrabold border-b-2 border-brand pb-2">
        {t('प्रकाशित रिपोर्ट्स', 'Published Reports')} ({articles.length})
      </h2>
      {articles.length === 0 ? (
        <p className="text-sm text-ink-secondary">{t('अभी कोई प्रकाशित रिपोर्ट नहीं है।', 'No published reports yet.')}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((art) => (
            <ArticleCard key={art._id} article={art} />
          ))}
        </div>
      )}
    </div>
  );
};
