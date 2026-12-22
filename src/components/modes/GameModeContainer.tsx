import { lazy, memo, Suspense, useCallback, useMemo } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type {
  ChipDenomination,
  PlayerPayout,
  PotResult,
  Settings,
  Table,
  TableMove,
  TournamentConfig,
} from '../../domain/types';
import type { useTimer } from '../../hooks/useTimer';
import { occupiedTables, readyForNextHand, advanceTableDealer, computeLiveRemainingDuration, formatTime } from '../../domain/logic';
import type { AppFeature } from '../../domain/entitlements';
import { useTranslation } from '../../i18n';
import { SectionErrorBoundary } from '../ErrorBoundary';
import { LoadingFallback } from '../LoadingFallback';

const TimerDisplay = lazy(() => import('../TimerDisplay').then((m) => ({ default: m.TimerDisplay })));
const Controls = lazy(() => import('../Controls').then((m) => ({ default: m.Controls })));
const LevelPreview = lazy(() => import('../LevelPreview').then((m) => ({ default: m.LevelPreview })));
const DirectorPanel = lazy(() => import('../DirectorPanel').then(m => ({ default: m.DirectorPanel })));
const PlayerPanel = lazy(() => import('../PlayerPanel').then((m) => ({ default: m.PlayerPanel })));
const ChipSidebar = lazy(() => import('../ChipSidebar').then((m) => ({ default: m.ChipSidebar })));
const RebuyStatus = lazy(() => import('../RebuyStatus').then((m) => ({ default: m.RebuyStatus })));
const BubbleIndicator = lazy(() => import('../BubbleIndicator').then((m) => ({ default: m.BubbleIndicator })));
const MultiTablePanel = lazy(() => import('../MultiTablePanel').then((m) => ({ default: m.MultiTablePanel })));
const GameInfoBar = lazy(() => import('../GameInfoBar').then((m) => ({ default: m.GameInfoBar })));
const TournamentSidebar = lazy(() => import('../TournamentSidebar').then((m) => ({ default: m.TournamentSidebar })));

type TimerController = ReturnType<typeof useTimer>;

// ─── Grouped Props Interfaces ──────────────────────────────────────────────

/** Undo/Redo state for Controls */
export interface GameModeUndoState {
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  onUndo: () => void;
  onRedo: () => void;
}

/** Computed/derived tournament game state */
export interface GameModeState {
  rebuyActive: boolean;
  addOnWindowOpen: boolean;
  currentPlayLevel: number;
  tournamentElapsed: number;
  averageStack: number;
  bubbleActive: boolean;
  showItmFlash: boolean;
  lastHandActive: boolean;
  handForHandActive: boolean;
  lateRegOpen: boolean;
  colorUpMap: Map<number, ChipDenomination[]>;
  recentTableMoves: TableMove[];
  isBreak: boolean;
}

/** UI visibility toggles */
export interface GameModeUiState {
  cleanView: boolean;
  showPlayerPanel: boolean;
  showSidebar: boolean;
  showDealerBadges: boolean;
  canUseCustomAccent?: boolean | undefined;
  canUseCustomBackground?: boolean | undefined;
  canUseCustomLayout?: boolean | undefined;
}

/** All action callbacks for game mode */
export interface GameModeActions {
  onTogglePlayerPanel: () => void;
  onToggleSidebar: () => void;
  onUpdatePlayerRebuys: (playerId: string, newCount: number) => void;
  onUpdatePlayerAddOn: (playerId: string, hasAddOn: boolean) => void;
  onTogglePlayerPaid?: ((playerId: string, action?: 'clear') => void) | undefined;
  onEliminatePlayer: (playerId: string, eliminatedBy: string | null) => void;
  onReinstatePlayer: (playerId: string) => void;
  onAdvanceDealer: () => void;
  onToggleDealerBadges: () => void;
  onUpdatePlayerStack: (playerId: string, chips: number) => void;
  onInitStacks: () => void;
  onClearStacks: () => void;
  onAddLatePlayer: (name?: string) => void;
  onReEntryPlayer: (playerId: string) => void;
  onSidePotResultChange: (data: { pots: PotResult[]; total: number; payouts?: PlayerPayout[] | undefined } | null) => void;
  onSkipBreak: () => void;
  onExtendBreak: (seconds: number) => void;
  onResetLevel: () => void;
  onRestartTournament: () => void;
  onToggleCleanView: () => void;
  onLastHand: () => void;
  onHandForHand: () => void;
  onNextHand: () => void;
  onShowCallTheClock: () => void;
  onShowPayoutOverlay: () => void;
  onShowIcm: () => void;
  onUpdateTables: (tables: Table[]) => void;
  onTableMoves: (moves: TableMove[]) => void;
  onSettingsChange: Dispatch<SetStateAction<Settings>>;
  onToggleFullscreen: () => void;
  onShowInstallGuide: () => void;
  onExitToSetup: () => void;
  onAcceptDeal: (payouts: Map<string, number>, method: string) => void;
}

