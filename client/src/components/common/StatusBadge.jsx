import { ARTICLE_STATUS_COLORS, ARTICLE_STATUS_LABELS } from '../../utils/constants';
import { useLanguage } from '../../context/LanguageContext';

export const StatusBadge = ({ status }) => {
  const { isEnglish } = useLanguage();
  const cls = ARTICLE_STATUS_COLORS[status] || 'bg-neutral-100 text-neutral-700 border-neutral-300';
  return (
    <span className={`inline-block px-2 py-0.5 text-xs font-semibold border ${cls}`}>
      {isEnglish ? status : ARTICLE_STATUS_LABELS[status] || status}
    </span>
  );
};

export const DemoBadge = () => {
  const { t } = useLanguage();
  return (
    <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-900 border border-amber-300">
      {t('डेमो', 'DEMO')}
    </span>
  );
};
