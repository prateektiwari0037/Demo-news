import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { api, getErrorMessage } from '../../services/api';
import { SeoMeta } from '../../components/common/SeoMeta';

const PolicyShell = ({ title, children }) => (
  <article className="max-w-4xl mx-auto bg-white border border-paper-border p-6 sm:p-10 space-y-4">
    <SeoMeta title={title} />
    <h1 className="text-2xl sm:text-3xl font-extrabold text-ink border-b-2 border-brand pb-3">
      {title}
    </h1>
    <div className="article-prose text-base text-ink-secondary space-y-3">{children}</div>
  </article>
);

export const AboutPage = () => (
  <PolicyShell title="हमारे बारे में — शब्दबाण (ShabdBan)">
    <p>
      शब्दबाण (ShabdBan) एक स्वतंत्र और मानव-नियंत्रित हिंदी डिजिटल समाचार प्रकाशन है। हमारा उद्देश्य
      स्थानीय, प्रादेशिक, राष्ट्रीय और अंतरराष्ट्रीय समाचारों को स्पष्ट, निष्पक्ष और सत्यापित रूप में पाठकों तक
      पहुंचाना है।
    </p>
    <p>
      हमारी संपादकीय प्रक्रिया में प्रत्येक समाचार को प्रकाशन से पूर्व मानव सह-संपादक (Co-Admin) द्वारा जांचा
      जाता है और अंतिम प्रकाशन अधिकार मुख्य संपादक (Admin) के पास सुरक्षित रहता है।
    </p>
  </PolicyShell>
);

export const ContactPage = () => (
  <PolicyShell title="संपर्क करें">
    <p>संपादकीय विभाग, समाचार सुझाव या सामान्य जानकारी के लिए कृपया संपर्क करें:</p>
    <ul>
      <li><strong>ईमेल:</strong> editor@shabdban.local</li>
      <li><strong>शिकायत अधिकारी:</strong> grievance@shabdban.local</li>
      <li><strong>कार्यालय:</strong> लखनऊ, उत्तर प्रदेश, भारत</li>
    </ul>
    <p>
      किसी प्रकाशित समाचार में त्रुटि की सूचना देने के लिए{' '}
      <Link to="/complaints" className="text-brand font-semibold underline">
        शिकायत एवं संशोधन फॉर्म
      </Link>{' '}
      का उपयोग करें।
    </p>
  </PolicyShell>
);

export const EditorialPolicyPage = () => (
  <PolicyShell title="संपादकीय नीति">
    <p>शब्दबाण निम्नलिखित संपादकीय सिद्धांतों का पालन करता है:</p>
    <ul>
      <li>केवल स्वीकृत और सक्रिय संवाददाता ही समाचार ड्राफ्ट प्रस्तुत कर सकते हैं।</li>
      <li>कोई भी लेखक अपने स्वयं के समाचार को सत्यापित नहीं कर सकता।</li>
      <li>कोई भी समाचार AI द्वारा स्वचालित रूप से उत्पन्न या प्रकाशित नहीं किया जाता।</li>
      <li>तथ्यात्मक त्रुटि पाए जाने पर सार्वजनिक संशोधन सूचना प्रदर्शित की जाती है।</li>
    </ul>
  </PolicyShell>
);

export const CorrectionsPolicyPage = () => (
  <PolicyShell title="संशोधन नीति">
    <p>
      यदि किसी प्रकाशित समाचार में तथ्यात्मक त्रुटि सामने आती है, तो पूर्व प्रकाशित संस्करण को संरक्षित रखते हुए
      नया संशोधित संस्करण बनाया जाता है। स्वतंत्र संपादकीय सत्यापन के बाद ही संशोधित समाचार प्रकाशित होता है और
      उस पर सार्वजनिक संशोधन सूचना दिखाई जाती है।
    </p>
  </PolicyShell>
);

export const PrivacyPolicyPage = () => (
  <PolicyShell title="गोपनीयता नीति">
    <p>
      हम पाठकों और संवाददाताओं की निजी जानकारी की सुरक्षा को प्राथमिकता देते हैं। संवाददाता सत्यापन दस्तावेज़
      निजी और प्रतिबंधित सर्वर संग्रहण में रखे जाते हैं और केवल अधिकृत संपादकीय जांच के लिए उपलब्ध होते हैं।
    </p>
  </PolicyShell>
);

