import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import type { TournamentConfig, TournamentCheckpoint, Settings } from '../domain/types';
import type { AppFeature } from '../domain/entitlements';
import { useTranslation } from '../i18n';
import { ChevronIcon } from './ChevronIcon';
import { collectStartIssues, type StartIssue } from '../domain/startValidation';
import { SetupTabs } from './SetupTabs';
import { SetupTabBasis } from './SetupTabBasis';
import { SetupTabPlayers } from './SetupTabPlayers';
import { SetupTabStructure } from './SetupTabStructure';
import { SetupTabReview } from './SetupTabReview';

interface Props {
  config: TournamentConfig;
  setConfig: React.Dispatch<React.SetStateAction<TournamentConfig>>;
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  onShowCustomAudio: () => void;
  pendingCheckpoint: TournamentCheckpoint | null;
  onRestoreCheckpoint: (continueClock?: boolean) => void;
  onDismissCheckpoint: () => void;
  onSwitchToGame: (candidate?: TournamentConfig) => void;
  onConfirm: (title: string, message: string, confirmLabel: string, onConfirm: () => void) => void;
  onOpenBackup: () => void;
  canUseMultiTable?: boolean | undefined;
  onOpenFeatureGate?: ((feature: AppFeature) => void) | undefined;
}

export function SetupPage({
  config,
  setConfig,
  settings,
  onSettingsChange,
  onShowCustomAudio,
  pendingCheckpoint,
  onRestoreCheckpoint,
  onDismissCheckpoint,
  onSwitchToGame,
  onConfirm,
  onOpenBackup,
  canUseMultiTable,
  onOpenFeatureGate,
}: Props) {
  const { t } = useTranslation();
  const issues = useMemo(() => collectStartIssues(config, t), [config, t]);
  const startErrors = issues.map(issue => issue.message);
  const nameIssues = new Map<number, string>();
  for (const issue of issues) {
    if (issue.playerIndex !== undefined) nameIssues.set(issue.playerIndex, issue.message);
  }
  const [quick, setQuick] = useState<{ preset: string | null; players: number; league?: string | undefined }>({ preset: null, players: 8 });

  // --- Tab state (persisted in sessionStorage) ---
  const [activeTab, setActiveTab] = useState<number>(() => {
    // Recovery actions live on the first tab, even after starting from review.
    if (pendingCheckpoint) return 0;
    const saved = Number(sessionStorage.getItem('setup-active-tab'));
    return Number.isInteger(saved) && saved >= 0 && saved <= 3 ? saved : 0;
  });

  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');

  useEffect(() => {
    sessionStorage.setItem('setup-active-tab', String(activeTab));
  }, [activeTab]);

  // --- Navigate to tab with slide direction ---
  const activeTabRef = useRef(activeTab);
  const tabContent = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (activeTabRef.current === activeTab) return;
    activeTabRef.current = activeTab;
    const content = tabContent.current;
    if (!content) return;
    content.scrollTop = 0;
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    content.parentElement?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  }, [activeTab]);

  const goToTab = useCallback((newTab: number) => {
    const clamped = Math.max(0, Math.min(3, newTab));
    setSlideDirection(clamped > activeTabRef.current ? 'right' : 'left');
    setActiveTab(clamped);
  }, []);

  const focusIssue = ({ field, playerIndex, payoutTarget }: Omit<StartIssue, 'message'>) => {
    const target = field === 'players' || field === 'tables' ? 1 : field === 'league' || field === 'chips' ? 0 : 2;
    goToTab(target);
    requestAnimationFrame(() => {
      const areaId = field === 'players' ? 'setup-player-count' : field === 'chips' || field === 'league' ? 'setup-basics' : 'setup-' + field;
      const area = document.getElementById(areaId);
      area?.querySelector<HTMLButtonElement>(':scope > button[aria-expanded="false"]')?.click();
      requestAnimationFrame(() => {
        const input = playerIndex !== undefined ? document.getElementById('setup-player-' + playerIndex)
          : field === 'chips' ? document.getElementById('setup-starting-chips')
          : field === 'league' ? document.querySelector<HTMLElement>('#setup-league select')
          : payoutTarget ? document.getElementById(payoutTarget === 'count' ? 'setup-payout-count' : 'setup-payout-value-0')
          : area?.querySelector<HTMLElement>('input:not([type="hidden"]):enabled, select:enabled')
            ?? area?.querySelector<HTMLElement>('button:enabled');
        input?.scrollIntoView({ block: 'center', behavior: 'instant' });
        input?.focus({ preventScroll: true });
      });
    });
  };

  // --- Tab status computation ---
  const tabStatus = useMemo(() => ({
    basis: (config.name || config.buyIn > 0) ? 'complete' as const : 'incomplete' as const,
    players: !issues.some(issue => issue.field === 'players' || issue.field === 'tables') ? 'complete' as const : 'incomplete' as const,
    structure: !issues.some(issue => !['players', 'tables', 'league'].includes(issue.field)) ? 'complete' as const : 'incomplete' as const,
    review: startErrors.length === 0 ? 'complete' as const : 'warning' as const,
  }), [config.name, config.buyIn, issues, startErrors.length]);

  // --- Keyboard: Cmd+1-4 to jump to tab ---
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        goToTab(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goToTab]);

  // --- Swipe detection via pointer events ---
  // Only touch swipes that start on plain content and move clearly sideways switch
  // tabs — never drags on sliders, inputs, buttons or drag-and-drop rows.
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const target = e.target as HTMLElement | null;
    // Portal events bubble through React even though the modal is outside this panel.
    if (!e.currentTarget.contains(target) || e.pointerType === 'mouse' || target?.closest('input, textarea, select, button, a, label, [draggable="true"], [role="slider"], [data-no-swipe]')) {
      pointerStartRef.current = null;
      return;
    }
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  }, []);
  const onPointerUp = useCallback((e: React.PointerEvent) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) {
      goToTab(activeTabRef.current + (dx > 0 ? -1 : 1));
    }
  }, [goToTab]);

  // --- Inline validation error panel (collapsible, visible on non-review tabs) ---
  const [errorsExpanded, setErrorsExpanded] = useState(false);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <h1 className="sr-only">{t('setup.pageTitle')}</h1>
      <SetupTabs
        activeTab={activeTab}
        onTabChange={goToTab}
        tabStatus={tabStatus}
      />

      <div
        className="flex-1 overflow-y-auto"
        ref={tabContent}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div
          id="setup-content"
          key={activeTab}
          className={`max-w-2xl mx-auto p-3 sm:p-6 ${
            slideDirection === 'right' ? 'animate-slide-in-right' : 'animate-slide-in-left'
          }`}
        >
          {activeTab === 0 && (
            <SetupTabBasis
              quick={quick}
              setQuick={setQuick}
              config={config}
              setConfig={setConfig}
              pendingCheckpoint={pendingCheckpoint}
              onRestoreCheckpoint={onRestoreCheckpoint}
              onDismissCheckpoint={onDismissCheckpoint}
              onSwitchToGame={onSwitchToGame}
              onConfirm={onConfirm}
              onFix={focusIssue}
              issues={issues}
              onOpenBackup={onOpenBackup}
            />
          )}
          {activeTab === 1 && (
            <SetupTabPlayers
              nameIssues={nameIssues}
              config={config}
              setConfig={setConfig}
              canUseMultiTable={canUseMultiTable}
              onOpenFeatureGate={onOpenFeatureGate}
              onConfirm={onConfirm}
            />
          )}
          {activeTab === 2 && (
            <SetupTabStructure
              payoutIssues={issues.filter(issue => issue.field === 'payout')}
              config={config}
              setConfig={setConfig}
              canUseMultiTable={canUseMultiTable}
              onOpenFeatureGate={onOpenFeatureGate}
            />
          )}
          {activeTab === 3 && (
            <SetupTabReview
              config={config}
              settings={settings}
              onSettingsChange={onSettingsChange}
              onShowCustomAudio={onShowCustomAudio}
              issues={issues}
              onFix={focusIssue}
              onSwitchToGame={() => onSwitchToGame()}
              onTabChange={goToTab}
            />
          )}
        </div>

        {/* Inline validation errors (shown on tabs 0-2, not on Review which has its own display) */}
        {activeTab > 0 && activeTab < 3 && startErrors.length > 0 && (
          <div className="max-w-2xl mx-auto px-3 sm:px-6 pb-2">
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-500/30 rounded-xl text-sm overflow-hidden">
              <button
                onClick={() => setErrorsExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between px-3 py-2 text-red-700 dark:text-red-400 font-medium hover:bg-red-100/50 dark:hover:bg-red-900/30 transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {t('setup.validationTitle' as Parameters<typeof t>[0])}
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-xs bg-red-200 dark:bg-red-800/50 text-red-700 dark:text-red-300 px-1.5 py-0.5 rounded-full font-semibold">
                    {startErrors.length}
                  </span>
                  <ChevronIcon open={errorsExpanded} className="w-4 h-4 text-red-400 dark:text-red-500" />
                </span>
              </button>
              {errorsExpanded && (
                <ul className="px-3 pb-3 pt-0 space-y-1 text-red-600 dark:text-red-400 animate-fade-in">
                  {startErrors.map((err, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="shrink-0 mt-0.5">{'\u2022'}</span>
                      <span>{err}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Back/Next navigation */}
        {activeTab < 3 && (
          <div className="max-w-2xl mx-auto px-3 sm:px-6 pb-4 flex justify-between items-center">
            {activeTab > 0 ? (
              <button
                onClick={() => goToTab(activeTab - 1)}
                className="min-h-11 px-4 py-2 bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors border border-gray-200 dark:border-gray-700/40"
              >
                {'\u2190'} {t('setup.tabBack' as Parameters<typeof t>[0])}
              </button>
            ) : <div />}
            <button
              onClick={() => goToTab(activeTab + 1)}
              className="min-h-11 px-6 py-2 text-white rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] ml-auto"
              style={{ background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))', boxShadow: '0 4px 6px -1px var(--accent-900)' }}
            >
              {t('setup.tabNext' as Parameters<typeof t>[0])} {'\u2192'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
