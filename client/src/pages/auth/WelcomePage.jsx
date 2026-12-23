import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, CheckCheck, Globe2, MapPin, Newspaper, Sparkles, Compass, Loader2, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getErrorMessage } from '../../services/api';
import { ShabdBanLogo } from '../../components/common/ShabdBanLogo';
import { SeoMeta } from '../../components/common/SeoMeta';
import { idOf, initialNewsPreferences, onboardingDestination, toggleFavourite } from '../../utils/onboarding';
import '../../styles/onboarding.css';

const stepIcons = [Globe2, Compass, MapPin, Newspaper];

export const WelcomePage = () => {
  const { user, logout, saveNewsPreferences } = useAuth();
  const { lang, setLang, t, pickName } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => initialNewsPreferences(user, lang));
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState('choose');
  const [error, setError] = useState('');
  const [readyUser, setReadyUser] = useState(null);
  const heading = useRef(null);
  const saving = useRef(false);
  const mounted = useRef(true);

  const catalog = useQuery({
    queryKey: ['welcome-catalog'],
    queryFn: async () => {
      const [categories, locations] = await Promise.all([api.get('/categories'), api.get('/locations')]);
      return { categories: categories.data.data, locations: locations.data.data };
    },
  });
  const categories = catalog.data?.categories || [];
  const locations = catalog.data?.locations || [];
  const states = locations.filter((item) => item.type === 'STATE');
  const districts = locations.filter((item) => item.type === 'DISTRICT' && idOf(item.parentId) === form.stateId);
  const selectedState = states.find((item) => item._id === form.stateId);
  const selectedDistrict = districts.find((item) => item._id === form.districtId);
  const selectedCategories = categories.filter((item) => form.categoryIds.includes(item._id));
  const from = location.state?.from;
  const fromPath = typeof from === 'string' ? from : from?.pathname;
  const completionDestination = onboardingDestination(user?.role, fromPath);
  const steps = [t('भाषा', 'Language'), t('राज्य', 'State'), t('जिला', 'District'), t('आपकी पसंद', 'Interests')];
  const titles = [t('खबरें, आपकी भाषा में।', 'Good stories. Your language.'), t('आप किस राज्य से हैं?', 'Where do you call home?'), t('अपने आस-पास की खबरें।', 'A little closer to home.'), t('आपकी रुचि, आपकी खबरें।', 'What catches your interest?')];
  const descriptions = [t('भाषा चुनें। English चुनने पर हिंदी और अंग्रेज़ी दोनों की खबरें दिखेंगी।', 'Choose your reading preference. English includes both Hindi and English news.'), t('अपने राज्य की जरूरी खबरों से जुड़े रहें।', 'Choose your state to stay connected to the stories that matter nearby.'), t('अपने जिले को चुनें और स्थानीय खबरों से जुड़े रहें।', 'Choose your district for a more local perspective.'), t('जितने चाहें पसंदीदा विषय चुनें। सभी खबरें दिखेंगी, आपकी पसंद पहले।', 'Choose as many favourite topics as you like. All news stays available, with your favourites first.')];
  const canContinue = step === 0 ? ['hi', 'en'].includes(form.language)
    : step === 1 ? Boolean(selectedState)
    : step === 2 ? Boolean(selectedDistrict)
    : catalog.isSuccess && Boolean(selectedState && selectedDistrict);

  useEffect(() => { heading.current?.focus(); }, [step, phase]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!catalog.data) return;
    setForm((current) => ({ ...current, categoryIds: current.categoryIds.filter((id) => catalog.data.categories.some((item) => item._id === id)) }));
  }, [catalog.data]);
  useEffect(() => {
    if (!readyUser) return;
    const timer = window.setTimeout(() => {
      navigate(completionDestination, { replace: true });
    }, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
    return () => window.clearTimeout(timer);
  }, [readyUser, navigate, completionDestination]);

  const finish = async () => {
    if (!canContinue || saving.current) return;
    saving.current = true;
    setError('');
    setPhase('saving');
    const started = Date.now();
    try {
      const savedUser = await saveNewsPreferences(form);
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        await new Promise((resolve) => window.setTimeout(resolve, Math.max(0, 1600 - (Date.now() - started))));
      }
      if (!mounted.current) return;
      setPhase('ready');
      setReadyUser(savedUser);
    } catch (err) {
      if (!mounted.current) return;
      setPhase('choose');
      setError(getErrorMessage(err));
      if (err?.response?.status === 400) catalog.refetch();
    } finally { saving.current = false; }
  };

  return (
    <div className="welcome-shell">
      <SeoMeta title={t('आपकी खबरों की दुनिया', 'Your personal edition')} noIndex />
      <header className="welcome-header">
        <Link to="/" aria-label={t('होम', 'Home')}><ShabdBanLogo size="lg" /></Link>
        <div className="welcome-account"><span>{user?.fullName}</span><button type="button" disabled={phase !== 'choose'} onClick={async () => { await logout(); navigate('/login', { replace: true }); }} aria-label={t('लॉगआउट', 'Sign out')}><LogOut size={17} /></button></div>
      </header>
      <main className="welcome-layout">
        <aside className="welcome-story">
          <div className="welcome-eyebrow"><span /> {t('आपका अपना दैनिक संस्करण', 'YOUR DAILY EDITION')}</div>
          <h1>{t('आपकी दुनिया।', 'Your world.')}<br /><em>{t('आपकी खबरें।', 'Your stories.')}</em></h1>
          <p className="welcome-story-copy">{t('आपके शहर से दुनिया तक — उन खबरों से जुड़ें जो आपके लिए मायने रखती हैं।', 'From your neighbourhood to the world. Make room for the stories that matter to you.')}</p>
          <div className="edition-preview" aria-hidden="true">
            <div className="edition-preview-top"><Newspaper size={18} /><span>{t('आपके लिए', 'THE PERSONAL EDITION')}</span><span className="edition-dot" /></div>
            <div className="edition-date">{t('एक नई शुरुआत', 'A FRESH PERSPECTIVE')}</div>
            <div className="edition-title">{selectedDistrict ? pickName(selectedDistrict) : t('आपके आस-पास की दुनिया', 'The world around you')}</div>
            <div className="edition-lines"><i /><i /><i /></div>
            <div className="edition-grid"><div className="edition-art"><Globe2 size={54} strokeWidth={1} /></div><div><div className="edition-lines"><i /><i /><i /></div><div className="edition-topic">{selectedCategories[0] ? pickName(selectedCategories[0]) : t('आपकी रुचि की खबरें', 'Stories you care about')}</div></div></div>
            <div className="edition-bottom"><span>{form.language === 'hi' ? 'हिंदी' : 'English'}</span><span>{selectedState ? pickName(selectedState) : t('शब्दबाण', 'ShabdBan')}</span></div>
          </div>
          <div className="welcome-promise"><CheckCheck size={18} /><span>{t('आपकी पसंद। कभी भी बदलें।', 'Your preferences. Always in your control.')}</span></div>
        </aside>

        <section className="welcome-card" aria-label={t('समाचार की पसंद सेट करें', 'Set up your news preferences')}>
          {phase === 'choose' ? <>
            <ol className="welcome-progress" aria-label={t('सेटअप के चरण', 'Setup progress')}>
              {steps.map((label, index) => <li key={label} className={index === step ? 'is-current' : index < step ? 'is-complete' : ''} aria-current={index === step ? 'step' : undefined}><span>{index < step ? <Check size={15} /> : index + 1}</span><small>{label}</small></li>)}
            </ol>
            <div key={step} className="welcome-step">
              <div className="welcome-step-number">{t('चरण', 'STEP')} 0{step + 1} <span>/ 04</span></div>
              <h2 ref={heading} tabIndex={-1}>{titles[step]}</h2>
              <p className="welcome-description">{descriptions[step]}</p>

              {step === 0 && <fieldset className="language-options"><legend className="sr-only">{t('पसंदीदा भाषा', 'Preferred language')}</legend>{[
                { code: 'hi', symbol: 'अ', title: 'हिंदी', caption: 'Hindi' },
                { code: 'en', symbol: 'Aa', title: 'English', caption: 'अंग्रेज़ी' },
              ].map((language) => <label key={language.code} className={`language-option ${form.language === language.code ? 'is-selected' : ''}`}><input type="radio" name="news-language" value={language.code} checked={form.language === language.code} onChange={() => { setForm((current) => ({ ...current, language: language.code })); setLang(language.code); }} /><span className="language-symbol">{language.symbol}</span><strong>{language.title}</strong><small>{language.caption}</small><span className="option-check">{form.language === language.code && <Check size={13} />}</span></label>)}</fieldset>}

              {step > 0 && catalog.isPending && <div className="welcome-load" role="status"><Loader2 className="welcome-spin" />{t('विकल्प लोड हो रहे हैं...', 'Loading your options...')}</div>}
              {step > 0 && catalog.isError && <div className="welcome-error" role="alert"><p>{t('विकल्प लोड नहीं हो पाए। कृपया फिर प्रयास करें।', 'We couldn’t load your options. Please try again.')}</p><button type="button" onClick={() => catalog.refetch()}><RefreshCw size={15} />{t('फिर प्रयास करें', 'Try again')}</button></div>}
              {step === 1 && catalog.isSuccess && <div className="welcome-location"><div className="location-illustration"><Compass size={36} strokeWidth={1.4} /><span>{t('अपनी जड़ों से जुड़े रहें', 'A connection to your roots')}</span></div><label htmlFor="welcome-state">{t('आपका राज्य', 'Your state')}</label><select id="welcome-state" value={selectedState ? form.stateId : ''} onChange={(e) => setForm((current) => ({ ...current, stateId: e.target.value, districtId: '' }))}><option value="">{t('राज्य चुनें', 'Select your state')}</option>{states.map((state) => <option key={state._id} value={state._id}>{pickName(state)}</option>)}</select>{states.length === 0 && <p className="welcome-error">{t('स्थान अभी उपलब्ध नहीं हैं। कृपया बाद में प्रयास करें।', 'Locations are not available yet. Please try again later.')}</p>}</div>}
              {step === 2 && catalog.isSuccess && <div className="welcome-location"><div className="location-illustration"><MapPin size={36} strokeWidth={1.4} /><span>{pickName(selectedState)}</span></div><label htmlFor="welcome-district">{t('आपका जिला', 'Your district')}</label><select id="welcome-district" value={selectedDistrict ? form.districtId : ''} onChange={(e) => setForm((current) => ({ ...current, districtId: e.target.value }))}><option value="">{t('जिला चुनें', 'Select your district')}</option>{districts.map((district) => <option key={district._id} value={district._id}>{pickName(district)}</option>)}</select>{districts.length === 0 && <p className="welcome-error">{t('इस राज्य के जिले अभी उपलब्ध नहीं हैं। दूसरा राज्य चुनें या बाद में प्रयास करें।', 'Districts for this state are not available yet. Go back to choose another state or try again later.')}</p>}</div>}
              {step === 3 && catalog.isSuccess && <><div className="topic-counter" aria-live="polite"><span>{t('आपकी पसंद', 'YOUR PICKS')}</span><strong>{selectedCategories.length}<span> {t('चुने गए', 'selected')}</span></strong></div><div className="topic-options">{categories.map((category, index) => {
                const selected = form.categoryIds.includes(category._id);
                const Icon = stepIcons[index % stepIcons.length];
                return <button type="button" key={category._id} aria-pressed={selected} className={`topic-option ${selected ? 'is-selected' : ''}`} onClick={() => setForm((current) => ({ ...current, categoryIds: toggleFavourite(current.categoryIds, category._id) }))}><Icon size={18} strokeWidth={1.7} /><span>{pickName(category)}</span>{selected && <Check size={14} />}</button>;
              })}</div>{selectedCategories.length === 0 && <p className="welcome-description">{t('बिना विषय चुने भी आप सभी समाचार पढ़ सकते हैं।', 'You can continue without favourites and browse all news.')}</p>}</>}
            </div>
            {error && <p className="welcome-error" role="alert">{error}</p>}
            <footer className="welcome-actions"><button type="button" className="welcome-back" disabled={step === 0} onClick={() => { setError(''); setStep((current) => current - 1); }}><ArrowLeft size={17} />{t('पीछे', 'Back')}</button><button type="button" className="welcome-next" disabled={!canContinue} onClick={() => step === 3 ? finish() : setStep((current) => current + 1)}>{step === 3 ? t('समाचार देखें', 'Explore the news') : t('आगे बढ़ें', 'Continue')}<ArrowRight size={17} /></button></footer>
            <p className="welcome-footnote">{t('आप अपनी पसंद बाद में भी बदल सकते हैं।', 'You can change your preferences any time.')}</p>
          </> : <div className="welcome-setting-up" role="status" aria-live="polite"><div className={`setup-orbit ${phase === 'ready' ? 'is-ready' : ''}`}><span /><span /><div>{phase === 'ready' ? <Check size={42} /> : <Sparkles size={38} />}</div></div><div className="welcome-step-number">{phase === 'ready' ? t('सब तैयार है', 'ALL SET') : t('थोड़ा सा इंतजार', 'MAKING IT PERSONAL')}</div><h2 ref={heading} tabIndex={-1}>{phase === 'ready' ? t('आपका संस्करण तैयार है।', 'Your edition is ready.') : t('आपकी खबरें तैयार हो रही हैं।', 'Getting your news ready.')}</h2><p className="welcome-description">{t('आपकी भाषा, आपके आस-पास की खबरें और आपकी पसंद — एक जगह।', 'Your language, your neighbourhood, your interests. All in one place.')}</p><div className="setup-summary"><span><Globe2 size={16} />{form.language === 'hi' ? 'हिंदी' : 'English'}<Check size={15} /></span><span><MapPin size={16} />{pickName(selectedDistrict)}<Check size={15} /></span><span><Newspaper size={16} />{`${selectedCategories.length} ${t('पसंदीदा विषय', 'favourite topics')}`}<Check size={15} /></span></div><div className="setup-loader"><i /></div></div>}
        </section>
      </main>
      <footer className="welcome-bottom">SHABDBAN <span>·</span> {t('सच की पैनी धार', 'THE SHARP EDGE OF TRUTH')}</footer>
    </div>
  );
};
