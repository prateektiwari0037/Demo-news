import { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getErrorMessage } from '../../services/api';
import { getRoleDashboardPath, ROLES } from '../../utils/constants';
import { SeoMeta } from '../../components/common/SeoMeta';
import { hasCompletedNewsPreferences } from '../../utils/onboarding';

export const LoginPage = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(form);
      const from = location.state?.from;
      const fromPath = typeof from === 'string' ? from : from?.pathname;
      const articlePath = fromPath?.startsWith('/news/') ? fromPath : null;
      const destination = user.role === ROLES.READER
        ? (articlePath || '/')
        : (fromPath || getRoleDashboardPath(user.role));
      if (hasCompletedNewsPreferences(user)) {
        navigate(destination, { replace: true });
      } else {
        navigate('/welcome', { replace: true, state: { from: destination } });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 bg-white border border-paper-border p-6 sm:p-8">
      <SeoMeta title={t('लॉगिन', 'Login')} noIndex />
      <h1 className="text-2xl font-extrabold text-ink border-b-2 border-brand pb-2 mb-5">
        {t('लॉगिन करें', 'Sign In')}
      </h1>
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-300 text-sm text-red-800">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className="block font-semibold mb-1">{t('ईमेल पता', 'Email Address')}</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
            autoComplete="email"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">{t('पासवर्ड', 'Password')}</label>
          <input
            type="password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
            autoComplete="current-password"
          />
        </div>
        <div className="flex justify-between items-center text-xs">
          <Link to="/forgot-password" className="text-brand hover:underline">
            {t('पासवर्ड भूल गए?', 'Forgot password?')}
          </Link>
          <Link to="/register" state={location.state} className="text-ink-secondary hover:text-brand">
            {t('नया खाता बनाएं', 'Create an account')}
          </Link>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? t('प्रवेश हो रहा है...', 'Signing in...') : t('लॉगिन करें', 'Sign In')}
        </button>
      </form>
    </div>
  );
};

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form);
      const from = location.state?.from;
      const fromPath = typeof from === 'string' ? from : from?.pathname;
      const destination = fromPath?.startsWith('/news/') ? fromPath : '/reader';
      navigate('/welcome', { replace: true, state: { from: destination } });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 bg-white border border-paper-border p-6 sm:p-8">
      <SeoMeta title="पाठक पंजीकरण" noIndex />
      <h1 className="text-2xl font-extrabold text-ink border-b-2 border-brand pb-2 mb-5">
        पाठक खाता बनाएं
      </h1>
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-300 text-sm text-red-800">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className="block font-semibold mb-1">पूरा नाम *</label>
          <input
            type="text"
            required
            minLength={2}
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">ईमेल पता *</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">फ़ोन नंबर (वैकल्पिक)</label>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">पासवर्ड (न्यूनतम 8 अक्षर) *</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? 'खाता बन रहा है...' : 'पंजीकरण करें'}
        </button>
        <p className="text-xs text-ink-secondary text-center">
          पहले से खाता है?{' '}
          <Link to="/login" state={location.state} className="text-brand font-semibold hover:underline">
            लॉगिन करें
          </Link>
        </p>
      </form>
    </div>
  );
};

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 bg-white border border-paper-border p-6 sm:p-8">
      <SeoMeta title="पासवर्ड भूल गए" noIndex />
      <h1 className="text-2xl font-extrabold text-ink border-b-2 border-brand pb-2 mb-5">
        पासवर्ड रीसेट अनुरोध
      </h1>
      {message && <div className="mb-4 p-3 bg-emerald-50 border border-emerald-300 text-sm text-emerald-900">{message}</div>}
      {error && <div className="mb-4 p-3 bg-red-50 border border-red-300 text-sm text-red-800">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className="block font-semibold mb-1">पंजीकृत ईमेल</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <button type="submit" className="w-full py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark">
          रीसेट लिंक भेजें
        </button>
      </form>
    </div>
  );
};

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      setMessage(data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 bg-white border border-paper-border p-6 sm:p-8">
      <SeoMeta title="नया पासवर्ड सेट करें" noIndex />
      <h1 className="text-2xl font-extrabold text-ink border-b-2 border-brand pb-2 mb-5">
        नया पासवर्ड सेट करें
      </h1>
      {message && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-300 text-sm text-emerald-900">
          {message} <Link to="/login" className="font-bold underline ml-1">लॉगिन</Link>
        </div>
      )}
      {error && <div className="mb-4 p-3 bg-red-50 border border-red-300 text-sm text-red-800">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className="block font-semibold mb-1">रीसेट टोकन</label>
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">नया पासवर्ड</label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>
        <button type="submit" className="w-full py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark">
          पासवर्ड बदलें
        </button>
      </form>
    </div>
  );
};
