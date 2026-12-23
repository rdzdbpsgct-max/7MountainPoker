import { AppIcon } from './AppIcon';
import { useTheme, type ThemeMode } from '../theme';
import { useTranslation } from '../i18n';
import type { TranslationKey } from '../i18n/translations';

const modes: { mode: ThemeMode; key: TranslationKey }[] = [
  { mode: 'system', key: 'theme.system' },
  { mode: 'light', key: 'theme.light' },
  { mode: 'dark', key: 'theme.dark' },
];

export function ThemeSwitcher() {
  const { mode, setMode } = useTheme();
  const { t } = useTranslation();

  return (
    <div className="flex rounded-lg overflow-hidden border border-gray-300 dark:border-gray-700">
      {modes.map((m) => (
        <button
          key={m.mode}
          onClick={() => setMode(m.mode)}
          title={t(m.key)}
          aria-label={t(m.key)}
          aria-pressed={mode === m.mode}
          className="switch-option"
        >
          <AppIcon name={m.mode === 'light' ? 'sun' : m.mode === 'dark' ? 'moon' : 'tv'} size={18} />
        </button>
      ))}
    </div>
  );
}
