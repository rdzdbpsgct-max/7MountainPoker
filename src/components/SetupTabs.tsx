import { AppIcon } from './AppIcon';
import { useId } from 'react';
import { useTranslation } from '../i18n';

type TabStatus = 'complete' | 'incomplete' | 'warning';

interface Props {
  activeTab: number;
  onTabChange: (index: number) => void;
  tabStatus: {
    basis: TabStatus;
    players: TabStatus;
    structure: TabStatus;
    review: TabStatus;
  };
}

const TAB_ICONS = { basis: 'blinds', players: 'users', structure: 'levels', review: 'play' } as const;

export function SetupTabs({ activeTab, onTabChange, tabStatus }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const tabKeys = ['basis', 'players', 'structure', 'review'] as const;
  const tabLabels = [
    t('app.tournamentBasics'),
    t('app.players'),
    t('setup.tabStructure' as Parameters<typeof t>[0]),
    t('setup.tabStart' as Parameters<typeof t>[0]),
  ];

  const shortLabels = [
    t('setup.tabShortBasis'),
    t('setup.tabShortPlayers'),
    t('setup.tabShortStructure'),
    t('setup.tabShortStart'),
  ];
  const statusText = (s: TabStatus) =>
    s === 'complete' ? t('setup.tabStatusComplete') : s === 'warning' ? t('setup.tabStatusWarning') : t('setup.tabStatusIncomplete');

  const completedCount = Object.values(tabStatus).filter(s => s === 'complete').length;
  const progress = Math.round((completedCount / 4) * 100);

  return (
    <div className="sticky top-0 z-20 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
      <div className="max-w-4xl mx-auto">
        <div role="tablist" className="flex" data-tour="setup-tabs">
          {tabKeys.map((key, i) => {
            const status = tabStatus[key];
            const isActive = activeTab === i;
            return (
              <button
                key={key}
                role="tab"
                data-testid={`setup-tab-${i}`}
                aria-selected={isActive}
                aria-describedby={`${id}-status-${i}`}
                tabIndex={isActive ? 0 : -1}
                onKeyDown={(event) => {
                  const indices: Record<string, number> = {
                    ArrowLeft: (i + tabKeys.length - 1) % tabKeys.length,
                    ArrowRight: (i + 1) % tabKeys.length,
                    Home: 0,
                    End: tabKeys.length - 1,
                  };
                  const next = indices[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
                  onTabChange(next);
                }}
                onClick={() => onTabChange(i)}
                className={`flex-1 min-h-12 flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 py-2 md:py-4 text-sm font-semibold transition-colors relative
                  ${isActive
                    ? 'text-[var(--accent-text)] dark:text-[var(--accent-400)] bg-[color-mix(in_srgb,var(--accent-400)_8%,transparent)] shadow-[inset_0_-3px_var(--accent-text)]'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                  }`}
              >
                <AppIcon name={TAB_ICONS[key]} size={18} />
                <span className="hidden lg:inline">{tabLabels[i]}</span>
                <span className="lg:hidden text-xs md:text-sm leading-tight">{shortLabels[i]}</span>
                <span id={`${id}-status-${i}`} hidden>{statusText(status)}</span>
                {status === 'complete' && (
                  <span aria-hidden="true" data-status={status} className="absolute top-1 right-1 md:static text-[var(--accent-text)] text-xs"><AppIcon name="check" size={15} /></span>
                )}
                {status === 'warning' && (
                  <span aria-hidden="true" data-status={status} className="absolute top-1 right-1 md:static text-amber-800 dark:text-amber-300 text-xs"><AppIcon name="alert" size={14} /></span>
                )}
              </button>
            );
          })}
        </div>
        <div
          role="progressbar"
          aria-label={t('setup.progressLabel')}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-0.5 bg-gray-200 dark:bg-gray-800"
        >
          <div
            className="h-full bg-gradient-to-r from-[var(--accent-500)] to-[var(--accent-400)] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
