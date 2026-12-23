import { useTranslation } from '../i18n';

export function LanguageSwitcher() {
  const { t, language, setLanguage } = useTranslation();
  return (
    <div className="flex rounded-lg overflow-hidden border border-gray-300 dark:border-gray-700" title={t('language.switcherTitle')}>
      <button
        onClick={() => setLanguage('de')}
        title="Deutsch"
        aria-label={`DE – ${t('language.selectDE')}`}
        aria-pressed={language === 'de'}
        className="switch-option"
      >
        DE
      </button>
      <button
        onClick={() => setLanguage('en')}
        title="English"
        aria-label={`EN – ${t('language.selectEN')}`}
        aria-pressed={language === 'en'}
        className="switch-option"
      >
        EN
      </button>
    </div>
  );
}