export const TermsPage = () => (
  <PolicyShell title="नियम एवं शर्तें">
    <p>
      इस वेबसाइट का उपयोग करते समय आप हमारी संपादकीय नीति और सामग्री उपयोग नियमों से सहमत होते हैं। बिना अनुमति
      सामग्री का व्यावसायिक पुनर्प्रकाशन वर्जित है।
    </p>
  </PolicyShell>
);

export const ComplaintsPage = () => {
  const [searchParams] = useSearchParams();
  const initialArticleId = searchParams.get('articleId') || '';
  const [form, setForm] = useState({
    articleId: initialArticleId,
    category: 'INACCURACY',
    subject: '',
    description: '',
    reporterName: '',
    reporterEmail: '',
  });
  const [status, setStatus] = useState('');

  const mutation = useMutation({
    mutationFn: async () =>
      api.post('/reader/complaints', {
        ...form,
        articleId: form.articleId || null,
      }),
    onSuccess: () => {
      setStatus('आपकी शिकायत सफलतापूर्वक दर्ज कर ली गई है। धन्यवाद।');
      setForm({
        articleId: '',
        category: 'INACCURACY',
        subject: '',
        description: '',
        reporterName: '',
        reporterEmail: '',
      });
    },
    onError: (err) => setStatus(getErrorMessage(err)),
  });

  return (
    <div className="max-w-2xl mx-auto bg-white border border-paper-border p-6 sm:p-8">
      <SeoMeta title="शिकायत एवं संशोधन निवारण" />
      <h1 className="text-2xl font-extrabold text-ink border-b-2 border-brand pb-2 mb-4">
        शिकायत एवं संशोधन निवारण
      </h1>
      <p className="text-sm text-ink-secondary mb-5">
        यदि आपको किसी समाचार में तथ्यात्मक त्रुटि, आपत्तिजनक सामग्री या निजता का उल्लंघन दिखता है, तो कृपया
        नीचे विवरण दर्ज करें।
      </p>

      {status && (
        <div className="mb-4 p-3 bg-paper-subtle border border-paper-border text-sm font-medium">
          {status}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4 text-sm"
      >
        <div>
          <label className="block font-semibold mb-1">शिकायत का प्रकार</label>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border bg-white"
          >
            <option value="INACCURACY">तथ्यात्मक त्रुटि</option>
            <option value="DEFAMATION">मानहानि / गलत आरोप</option>
            <option value="PRIVACY">निजता उल्लंघन</option>
            <option value="COPYRIGHT">कॉपीराइट</option>
            <option value="INAPPROPRIATE">अनुचित सामग्री</option>
            <option value="GENERAL">सामान्य शिकायत</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1">आपका नाम</label>
            <input
              type="text"
              value={form.reporterName}
              onChange={(e) => setForm({ ...form, reporterName: e.target.value })}
              className="w-full px-3 py-2 border border-paper-border"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">ईमेल (वैकल्पिक)</label>
            <input
              type="email"
              value={form.reporterEmail}
              onChange={(e) => setForm({ ...form, reporterEmail: e.target.value })}
              className="w-full px-3 py-2 border border-paper-border"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1">विषय *</label>
          <input
            type="text"
            required
            minLength={5}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>

        <div>
          <label className="block font-semibold mb-1">विस्तृत विवरण *</label>
          <textarea
            required
            minLength={10}
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 border border-paper-border"
          />
        </div>

        <button
          type="submit"
          disabled={mutation.isPending}
          className="px-5 py-2.5 bg-brand text-white font-semibold hover:bg-brand-dark disabled:opacity-60"
        >
          {mutation.isPending ? 'जमा हो रहा है...' : 'शिकायत दर्ज करें'}
        </button>
      </form>
    </div>
  );
};

export const NotFoundPage = () => (
  <div className="max-w-lg mx-auto my-16 bg-white border border-paper-border p-10 text-center">
    <SeoMeta title="404 — पृष्ठ नहीं मिला" noIndex />
    <p className="text-5xl font-extrabold text-brand mb-2">404</p>
    <h1 className="text-xl font-bold text-ink mb-2">यह पृष्ठ उपलब्ध नहीं है</h1>
    <p className="text-sm text-ink-secondary mb-6">
      जिस समाचार या पृष्ठ को आप खोज रहे हैं वह मौजूद नहीं है।
    </p>
    <Link to="/" className="px-5 py-2 bg-brand text-white text-sm font-semibold hover:bg-brand-dark">
      मुख्य पृष्ठ पर लौटें
    </Link>
  </div>
);