// ─── Component Props ────────────────────────────────────────────────────────

interface Props {
  onDeskChange?: (config: TournamentConfig) => void;
  checkpoint?: { saved: string; failed: boolean; retry: () => void; rescue: () => void };
  config: TournamentConfig;
  settings: Settings;
  timer: TimerController;
  state: GameModeState;
  ui: GameModeUiState;
  actions: GameModeActions;
  undo?: GameModeUndoState | undefined;
  canUseSidePot?: boolean | undefined;
  canUseMultiTable?: boolean | undefined;
  onOpenFeatureGate?: ((feature: AppFeature) => void) | undefined;
}

export const GameModeContainer = memo(function GameModeContainer({ checkpoint, onDeskChange, config, settings, timer, state, ui, actions, undo, canUseSidePot, canUseMultiTable, onOpenFeatureGate }: Props) {
  const { t } = useTranslation();
  const { onUpdateTables } = actions;

  const estimatedRemaining = useMemo(
    () => computeLiveRemainingDuration(config.levels, timer.timerState.currentLevelIndex, timer.timerState.remainingSeconds,
      config.players.filter(p => p.status === 'active').length, state.averageStack),
    [config.levels, config.players, state.averageStack, timer.timerState.currentLevelIndex, timer.timerState.remainingSeconds],
  );

  function jumpToPanel(target: 'game-players' | 'game-info' | 'game-timer') {
    if (target === 'game-players' && !ui.showPlayerPanel) actions.onTogglePlayerPanel();
    if (target === 'game-info' && !ui.showSidebar) actions.onToggleSidebar();
    requestAnimationFrame(() => {
      const area = document.getElementById(target);
      area?.scrollIntoView({ block: 'start' });
      const focus = target === 'game-timer' ? area?.querySelector<HTMLElement>('[data-testid="play-pause"]') : area;
      focus?.focus({ preventScroll: true });
    });
  }

  const handleAdvanceTableDealer = useCallback((tableId: string) => {
    const tables = config.tables ?? [];
    const table = tables.find(tbl => tbl.id === tableId);
    if (!table) return;
    const updated = advanceTableDealer(table, config.players);
    onUpdateTables(tables.map(tbl => tbl.id === tableId ? updated : tbl));
  }, [config.tables, config.players, onUpdateTables]);

  return (
    <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
      <div className="flex-1 min-w-0 flex flex-wrap content-start xl:content-stretch xl:flex-nowrap">
        <h1 className="sr-only">{t('game.pageTitle')}</h1>
        {/* Keep the timer and transport first in the reading order. */}
        <div className="flex flex-col w-full min-w-0 xl:flex-1">
          {/* Timer + Controls */}
          <div id="game-timer" className="game-desk flex-1 flex flex-col items-center justify-center p-3 sm:p-6 gap-3 sm:gap-6 relative">
            <TimerDisplay
              timerState={timer.timerState}
              levels={config.levels}
              largeDisplay={settings.largeDisplay}
              countdownEnabled={settings.countdownEnabled}
              onScrub={timer.setRemainingSeconds}
              onScrubEnd={timer.start}
              chipConfig={config.chips}
              cleanView={ui.cleanView}
              colorUpMap={state.colorUpMap}
              anteMode={config.anteMode}
            />
            {config.desk?.hand && onDeskChange && timer.timerState.status !== 'running' && (
              <div className="flex flex-wrap gap-2 items-center justify-center">
                <strong>{t('desk.round')} {config.desk.hand.round}</strong>
                {occupiedTables(config.tables).map(table => {
                  const desk = config.desk!;
                  const hand = desk.hand!;
                  const ready = hand.ready.includes(table.id);
                  return <button key={table.id} className="desk-btn" aria-pressed={ready}
                    onClick={() => onDeskChange({ ...config, desk: { ...desk, hand: { ...hand,
                      ready: ready ? hand.ready.filter(id => id !== table.id) : [...hand.ready, table.id] } } })}>
                    {ready && '✓ '}{table.name} · {t('desk.ready')}
                  </button>;
                })}
              </div>
            )}
            <Controls
              handBlocked={!readyForNextHand(config)}
              shortcutsEnabled={settings.keyboardShortcutsEnabled !== false}
              timerState={timer.timerState}
              onToggleStartPause={timer.toggleStartPause}
              onNext={timer.nextLevel}
              onPrevious={timer.previousLevel}
              isBreak={state.isBreak}
              onSkipBreak={actions.onSkipBreak}
              onExtendBreak={actions.onExtendBreak}
              detailsHidden={ui.cleanView}
              onToggleDetails={actions.onToggleCleanView}
              lastHandActive={state.lastHandActive}
              onLastHand={actions.onLastHand}
              handForHandActive={state.handForHandActive}
              onHandForHand={actions.onHandForHand}
              onNextHand={actions.onNextHand}
              showHandForHand={state.bubbleActive || occupiedTables(config.tables).length > 1}
              callTheClockSeconds={settings.callTheClockSeconds}
              onCallTheClock={actions.onShowCallTheClock}
              canUndo={undo?.canUndo}
              canRedo={undo?.canRedo}
              onUndo={undo?.onUndo}
              onRedo={undo?.onRedo}
              undoLabel={undo?.undoLabel}
              redoLabel={undo?.redoLabel}
              onAdjustTime={timer.adjustTime}
            />
            <BubbleIndicator
              isBubble={state.bubbleActive}
              showItmFlash={state.showItmFlash}
              addOnWindowOpen={state.addOnWindowOpen}
              addOnCost={config.addOn.cost}
              currency={config.currency}
              addOnChips={config.addOn.chips}
              lastHandActive={state.lastHandActive}
              handForHandActive={state.handForHandActive}
            />
            {!ui.cleanView && (
              <RebuyStatus
                active={state.rebuyActive}
                rebuy={config.rebuy}
                currentPlayLevel={state.currentPlayLevel}
                elapsedSeconds={state.tournamentElapsed}
              />
            )}
            <GameInfoBar
              players={config.players}
              buyIn={config.buyIn}
              rebuyConfig={config.rebuy}
              addOnConfig={config.addOn}
              averageStack={state.averageStack}
              tournamentElapsed={state.tournamentElapsed}
              estimatedRemaining={estimatedRemaining}
              currency={config.currency}
              onShowPayoutOverlay={actions.onShowPayoutOverlay}
              prizePoolAdjust={config.payout}
            />
          </div>

          {/* Panel toggles */}
          {!ui.cleanView && <div className="hidden xl:flex justify-center gap-1.5 px-3 pb-2">
            {config.players.length > 0 && (
              <button
                onClick={actions.onTogglePlayerPanel}
                aria-expanded={ui.showPlayerPanel}
                aria-controls={ui.showPlayerPanel ? 'game-players' : undefined}
                title={ui.showPlayerPanel ? t('app.hidePlayers') : t('app.showPlayers')}
                className={`min-h-11 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border ${
                  ui.showPlayerPanel
                    ? 'text-white shadow-sm'
                    : 'bg-white/60 dark:bg-gray-800/60 text-gray-600 dark:text-gray-400 border-gray-200/60 dark:border-gray-700/30'
                }`}
                style={ui.showPlayerPanel ? { backgroundColor: 'var(--accent-700)', borderColor: 'var(--accent-700)' } : undefined}
              >
                {t('app.players')}
              </button>
            )}
            <button
              onClick={actions.onToggleSidebar}
              aria-expanded={ui.showSidebar}
              aria-controls={ui.showSidebar ? 'game-info' : undefined}
              title={ui.showSidebar ? t('app.hideSidebar') : t('app.showSidebar')}
              className={`min-h-11 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border ${
                ui.showSidebar
                  ? 'text-white shadow-sm'
                  : 'bg-white/60 dark:bg-gray-800/60 text-gray-600 dark:text-gray-400 border-gray-200/60 dark:border-gray-700/30'
              }`}
              style={ui.showSidebar ? { backgroundColor: 'var(--accent-700)', borderColor: 'var(--accent-700)' } : undefined}
            >
              {t('app.sidebar')}
            </button>
          </div>}
        </div>

        {!ui.cleanView && (
          <nav aria-label={t('game.navigation')} className="sticky top-0 z-20 w-full flex justify-center items-center gap-1 px-1 sm:px-2 py-1 bg-white dark:bg-gray-900 border-y border-gray-200 dark:border-gray-700 xl:hidden">
            <button type="button" className="min-h-11 px-2 text-sm font-bold tabular-nums text-[var(--accent-text)]" onClick={() => jumpToPanel('game-timer')}>
              <span aria-hidden="true">↑ </span><span className="sr-only">{t('game.backClock')} </span>{formatTime(timer.timerState.remainingSeconds)}
            </button>
            <button type="button" className="desk-btn shrink-0 text-sm" aria-label={t('home.clock')}
              aria-pressed={timer.timerState.status === 'running'} data-testid="mobile-clock"
              disabled={timer.timerState.status !== 'running' && !readyForNextHand(config)}
              onClick={timer.toggleStartPause}>{timer.timerState.status === 'running' ? 'Ⅱ' : '▶'}</button>
            {config.players.length > 0 && (
              <button type="button" className="min-h-11 min-w-11 px-1.5 sm:px-3 rounded-lg text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100" onClick={() => jumpToPanel('game-players')}>
                {t('app.players')}
              </button>
            )}
            <button type="button" className="min-h-11 min-w-11 px-1.5 sm:px-3 rounded-lg text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100" onClick={() => jumpToPanel('game-info')}>
              {t('game.info')}
            </button>
          </nav>
        )}

        {/* Player Panel (LEFT) — hidden when details hidden */}
        {!ui.cleanView && ui.showPlayerPanel && config.players.length > 0 && (
          <aside
            id="game-players"
            aria-label={t('app.players')}
            tabIndex={0}
            className="scroll-mt-14 w-full min-w-0 md:flex-1 xl:flex-none xl:w-72 xl:order-first border-t xl:border-t-0 xl:border-r border-gray-200/80 dark:border-gray-700/20 bg-white/80 dark:bg-gray-900/60 p-3 sm:p-4 xl:overflow-y-auto xl:max-h-[calc(100dvh-5rem)]"
          >
            {config.desk && checkpoint && onDeskChange && <Suspense fallback={null}>
              <DirectorPanel onToggleTimer={timer.toggleStartPause} paused={timer.timerState.status !== 'running'} config={config} index={timer.timerState.currentLevelIndex} checkpoint={checkpoint}
                onChange={onDeskChange} onUpdateTables={onUpdateTables} onTableMoves={actions.onTableMoves} />
            </Suspense>}
            <PlayerPanel
              fieldLimit={config.fieldLimit}
              players={config.players}
              dealerIndex={config.dealerIndex}
              buyIn={config.buyIn}
              payout={config.payout}
              rebuyActive={state.rebuyActive}
              rebuyConfig={config.rebuy}
              addOnConfig={config.addOn}
              addOnWindowOpen={state.addOnWindowOpen}
              bountyConfig={config.bounty}
              averageStack={state.averageStack}
              onUpdateRebuys={actions.onUpdatePlayerRebuys}
              onUpdateAddOn={actions.onUpdatePlayerAddOn}
              onTogglePaid={actions.onTogglePlayerPaid}
              onEliminatePlayer={actions.onEliminatePlayer}
              onReinstatePlayer={actions.onReinstatePlayer}
              onAdvanceDealer={actions.onAdvanceDealer}
              showDealerBadges={ui.showDealerBadges}
              onToggleDealerBadges={actions.onToggleDealerBadges}
              onUpdateStack={actions.onUpdatePlayerStack}
              onInitStacks={actions.onInitStacks}
              onClearStacks={actions.onClearStacks}
              lateRegOpen={state.lateRegOpen}
              onAddLatePlayer={actions.onAddLatePlayer}
              onReEntryPlayer={actions.onReEntryPlayer}
              tables={config.tables}
              onSidePotResultChange={actions.onSidePotResultChange}
              onShowPayoutOverlay={actions.onShowPayoutOverlay}
              currency={config.currency}
              canUseSidePot={canUseSidePot}
              onOpenFeatureGate={onOpenFeatureGate}
              onAcceptDeal={actions.onAcceptDeal}
            />
          </aside>
        )}

        {/* Sidebar (RIGHT) — hidden when details hidden */}
        {!ui.cleanView && ui.showSidebar && (
          <aside
            id="game-info"
            aria-label={t('app.sidebar')}
            tabIndex={0}
            className="scroll-mt-14 w-full min-w-0 md:flex-1 xl:flex-none xl:w-72 border-t xl:border-t-0 md:border-l border-gray-200/80 dark:border-gray-700/20 bg-white/80 dark:bg-gray-900/60 p-3 sm:p-4 space-y-4 sm:space-y-5 overflow-y-auto max-h-[75dvh] xl:max-h-[calc(100dvh-5rem)]"
          >
            <TournamentSidebar
              players={config.players}
              buyIn={config.buyIn}
              payout={config.payout}
              rebuyConfig={config.rebuy}
              addOnConfig={config.addOn}
              bountyConfig={config.bounty}
              currency={config.currency}
            />
            <LevelPreview timerState={timer.timerState} levels={config.levels} />
            {config.chips.enabled && (
              <ChipSidebar
                chipConfig={config.chips}
                colorUpMap={state.colorUpMap}
                currentLevelIndex={timer.timerState.currentLevelIndex}
                levels={config.levels}
              />
            )}
            {config.tables && config.tables.length > 0 && canUseMultiTable !== false && (
              <MultiTablePanel
                config={config}
                recentMoves={state.recentTableMoves}
                onUpdateTables={actions.onUpdateTables}
                onTableMoves={actions.onTableMoves}
                onAdvanceTableDealer={handleAdvanceTableDealer}
              />
            )}
          </aside>
        )}
      </div>
    </Suspense></SectionErrorBoundary>
  );
});
