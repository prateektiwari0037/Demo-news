import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { hasCompletedNewsPreferences, initialNewsPreferences, onboardingDestination, toggleFavourite } from '../src/utils/onboarding';
import { WelcomePage } from '../src/pages/auth/WelcomePage';

vi.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ user: { fullName: 'Test Reader', role: 'READER' } }) }));
vi.mock('../src/context/LanguageContext', () => ({ useLanguage: () => ({ lang: 'en', t: (_hi, en) => en, pickName: (item) => item?.name || '', isEnglish: true }) }));
vi.mock('react-router-dom', () => ({ useLocation: () => ({ state: {} }), useNavigate: () => vi.fn(), Link: ({ to, children }) => <a href={to}>{children}</a> }));

describe('Welcome setup flow', () => {
  it('renders the four-step welcome screen with accessible language choices', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToStaticMarkup(<QueryClientProvider client={client}><WelcomePage /></QueryClientProvider>);
    expect(html).toContain('Good stories. Your language.');
    expect(html).toContain('Language');
    expect(html).toContain('District');
    expect(html).toContain('Interests');
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('Continue');
    client.clear();
  });

  it('prefills returning users from their saved account preferences', () => {
    expect(initialNewsPreferences({ newsPreferences: { language: 'en', stateId: { _id: 'state' }, districtId: 'district', categoryIds: [{ _id: 'sports' }] } })).toEqual({ language: 'en', stateId: 'state', districtId: 'district', categoryIds: ['sports'] });
  });

  it('allows more than five favourites and still supports deselection', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(toggleFavourite(five, 'f')).toEqual([...five, 'f']);
    expect(toggleFavourite(toggleFavourite(five, 'c'), 'f')).toEqual(['a', 'b', 'd', 'e', 'f']);
    expect(five).toHaveLength(5);
  });

  it('only considers preferences complete after the setup is saved', () => {
    expect(hasCompletedNewsPreferences({ newsPreferences: { completedAt: null } })).toBe(false);
    expect(hasCompletedNewsPreferences({ newsPreferences: { completedAt: '2026-12-21T00:00:00Z' } })).toBe(true);
  });

  it.each(['READER', 'REPORTER', 'CO_ADMIN', 'ADMIN'])('returns %s to the main news landing page', (role) => {
    expect(onboardingDestination(role)).toBe('/');
  });

  it('rejects external destinations and dashboards for a different role', () => {
    expect(onboardingDestination('READER', '//example.com')).toBe('/');
    expect(onboardingDestination('READER', '/admin')).toBe('/');
    expect(onboardingDestination('ADMIN', '/welcome')).toBe('/');
  });

  it('returns readers to the article they requested before login', () => {
    expect(onboardingDestination('READER', '/news/story-slug')).toBe('/news/story-slug');
  });
});
