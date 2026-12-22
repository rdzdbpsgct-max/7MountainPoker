import { useDialogA11y } from '../hooks/useDialogA11y';
import { useTranslation } from '../i18n';
import type { WhatsNewRelease } from '../domain/whatsNew';

interface Props {
  releases: WhatsNewRelease[];
  onClose: () => void;
}

export function WhatsNewDialog({ releases, onClose }: Props) {
  const { t } = useTranslation();
  const newsRef = useDialogA11y(onClose);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div ref={newsRef} role="dialog" aria-modal="true" aria-labelledby="whats-new-title" className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md max-h-[90dvh] overflow-y-auto w-full p-6 animate-scale-in">
        <h2 id="whats-new-title" tabIndex={-1} data-dialog-focus className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('whatsNew.title')}</h2>
        <div className="space-y-4">
          {releases.map(release => (
            <div key={release.version}>
              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">v{release.version}</h3>
              <ul className="space-y-2">
                {release.features.map(f => (
                  <li key={f.key} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <span className="text-base shrink-0">{f.icon}</span>
                    <span>{t(f.key as Parameters<typeof t>[0])}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl text-white font-medium text-sm btn-accent-gradient"
        >
          {t('whatsNew.dismiss')}
        </button>
      </div>
    </div>
  );
}
