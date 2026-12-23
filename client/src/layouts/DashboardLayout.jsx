import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ROLE_LABELS } from '../utils/constants';
import { hasPermission } from '../utils/permissions';
import { ShabdBanLogo } from '../components/common/ShabdBanLogo';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { ThemeToggle } from '../components/common/ThemeToggle';

export const DashboardLayout = ({ title, titleEn, navItems }) => {
  const { user, logout } = useAuth();
  const { isEnglish, t } = useLanguage();
  const visibleNavItems = navItems.filter((item) => !item.permission || hasPermission(user, item.permission));

  const renderNavItem = (item, mobile = false) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        title={isEnglish ? item.labelEn || item.label : item.label}
        className={({ isActive }) =>
          mobile
            ? `flex min-w-[76px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold leading-tight transition-colors ${
                isActive ? 'bg-brand text-white' : 'text-ink-secondary hover:bg-paper-subtle'
              }`
            : `flex items-center gap-2.5 px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand text-white'
                  : 'text-ink-secondary hover:bg-paper-subtle hover:text-ink'
              }`
        }
      >
        {Icon && <Icon className={mobile ? 'h-5 w-5 shrink-0' : 'h-4 w-4 shrink-0'} />}
        <span className={mobile ? 'max-w-[72px] truncate' : undefined}>
          {isEnglish ? item.labelEn || item.label : item.label}
        </span>
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-paper md:flex">
      {/* Sidebar */}
      <aside className="sticky top-0 z-30 flex w-full flex-col border-b border-paper-border bg-white md:static md:h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2 border-b border-paper-border p-3 md:p-4">
          <Link to="/">
            <ShabdBanLogo size="md" />
          </Link>
        </div>

        <div className="space-y-2 border-b border-paper-border bg-paper-subtle px-3 py-2 md:px-4 md:py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-bold uppercase tracking-wide text-brand">
              {isEnglish ? titleEn || title : title}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle variant="light" />
              <LanguageToggle variant="light" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{user?.fullName}</p>
              <p className="truncate text-xs text-ink-secondary">
                {isEnglish ? user?.role : ROLE_LABELS[user?.role] || user?.role}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-xs md:hidden">
              <Link
                to="/"
                className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-ink-secondary hover:bg-white"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{t('वेबसाइट', 'Website')}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                <span>{t('लॉगआउट', 'Logout')}</span>
              </button>
            </div>
          </div>
        </div>

        <nav aria-label={t('डैशबोर्ड नेविगेशन', 'Dashboard navigation')} className="hidden flex-1 space-y-0.5 overflow-y-auto p-2 md:block">
          {visibleNavItems.map((item) => renderNavItem(item))}
        </nav>

        <div className="hidden space-y-1.5 border-t border-paper-border p-3 text-sm md:block">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-1.5 text-ink-secondary hover:text-ink hover:bg-paper-subtle"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('वेबसाइट पर वापस जाएं', 'Back to Website')}</span>
          </Link>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-red-700 hover:bg-red-50"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('लॉगआउट', 'Logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main workspace */}
      <main className="dashboard-main min-w-0 flex-1 p-3 pb-28 sm:p-6 sm:pb-28 md:pb-8 lg:p-8">
        <div className="dashboard-content min-w-0">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label={t('डैशबोर्ड नेविगेशन', 'Dashboard navigation')}
        className="dashboard-mobile-nav fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-paper-border bg-white/95 px-2 pt-2 shadow-[0_-8px_24px_rgba(26,22,20,0.08)] backdrop-blur md:hidden"
      >
        {visibleNavItems.map((item) => renderNavItem(item, true))}
      </nav>
    </div>
  );
};
