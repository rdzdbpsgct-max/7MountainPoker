import { memo, useEffect, useRef, useState, useSyncExternalStore, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { AppFeature } from '../domain/entitlements';
import { markFeatureDiscovered } from '../domain/entitlements';
import type { Settings } from '../domain/types';
import { useTranslation } from '../i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeSwitcher } from './ThemeSwitcher';
import { VoiceSwitcher } from './VoiceSwitcher';

type Mode = 'setup' | 'game' | 'league';

// The window can resize between the first render and listener registration.
// useSyncExternalStore rechecks the current width after subscribing.
function headerViewport() {
  const media = window.matchMedia('(max-width: 68rem)');
  return {
    getSnapshot: () => media.matches,
    subscribe(notify: () => void) {
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
  };
}

interface Props {
  mode: Mode;
  onResume?: (() => void) | undefined;
  tournamentName: string;
  clockTime: string;
  settings: Settings;
  onSettingsChange: Dispatch<SetStateAction<Settings>>;
  tournamentFinished: boolean;
  canUseRemoteControl: boolean;
  canUseTVDisplay: boolean;
  canUseLeagueMode: boolean;
  remoteHostConnected: boolean;
  tvWindowActive: boolean;
  isOnline?: boolean | undefined;
  onStartRemoteHost: () => void;
  onToggleTVWindow: () => void;
  onToggleSetupGame: () => void;
  onExitToSetup: () => void;
  onShowTemplates: () => void;
  onToggleLeagueMode: () => void;
  onShowHistory: () => void;
  onShowBackup?: (() => void) | undefined;
  onShowInstallGuide: () => void;
  onShowHelp: () => void;
  onShowLog?: () => void;
  showLogButton?: boolean;
  onOpenFeatureGate: (feature: AppFeature) => void;
  onShowSeries?: () => void;
  onShowShareHub?: () => void;
  onShowStats?: () => void;
  onShowTour?: () => void;
  onShowWizard?: () => void;
  onShowSettings?: (() => void) | undefined;
  /** Opens the live league table (only set when the running tournament belongs to a league) */
  onShowLeagueLive?: (() => void) | undefined;
  displayCount?: number;
}

interface MenuItem {
  key: string;
  label: string;
  icon: string;
  onClick: () => void;
}

/** "More" overflow menu for rarely used header actions (keeps the header usable at 390 px). */
function HeaderMenu({ label, items, preferences }: { label: string; items: MenuItem[]; preferences?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    // WebKit can blur a button on pointer-down without focusing the next button.
    // Wait for a real outside focus target so the pending click still fires.
    const closeOutside = (e: PointerEvent | FocusEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.matches('[role="menuitem"]')) {
        const index = Number(e.target.dataset.index);
        const length = rootRef.current?.querySelectorAll('[role="menuitem"]').length ?? 0;
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? length - 1
          : e.key === 'ArrowDown' ? (index + 1) % length : e.key === 'ArrowUp' ? (index + length - 1) % length : null;
        if (next !== null) {
          e.preventDefault();
          rootRef.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.focus();
        }
      }
      if (e.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        data-testid="header-more"
        data-header-menu
        className="min-h-11 min-w-11 inline-flex items-center justify-center bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg border border-gray-300 dark:border-gray-700/30 text-lg leading-none"
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <div
          className="absolute right-0 top-full mt-1 z-50 w-76 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain py-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700/60 rounded-xl shadow-2xl shadow-gray-400/30 dark:shadow-black/40 animate-scale-in"
        >
          <div role="menu" aria-label={label}>
            {items.map((item, index) => (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                data-index={index}
                data-testid={`header-menu-${item.key}`}
                onClick={() => {
                  rootRef.current?.querySelector('button')?.focus();
                  setOpen(false);
                  item.onClick();
                }}
                className="w-full min-h-11 px-4 py-2 flex items-center gap-3 text-left text-sm text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <span aria-hidden="true" className="w-5 text-center">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>
          {preferences}
        </div>
      )}
    </div>
  );
}

function lockedTitle(featureName: string): string {
  return `${featureName} ${String.fromCodePoint(0x1F512)}`;
}

export const AppHeader = memo(function AppHeader({
  mode,
  tournamentName,
  clockTime,
  settings,
  onSettingsChange,
  tournamentFinished,
  canUseRemoteControl,
  canUseTVDisplay,
  canUseLeagueMode,
  remoteHostConnected,
  tvWindowActive,
  isOnline,
  onStartRemoteHost,
  onToggleTVWindow,
  onToggleSetupGame,
  onResume,
  onExitToSetup,
  onShowTemplates,
  onToggleLeagueMode,
  onShowHistory,
  onShowBackup,
  onShowInstallGuide,
  onShowHelp,
  onShowLog,
  showLogButton,
  onOpenFeatureGate,
  onShowSeries,
  onShowShareHub,
  onShowStats,
  onShowTour,
  onShowWizard,
  onShowSettings,
  onShowLeagueLive,
  displayCount,
}: Props) {
  const { t } = useTranslation();
  const [viewport] = useState(headerViewport);
  const compact = useSyncExternalStore(viewport.subscribe, viewport.getSnapshot);

  const openRemote = () => {
    markFeatureDiscovered('remoteControl');
    if (canUseRemoteControl) onStartRemoteHost();
    else onOpenFeatureGate('remoteControl');
  };
  const toggleTV = () => {
    markFeatureDiscovered('tvDisplay');
    if (canUseTVDisplay) onToggleTVWindow();
    else onOpenFeatureGate('tvDisplay');
  };
  const toggleLeague = () => {
    markFeatureDiscovered('league');
    if (canUseLeagueMode) onToggleLeagueMode();
    else onOpenFeatureGate('league');
  };
  const preferences = <>
    {mode !== 'game' && <ThemeSwitcher />}
    {mode !== 'game' && <LanguageSwitcher />}
    <VoiceSwitcher settings={settings} onChange={onSettingsChange} />
  </>;
  const secondary: MenuItem[] = [];
  if (compact) {
    if (mode === 'game') {
      if (!tournamentFinished) {
        secondary.push({ key: 'tv', label: tvWindowActive ? t('display.tvWindowActive') : t('display.activate'), icon: '📺', onClick: toggleTV });
        secondary.push({ key: 'remote', label: t('remote.openRemote'), icon: '📱', onClick: openRemote });
        if (showLogButton && onShowLog) secondary.push({ key: 'log', label: t('log.title'), icon: '📋', onClick: onShowLog });
      }
      if (onShowLeagueLive) secondary.push({ key: 'league-live', label: t('leagueLive.open'), icon: '🏆', onClick: onShowLeagueLive });
      secondary.push({ key: 'setup', label: t('app.setup'), icon: '', onClick: onExitToSetup });
    } else {
      if (mode === 'setup') secondary.push({ key: 'templates', label: t('app.templates'), icon: '📄', onClick: onShowTemplates });
      secondary.push({ key: 'league', label: t('app.leagues'), icon: '🏆', onClick: toggleLeague });
    }
    if (mode !== 'game' || !tournamentFinished) {
      if (onShowBackup) secondary.push({ key: 'backup', label: t('backup.title'), icon: '💾', onClick: onShowBackup });
    }
    secondary.push({ key: 'help', label: t('help.title'), icon: '?', onClick: onShowHelp });
  }

  return (<>
    <a href="#main-content" className="skip-link">
      {t('accessibility.skipToMain')}
    </a>
    <header className="relative z-40 flex items-center gap-2 justify-between px-3 py-2.5 sm:px-4 sm:py-3 border-b border-gray-300 dark:border-gray-700/30 bg-white/95 dark:bg-gray-900/50 backdrop-blur-sm">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
        <h1 className="text-sm min-[360px]:text-base sm:text-lg font-bold text-gray-900 dark:text-white tracking-tight truncate">
          {compact ? (mode === 'game' && tournamentName ? tournamentName : t('app.title').replace(/[♠♥♦♣]/g, '').trim())
            : mode === 'game' && tournamentName ? `♠ ♥ ${tournamentName} ♦ ♣` : t('app.title')}
        </h1>
        {mode === 'game' && (
          <span className="hidden min-[360px]:inline text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-mono tabular-nums shrink-0">{clockTime}</span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 md:gap-2 justify-end">
        {!compact && preferences}

        {mode === 'game' && !tournamentFinished && onShowShareHub && (
          <button
            onClick={onShowShareHub}
            className="relative min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 border border-gray-300 dark:border-gray-700/60 hover:border-gray-400 dark:hover:border-gray-600 bg-white/80 dark:bg-gray-800/60"
            title={t('shareHub.title')}
            aria-label={t('shareHub.title')}
          >
            {String.fromCodePoint(0x1F4E1)}
              <span className="hidden xl:inline ml-1.5">{t('header.share')}</span>
            {((displayCount ?? 0) > 0 || remoteHostConnected || tvWindowActive) && (
              <span
                className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-gray-800 animate-pulse"
                style={{ backgroundColor: 'var(--accent-500)' }}
              />
            )}
          </button>
        )}

        {!compact && mode === 'game' && !tournamentFinished && (
          <>
            <button
              onClick={openRemote}
              className={`relative min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 border ${
                canUseRemoteControl
                  ? 'bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-600/30'
                  : 'bg-amber-50 dark:bg-amber-900/25 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60'
              }`}
              title={canUseRemoteControl ? t('remote.openRemote') : lockedTitle(t('paywall.feature.remoteControl'))}
              aria-label={canUseRemoteControl ? t('remote.openRemote') : t('paywall.feature.remoteControl')}
            >
              {String.fromCodePoint(0x1F4F1)} {!canUseRemoteControl ? String.fromCodePoint(0x1F512) : ''}
              <span className="hidden xl:inline ml-1.5">{t('remote.openRemote')}</span>
              {canUseRemoteControl && remoteHostConnected && (
                <span
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-gray-800"
                  style={{ backgroundColor: 'var(--accent-500)' }}
                />
              )}
            </button>

            <button
              onClick={toggleTV}
              className={`min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 border ${
                canUseTVDisplay
                  ? (tvWindowActive
                    ? 'text-white shadow-sm'
                    : 'bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-600/30')
                  : 'bg-amber-50 dark:bg-amber-900/25 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60'
              }`}
              style={canUseTVDisplay && tvWindowActive ? { backgroundColor: 'var(--accent-700)', borderColor: 'var(--accent-500)', boxShadow: `0 1px 2px var(--accent-900)` } : undefined}
              title={canUseTVDisplay ? (tvWindowActive ? t('display.tvWindowActive') : t('display.activate')) : lockedTitle(t('paywall.feature.tvDisplay'))}
              aria-label={canUseTVDisplay ? t('display.activate') : t('paywall.feature.tvDisplay')}
            >
              📺 {!canUseTVDisplay ? String.fromCodePoint(0x1F512) : ''}
              <span className="hidden xl:inline ml-1.5">{t('header.tv')}</span>
            </button>

            {showLogButton && onShowLog && (
              <button
                onClick={onShowLog}
                className="min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-600/30 rounded-lg text-sm font-medium transition-all duration-200"
                title={t('log.title' as Parameters<typeof t>[0])}
                aria-label={t('log.title' as Parameters<typeof t>[0])}
              >
                {String.fromCodePoint(0x1F4CB)}
              <span className="hidden xl:inline ml-1.5">{t('log.title')}</span>
              </button>
            )}
          </>
        )}

        {!compact && mode === 'game' && onShowLeagueLive && (
          <button
            onClick={onShowLeagueLive}
            className="min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-600/30 rounded-lg text-sm font-medium transition-all duration-200"
            title={t('leagueLive.open')}
            aria-label={t('leagueLive.open')}
            data-testid="league-live-button"
          >
            🏆
          </button>
        )}

        {mode !== 'game' && (
          <button
            onClick={onResume ?? onToggleSetupGame}
            data-testid={onResume ? 'header-resume' : undefined}
            className={`min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${
              mode === 'league'
                ? 'bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-600/30'
                : 'text-white shadow-md'
            }`}
            style={mode === 'setup' ? { background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))', boxShadow: `0 4px 6px -1px var(--accent-900)` } : undefined}
            title={onResume ? t('checkpoint.restore') : mode === 'setup' ? t('app.startGame') : t('app.setup')}
          >
            {onResume ? t('start.resume') : mode === 'setup' ? t('app.startGame') : t('app.setup')}
          </button>
        )}

        {mode === 'game' && (
          <>
            {onShowSettings && (
              <button
                onClick={onShowSettings}
                className="min-h-11 min-w-11 inline-flex items-center justify-center px-2.5 py-1.5 bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-700/30 rounded-lg text-sm transition-all duration-200"
                title={t('settings.modalTitle')}
                aria-label={t('settings.modalTitle')}
              >
                {String.fromCodePoint(0x2699, 0xFE0F)}
              </button>
            )}
            {!compact && <button
              onClick={onExitToSetup}
              className="min-h-11 min-w-11 inline-flex items-center justify-center px-3 py-1.5 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-600/30 rounded-lg text-sm font-medium transition-all duration-200"
              title={t('app.setup')}
            >
              {t('app.setup')}
            </button>}
          </>
        )}

        {!compact && (mode === 'setup' || mode === 'league') && (
          <>
            {mode === 'setup' && (
              <button
                onClick={onShowTemplates}
                className="min-h-11 min-w-11 inline-flex items-center justify-center px-2.5 sm:px-3 bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg text-xs sm:text-sm transition-all duration-200 border border-gray-300 dark:border-gray-700/30"
                title={t('app.templates')}
                data-tour="templates"
              >
                {t('app.templates')}
              </button>
            )}

            <button
              onClick={toggleLeague}
              className={`min-h-11 min-w-11 inline-flex items-center justify-center px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm transition-all duration-200 border ${
                canUseLeagueMode
                  ? (mode === 'league'
                    ? 'text-white shadow-sm'
                    : 'bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-700/30')
                  : 'bg-amber-50 dark:bg-amber-900/25 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60'
              }`}
              style={canUseLeagueMode && mode === 'league' ? { backgroundColor: 'var(--accent-700)', borderColor: 'var(--accent-500)' } : undefined}
              title={canUseLeagueMode ? t('app.leagues') : lockedTitle(t('paywall.feature.league'))}
              data-tour="leagues"
            >
              {t('app.leagues')} {!canUseLeagueMode ? ` ${String.fromCodePoint(0x1F512)}` : ''}
            </button>

          </>
        )}

        {!compact && onShowBackup && (mode !== 'game' || !tournamentFinished) && (
          <button
            onClick={onShowBackup}
            className="min-h-11 min-w-11 inline-flex items-center justify-center p-1.5 bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg transition-all duration-200 border border-gray-300 dark:border-gray-700/30"
            aria-label={t('backup.title')}
            title={t('backup.title')}
            data-testid="header-backup"
            data-tour="backup"
          >
            <span aria-hidden="true" className="block w-4 h-4 leading-4 text-sm">💾</span>
          </button>
        )}

        {(compact || mode !== 'game') && (
          <HeaderMenu
            label={t('header.more')}
            preferences={compact && (
              <div role="group" aria-label={t('header.audioTheme')} className="flex flex-wrap gap-2 p-2 border-t border-gray-200 dark:border-gray-700">
                {preferences}
              </div>
            )}
            items={mode === 'game' ? secondary : [
              ...secondary,
              ...(mode === 'setup' && onShowSeries ? [{ key: 'series', label: t('app.series'), icon: '🏅', onClick: onShowSeries }] : []),
              { key: 'history', label: t('app.history'), icon: '🗂️', onClick: onShowHistory },
              ...(onShowStats ? [{ key: 'stats', label: t('dashboard.title' as Parameters<typeof t>[0]), icon: '📊', onClick: onShowStats }] : []),
              ...(mode === 'setup' ? [{ key: 'install', label: t('settings.installApp' as Parameters<typeof t>[0]), icon: '⬇️', onClick: onShowInstallGuide }] : []),
              ...(mode === 'setup' && onShowWizard ? [{ key: 'wizard', label: t('wizard.restartWizard' as Parameters<typeof t>[0]), icon: '🧭', onClick: onShowWizard }] : []),
              ...(mode === 'setup' && onShowTour ? [{ key: 'tour', label: t('tour.restartTour' as Parameters<typeof t>[0]), icon: '💡', onClick: onShowTour }] : []),
            ]}
          />
        )}

        {!compact && <button
          onClick={onShowHelp}
          className="min-h-11 min-w-11 inline-flex items-center justify-center p-1.5 bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg transition-all duration-200 border border-gray-300 dark:border-gray-700/30"
          title={t('help.title' as Parameters<typeof t>[0])}
          aria-label={t('help.title' as Parameters<typeof t>[0])}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" strokeLinecap="round" />
            <circle cx="12" cy="17" r="0.5" fill="currentColor" />
          </svg>
        </button>}
      </div>
    </header>
    {isOnline === false && (
      <div className="flex items-center justify-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/30 border-b border-amber-300 dark:border-amber-700/60 text-amber-700 dark:text-amber-300 text-xs font-medium animate-fade-in">
        <span aria-hidden="true">{String.fromCodePoint(0x26A0, 0xFE0F)}</span>
        <span>{t('app.offlineNotice')}</span>
      </div>
    )}
  </>);
});
