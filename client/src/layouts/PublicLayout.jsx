import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Home, Menu, Search, User, UserRound, X, LogOut, LayoutDashboard, Lightbulb } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getRoleDashboardPath, ROLE_LABELS } from '../utils/constants';
import { ShabdBanLogo } from '../components/common/ShabdBanLogo';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { NotificationBell } from '../components/common/NotificationBell';
import { AdSlot } from '../components/news/AdSlot';
import { ReelsSection } from '../components/news/ReelsSection';
import { getCategoryVisual } from '../utils/categoryVisuals';

export const PublicLayout = () => {
  const { user, logout } = useAuth();
  const { lang, t, pickName } = useLanguage();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);

  useEffect(() => {
    const timerId = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timerId);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountMenuOpen]);

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
    staleTime: 5 * 60 * 1000,
  });

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => (await api.get('/settings/public')).data.data,
    staleTime: 5 * 60 * 1000,
  });

  const navCategories = categories.filter((c) => c.showInNavigation !== false);
  const dateLocale = lang === 'en' ? 'en-IN' : 'hi-IN';
  const todayLabel = new Intl.DateTimeFormat(dateLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const compactDateLabel = new Intl.DateTimeFormat(dateLocale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat(dateLocale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-paper text-ink">
      <div className="bg-brand text-white text-xs">
        <div className="mx-auto flex h-9 max-w-[1600px] items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-1.5 text-[10px] sm:text-xs">
            <span className="truncate sm:hidden">{compactDateLabel}</span>
            <span className="hidden truncate sm:inline">{todayLabel}</span>
            <span className="shrink-0 rounded-sm bg-brand-dark px-1.5 py-1 font-semibold tabular-nums">
              {timeLabel}
            </span>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <LanguageToggle />
            {user && <NotificationBell variant="inverse" />}
            {user ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/30 bg-brand-dark/20 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-brand-dark"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                >
                  <User className="h-4 w-4" />
                  <span>{t('मेरा खाता', 'My Account')}</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {accountMenuOpen && (
                  <div
                    role="menu"
                    aria-label={t('खाता विकल्प', 'Account options')}
                    className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-md border border-paper-border bg-white py-1 text-sm text-ink shadow-xl"
                  >
                    <Link
                      to={getRoleDashboardPath(user.role)}
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 font-semibold hover:bg-paper-subtle"
                    >
                      <LayoutDashboard className="h-4 w-4 text-brand" />
                      <span>{t('डैशबोर्ड', 'Dashboard')}</span>
                      <span className="ml-auto text-xs font-normal text-ink-muted">
                        {lang === 'en' ? user.role : ROLE_LABELS[user.role] || 'पाठक'}
                      </span>
                    </Link>
                    <div className="border-t border-paper-border" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left font-semibold text-ink-secondary hover:bg-paper-subtle hover:text-brand"
                    >
                      <LogOut className="h-4 w-4" />
                      {t('लॉगआउट', 'Log Out')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-xs font-semibold text-white transition-colors hover:bg-brand-dark"
                aria-label={t('लॉगिन', 'Login')}
                title={t('लॉगिन', 'Login')}
              >
                <User className="h-4 w-4" />
                <span>{t('साइन इन करें', 'Sign In')}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      <header className="bg-white border-b border-paper-border shadow-[0_1px_12px_rgba(26,22,20,0.04)]">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6 lg:py-4">
          <div className="hidden min-w-0 lg:block">
            <AdSlot placement="HEADER" slotIndex={0} />
          </div>
          <Link to="/" className="lg:justify-self-center">
            <ShabdBanLogo size="lg" />
          </Link>
          <div className="flex items-center gap-1 lg:hidden">
            <button
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-paper-subtle"
              aria-label={t('समाचार खोजें', 'Search news')}
              aria-expanded={searchOpen}
            >
              <Search className="h-5 w-5" />
            </button>
          </div>
          <div className="hidden min-w-0 lg:block">
            <AdSlot placement="HEADER" slotIndex={1} />
          </div>
        </div>

        <nav
          className="sticky top-0 z-30 border-t-2 border-gold bg-brand text-white shadow-md"
          aria-label={t('मुख्य श्रेणियां', 'Primary categories')}
        >
          <div className="mx-auto flex max-w-[1600px] items-stretch px-3 sm:px-4">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="shrink-0 px-3 hover:bg-brand-dark lg:hidden"
              aria-label={t('मेनू खोलें', 'Toggle menu')}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <NavLink
              to="/"
              end
              aria-label={t('होम', 'Home')}
              className={({ isActive }) =>
                `flex shrink-0 items-center px-3 py-3 transition-colors hover:bg-brand-dark ${
                  isActive ? 'bg-brand-dark' : ''
                }`
              }
            >
              <Home className="h-5 w-5" />
            </NavLink>

            <ul className="no-scrollbar flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto whitespace-nowrap text-sm font-bold">
              <li className="shrink-0">
                <NavLink
                  to="/ek-vichaar"
                  className={({ isActive }) =>
                    `flex h-full items-center gap-1.5 px-3 py-3 transition-colors hover:bg-brand-dark ${
                      isActive ? 'bg-brand-dark' : ''
                    }`
                  }
                >
                  <Lightbulb className="h-4 w-4" />
                  {t('एक विचार', 'Ek Vichaar')}
                </NavLink>
              </li>
              <li className="shrink-0">
                <NavLink
                  to="/latest"
                  className={({ isActive }) =>
                    `flex h-full items-center px-3 py-3 transition-colors hover:bg-brand-dark ${
                      isActive ? 'bg-brand-dark' : ''
                    }`
                  }
                >
                  {t('ताज़ा खबरें', 'Latest News')}
                </NavLink>
              </li>
              {navCategories.map((cat) => {
                const visual = getCategoryVisual(cat);
                const Icon = visual.icon;
                return (
                  <li key={cat._id} className="shrink-0">
                    <NavLink
                      to={`/category/${cat.slug}`}
                      className={({ isActive }) =>
                        `flex h-full items-center gap-1.5 px-3 py-3 transition-colors hover:bg-brand-dark ${
                          isActive ? 'bg-brand-dark' : ''
                        }`
                      }
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${visual.color}`} aria-hidden="true" />
                      {pickName(cat)}
                    </NavLink>
                  </li>
                );
              })}
            </ul>

            <div className="flex shrink-0 items-center gap-1 pl-2">
              <button
                type="button"
                onClick={() => setSearchOpen((open) => !open)}
                className="hidden h-full items-center gap-2 px-3 hover:bg-brand-dark lg:inline-flex"
                aria-label={t('समाचार खोजें', 'Search news')}
                aria-expanded={searchOpen}
              >
                <Search className="h-5 w-5" />
                <span className="hidden xl:inline">{t('खोजें', 'Search')}</span>
              </button>

            </div>
          </div>
        </nav>

        {searchOpen && (
          <div className="border-t border-paper-border bg-paper-subtle">
            <form onSubmit={handleSearch} className="mx-auto flex max-w-[1600px] gap-2 px-4 py-2.5">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'हिंदी या अंग्रेजी में समाचार खोजें...',
                  'Search news in Hindi or English...'
                )}
                className="flex-1 border border-paper-border bg-white px-3 py-2 text-sm"
                autoFocus
              />
              <button type="submit" className="bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
                {t('खोजें', 'Search')}
              </button>
            </form>
          </div>
        )}

        {mobileMenuOpen && (
          <div className="space-y-2 border-t border-paper-border bg-white px-4 py-3 text-sm lg:hidden">
            <Link
              to="/latest"
              onClick={() => setMobileMenuOpen(false)}
              className="block border-b border-paper-border py-1 font-semibold"
            >
              {t('ताज़ा खबरें', 'Latest News')}
            </Link>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {navCategories.map((cat) => (
                <Link
                  key={cat._id}
                  to={`/category/${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1 text-ink-secondary hover:text-brand"
                >
                  {pickName(cat)}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 py-4 pb-24 sm:px-4 sm:py-5 lg:pb-5">
        {settings?.maintenanceMode && user?.role !== 'ADMIN' ? (
          <div className="max-w-xl mx-auto my-12 bg-white border-2 border-brand p-8 text-center space-y-3">
            <h1 className="text-2xl font-extrabold text-brand">
              {t('वेबसाइट रखरखाव कार्य', 'Scheduled Maintenance')}
            </h1>
            <p className="text-sm text-ink-secondary">
              {settings.maintenanceMessage ||
                t('वेबसाइट रखरखाव कार्य चल रहा है। कृपया कुछ समय बाद पुनः प्रयास करें।', 'We are currently performing scheduled maintenance. Please check back shortly.')}
            </p>
          </div>
        ) : (
          <>
            {settings?.announcementEnabled && settings?.announcementBanner && (
              <div className="mb-4 px-3.5 py-2 bg-brand text-white text-xs sm:text-sm font-semibold">
                {settings.announcementBanner}
              </div>
            )}
            {settings?.showDemoBanner && (
              <div className="mb-4 px-3 py-2 bg-amber-50 border border-amber-300 text-xs text-amber-900">
                {lang === 'en' ? (
                  <>
                    <strong>Notice (Local MVP):</strong> Sample articles shown in this build are clearly
                    labeled as <strong>[DEMO]</strong> for testing.
                  </>
                ) : (
                  <>
                    <strong>सूचना (स्थानीय MVP):</strong> इस संस्करण में प्रदर्शित कुछ समाचार परीक्षण हेतु{' '}
                    <strong>[डेमो समाचार]</strong> के रूप में चिह्नित हैं।
                  </>
                )}
              </div>
            )}
            <Outlet />
            <div className="mt-8">
              <AdSlot placement="FOOTER" />
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-ink text-neutral-300 mt-10 pb-16 lg:pb-0">
        <div className="feather-rule" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="md:col-span-2">
            <ShabdBanLogo size="sm" />
            <p className="mt-2 text-neutral-400 leading-relaxed max-w-md">
              {t(
                settings?.tagline ||
                  'सच की पैनी धार — स्थानीय, प्रादेशिक, राष्ट्रीय और अंतरराष्ट्रीय विश्वसनीय हिंदी समाचार।',
                'Sharp Edge of Truth — Independent local, regional, national and international digital news.'
              )}
            </p>
            <p className="mt-3 text-xs text-neutral-400">
              {t('पता:', 'Address:')}{' '}
              {t(settings?.officeAddress || 'लखनऊ, उत्तर प्रदेश, भारत', 'Lucknow, Uttar Pradesh, India')}{' '}
              | {t('ईमेल:', 'Email:')} {settings?.contactEmail || 'editor@shabdban.local'}
            </p>
          </div>
          <div>
            <h4 className="text-gold-light font-bold mb-3 border-b border-gold/60 pb-1">
              {t('प्रकाशन एवं नीतियां', 'Publication & Policies')}
            </h4>
            <ul className="space-y-1.5 text-neutral-400">
              <li><Link to="/about" className="hover:text-white">{t('हमारे बारे में', 'About Us')}</Link></li>
              <li><Link to="/contact" className="hover:text-white">{t('संपर्क करें', 'Contact Us')}</Link></li>
              <li><Link to="/editorial-policy" className="hover:text-white">{t('संपादकीय नीति', 'Editorial Policy')}</Link></li>
              <li><Link to="/corrections-policy" className="hover:text-white">{t('संशोधन नीति', 'Corrections Policy')}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-gold-light font-bold mb-3 border-b border-gold/60 pb-1">
              {t('कानूनी एवं शिकायत', 'Legal & Grievance')}
            </h4>
            <ul className="space-y-1.5 text-neutral-400">
              <li><Link to="/privacy-policy" className="hover:text-white">{t('गोपनीयता नीति', 'Privacy Policy')}</Link></li>
              <li><Link to="/terms" className="hover:text-white">{t('नियम एवं शर्तें', 'Terms & Conditions')}</Link></li>
              <li><Link to="/complaints" className="hover:text-white">{t('शिकायत निवारण', 'Complaints')}</Link></li>
              <li><Link to="/reader/reporter-application" className="hover:text-white">{t('संवाददाता बनें', 'Become a Reporter')}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-neutral-800 py-3 text-center text-xs text-neutral-500">
          © {new Date().getFullYear()} {t('शब्दबाण (ShabdBan)। सर्वाधिकार सुरक्षित।', 'ShabdBan. All rights reserved.')}
        </div>
      </footer>

      <div className="hidden lg:block">
        <ReelsSection variant="floating" />
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-paper-border bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_rgba(26,22,20,0.08)] backdrop-blur lg:hidden"
        aria-label={t('मोबाइल नेविगेशन', 'Mobile navigation')}
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'text-brand' : 'text-ink-secondary'}`}
        >
          <Home className="h-5 w-5" />
          <span>{t('होम', 'Home')}</span>
        </NavLink>
        <ReelsSection />
        <NavLink
          to={user ? getRoleDashboardPath(user.role) : '/login'}
          className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'text-brand' : 'text-ink-secondary'}`}
        >
          <UserRound className="h-5 w-5" />
          <span>{user ? t('प्रोफ़ाइल', 'Profile') : t('लॉगिन', 'Sign in')}</span>
        </NavLink>
      </nav>
    </div>
  );
};
