import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CO_ADMIN_FEATURES, hasPermission } from '../src/utils/permissions';
import { CO_ADMIN_PERMISSION_LIST } from '../../server/src/constants/index.js';
import { CoAdminPermissions } from '../src/components/common/CoAdminPermissions';
import { ProtectedRoute } from '../src/routes/ProtectedRoute';
import { DashboardLayout } from '../src/layouts/DashboardLayout';

const session = vi.hoisted(() => ({ user: null, loading: false }));
vi.mock('../src/context/AuthContext', () => ({ useAuth: () => session }));
vi.mock('../src/context/LanguageContext', () => ({ useLanguage: () => ({ t: (_hi, en) => en, isEnglish: true }) }));
vi.mock('../src/components/common/ThemeToggle', () => ({ ThemeToggle: () => null }));
vi.mock('../src/components/common/LanguageToggle', () => ({ LanguageToggle: () => null }));
vi.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/editorial/submissions' }),
  Navigate: () => <span>Redirected</span>,
  Link: ({ to, children }) => <a href={to}>{children}</a>,
  NavLink: ({ to, children }) => <a href={to}>{children}</a>,
  Outlet: () => null,
}));

beforeEach(() => { session.user = { role: 'CO_ADMIN', permissions: [] }; session.loading = false; });

describe('Co-admin feature interface', () => {
  it('offers exactly the permission IDs accepted by the API', () => {
    expect(CO_ADMIN_FEATURES.map((f) => f.id).sort()).toEqual([...CO_ADMIN_PERMISSION_LIST].sort());
  });

  it('shows all feature options with only the granted options checked', () => {
    const html = renderToStaticMarkup(<CoAdminPermissions value={['REVIEW_ARTICLES', 'VIEW_ANALYTICS']} onChange={() => {}} />);
    expect(html.match(/type="checkbox"/g)).toHaveLength(7);
    expect(html.match(/checked=""/g)).toHaveLength(2);
    for (const feature of CO_ADMIN_FEATURES) expect(html).toContain(feature.labelEn.replaceAll('&', '&amp;'));
  });

  it('clearly explains an empty selection', () => {
    const html = renderToStaticMarkup(<CoAdminPermissions value={[]} onChange={() => {}} />);
    expect(html).not.toContain('checked=""');
    expect(html).toContain('No features selected');
  });

  it('blocks a direct feature URL and permits it only after a grant', () => {
    const page = <ProtectedRoute requiredPermission="REVIEW_ARTICLES"><span>Private review queue</span></ProtectedRoute>;
    expect(renderToStaticMarkup(page)).not.toContain('Private review queue');
    session.user.permissions = ['REVIEW_ARTICLES'];
    expect(renderToStaticMarkup(page)).toContain('Private review queue');
    session.user.permissions = [];
    expect(renderToStaticMarkup(page)).not.toContain('Private review queue');
  });

  it('keeps the admin area blocked even when all co-admin features are granted', () => {
    session.user.permissions = [...CO_ADMIN_PERMISSION_LIST];
    expect(renderToStaticMarkup(<ProtectedRoute allowedRoles={['ADMIN']}><span>Private admin controls</span></ProtectedRoute>)).not.toContain('Private admin controls');
  });

  it('filters sidebar links to granted features while retaining the overview', () => {
    session.user.permissions = ['MANAGE_REPORTERS'];
    const html = renderToStaticMarkup(<DashboardLayout title="Editorial" navItems={[
      { to: '/editorial', label: 'Overview' },
      { to: '/editorial/submissions', label: 'Review queue', permission: 'REVIEW_ARTICLES' },
      { to: '/editorial/reporters', label: 'Reporters', permission: 'MANAGE_REPORTERS' },
    ]} />);
    expect(html).toContain('href="/editorial"');
    expect(html).toContain('href="/editorial/reporters"');
    expect(html).not.toContain('href="/editorial/submissions"');
  });

  it('allows admins without grants but never treats another role as a co-admin', () => {
    expect(hasPermission({ role: 'ADMIN' }, 'REVIEW_ARTICLES')).toBe(true);
    expect(hasPermission({ role: 'CO_ADMIN' }, 'REVIEW_ARTICLES')).toBe(false);
    expect(hasPermission({ role: 'READER', permissions: ['REVIEW_ARTICLES'] }, 'REVIEW_ARTICLES')).toBe(false);
  });

  it('grants live news management only when the dedicated permission is assigned', () => {
    expect(hasPermission({ role: 'CO_ADMIN', permissions: [] }, 'MANAGE_LIVE_NEWS')).toBe(false);
    expect(hasPermission({ role: 'CO_ADMIN', permissions: ['MANAGE_LIVE_NEWS'] }, 'MANAGE_LIVE_NEWS')).toBe(true);
    expect(hasPermission({ role: 'ADMIN' }, 'MANAGE_LIVE_NEWS')).toBe(true);
  });
});
