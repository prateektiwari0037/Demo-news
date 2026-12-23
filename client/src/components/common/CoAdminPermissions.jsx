import { useLanguage } from '../../context/LanguageContext';
import { CO_ADMIN_FEATURES } from '../../utils/permissions';

export const CoAdminPermissions = ({ value = [], onChange, disabled = false }) => {
  const { t } = useLanguage();
  return (
    <fieldset disabled={disabled} className="space-y-3 border border-paper-border p-4">
      <legend className="px-1 font-bold">{t('Co-Admin की अनुमतियां', 'Co-Admin feature permissions')}</legend>
      <p className="text-sm text-ink-secondary">{t('केवल चुनी हुई सुविधाओं की अनुमति मिलेगी।', 'Only selected features will be available to this co-admin.')}</p>
      <div className="flex gap-3 text-sm">
        <button type="button" className="text-brand underline" onClick={() => onChange(CO_ADMIN_FEATURES.map((f) => f.id))}>{t('सभी चुनें', 'Select all')}</button>
        <button type="button" className="text-brand underline" onClick={() => onChange([])}>{t('सभी हटाएं', 'Clear all')}</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {CO_ADMIN_FEATURES.map((feature) => (
          <label key={feature.id} className="flex items-start gap-3 border border-paper-border p-3 cursor-pointer">
            <input type="checkbox" className="mt-1 accent-brand" checked={value.includes(feature.id)} onChange={(e) => onChange(e.target.checked ? [...value, feature.id] : value.filter((id) => id !== feature.id))} />
            <span><span className="block font-semibold">{t(feature.label, feature.labelEn)}</span><span className="block text-xs text-ink-secondary mt-1">{t(feature.description, feature.descriptionEn)}</span></span>
          </label>
        ))}
      </div>
      {value.length === 0 && <p className="text-sm text-ink-secondary">{t('कोई सुविधा नहीं चुनी गई है। Admin बाद में अनुमति दे सकते हैं।', 'No features selected. An admin can grant access later.')}</p>}
    </fieldset>
  );
};
