import { useRefSync } from './useRefSync';
import { useCallback, useState } from 'react';
import type { SetStateAction } from 'react';
import type { Settings, TableMove, TournamentCheckpoint, TournamentConfig, TournamentEvent } from '../domain/types';
import { register, startDesk, prepareField, generateId, clearCheckpoint, computeResumedPosition, rebuyBoundary, freshTournament, loadLeagues, loadAllSeries, sanitizeRecoveredConfig } from '../domain/logic';
import { announceTournamentStart, cancelSpeech, initSpeech } from '../domain/speech';
import { collectStartErrors } from '../domain/startValidation';
import { showToast } from '../domain/toast';
import type { TranslationKey } from '../i18n';

type AppMode = 'setup' | 'game' | 'league';

export interface TimerModeTransitions {
  restart: (levels?: TournamentConfig['levels']) => void;
  resetLevel: () => void;
  restoreLevel: (levelIndex: number, remainingSeconds: number, levels: TournamentConfig['levels'], elapsedSeconds?: number, levelStartSeconds?: number) => void;
  start?: (() => void) | undefined;
}

type ConfirmBeforeAction = (
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void,
) => void;

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Read-only tournament state needed for mode transitions. */
export interface TransitionState {
  config: TournamentConfig;
  settings: Settings;
  pendingCheckpoint: TournamentCheckpoint | null;
  finishPending?: boolean | undefined;
  language?: 'de' | 'en' | undefined;
}

/** All setState dispatchers used during mode transitions. */
export interface TransitionSetters {
  setSession: (session: { id: string; restored: boolean }) => void;
  setConfig: (value: SetStateAction<TournamentConfig>) => void;
  setSettings: (value: SetStateAction<Settings>) => void;
  setMode: (value: SetStateAction<AppMode>) => void;
  setPendingCheckpoint: (value: SetStateAction<TournamentCheckpoint | null>) => void;
  setRecentTableMoves: (value: SetStateAction<TableMove[]>) => void;
  setCleanView: (value: SetStateAction<boolean>) => void;
  setShowPlayerPanel: (value: SetStateAction<boolean>) => void;
  setShowSidebar: (value: SetStateAction<boolean>) => void;
  setShowDealerBadges: (value: SetStateAction<boolean>) => void;
  setLastHandActive: (value: SetStateAction<boolean>) => void;
  setHandForHandActive: (value: SetStateAction<boolean>) => void;
  setShowRemoteControl: (value: boolean) => void;
  setTournamentEvents: (value: SetStateAction<TournamentEvent[]>) => void;
}

/** Side-effect callbacks triggered during mode transitions. */
export interface TransitionCallbacks {
  closeTVWindow: () => void;
  resetGameEvents: () => void;
  resetVoice: () => void;
  confirmBeforeAction: ConfirmBeforeAction;
}

interface UseTournamentModeTransitionsParams {
  state: TransitionState;
  timer: TimerModeTransitions;
  t: Translate;
  setters: TransitionSetters;
  callbacks: TransitionCallbacks;
}

export function useTournamentModeTransitions({
  state,
  timer,
  t,
  setters,
  callbacks,
}: UseTournamentModeTransitionsParams) {
  const { config, settings, pendingCheckpoint, finishPending } = state;
  const {
    setSession,
    setConfig,
    setSettings,
    setMode,
    setPendingCheckpoint,
    setRecentTableMoves,
    setCleanView,
    setShowPlayerPanel,
    setShowSidebar,
    setShowDealerBadges,
    setLastHandActive,
    setHandForHandActive,
    setShowRemoteControl,
    setTournamentEvents,
  } = setters;
  const { closeTVWindow, resetGameEvents, resetVoice, confirmBeforeAction } = callbacks;
  const [showSeatingOverlay, setShowSeatingOverlay] = useState(false);

  const beginTournament = useCallback((candidate: TournamentConfig) => {
    const id = generateId();
    setSession({ id, restored: false });
    // Starting a fresh tournament supersedes any stale recoverable checkpoint.
    clearCheckpoint();
    setPendingCheckpoint(null);

    const current = { ...freshTournament(prepareField(candidate, t)), desk: startDesk(id, []) };
    setConfig(register(current, candidate.waitingNames ?? [], 'waiting'));

    setRecentTableMoves([]);
    setCleanView(false);
    setShowPlayerPanel(true);
    setShowSidebar(true);
    setShowDealerBadges(true);
    setMode('game');
    initSpeech();

    timer.restart(current.levels);
    if (current.tables?.length) {
      setShowSeatingOverlay(true);
      return;
    }

    if (settings.voiceEnabled) {
      announceTournamentStart(t);
    }
  }, [
    setSession,
    setConfig,
    setPendingCheckpoint,
    setRecentTableMoves,
    setCleanView,
    setShowPlayerPanel,
    setShowSidebar,
    setShowDealerBadges,
    setMode,
    timer,
    settings.voiceEnabled,
    t,
  ]);

  const switchToGame = useCallback((candidate: TournamentConfig = config) => {
    const [error] = collectStartErrors(candidate, t);
    if (error) {
      showToast(error);
      return;
    }
    if (pendingCheckpoint) {
      confirmBeforeAction(t('setup.newGameTitle'), t('setup.newGameConfirm'), t('setup.newGameStart'), () => beginTournament(candidate));
      return;
    }
    beginTournament(candidate);
  }, [config, t, pendingCheckpoint, confirmBeforeAction, beginTournament]);

  const handleDismissSeating = useCallback(() => {
    setShowSeatingOverlay(false);
    timer.restart();
    if (settings.voiceEnabled) {
      announceTournamentStart(t);
    }
  }, [timer, settings.voiceEnabled, t]);

  const switchToSetup = useCallback(() => {
    if (finishPending) return;
    cancelSpeech();
    timer.restart();
    setShowSeatingOverlay(false);
    setLastHandActive(false);
    setHandForHandActive(false);
    closeTVWindow();
    setShowRemoteControl(false);
    resetGameEvents();
    resetVoice();
    clearCheckpoint();
    setPendingCheckpoint(null);
    setConfig(freshTournament);
    setMode('setup');
  }, [
    setConfig,
    finishPending,
    timer,
    setLastHandActive,
    setHandForHandActive,
    closeTVWindow,
    setShowRemoteControl,
    resetGameEvents,
    resetVoice,
    setPendingCheckpoint,
    setMode,
  ]);

  const restoreFromCheckpoint = useCallback((continueClock = false) => {
    if (!pendingCheckpoint) return;

    const { config: sanitizedConfig, removedMissingLeagueLink, removedMissingSeriesLink } = sanitizeRecoveredConfig(
      pendingCheckpoint.config,
      loadLeagues(),
      loadAllSeries(),
    );
    if (removedMissingLeagueLink) {
      showToast(t('checkpoint.leagueMissing'));
    }
    if (removedMissingSeriesLink) {
      showToast(t('checkpoint.seriesMissing'));
    }

    const id = pendingCheckpoint.tournamentId ?? generateId();
    setSession({ id, restored: true });
    setConfig({ ...sanitizedConfig, desk: sanitizedConfig.desk ?? startDesk(id, sanitizedConfig.players) });
    setHandForHandActive(!!sanitizedConfig.desk?.hand);
    setSettings(pendingCheckpoint.settings);
    const resumeRunning = continueClock && pendingCheckpoint.timer.wasRunning === true;
    if (resumeRunning) {
      // The clock kept running in the real room while the browser was gone.
      const elapsed = (Date.now() - Date.parse(pendingCheckpoint.savedAt)) / 1000;
      const pos = computeResumedPosition(
        sanitizedConfig.levels,
        pendingCheckpoint.timer.currentLevelIndex,
        pendingCheckpoint.timer.remainingSeconds,
        Number.isFinite(elapsed) ? elapsed : 0,
        rebuyBoundary(sanitizedConfig).addOnPauseLevelIndex,
        pendingCheckpoint.settings.autoAdvance,
        pendingCheckpoint.timer.elapsedSeconds,
        pendingCheckpoint.timer.levelStartSeconds,
      );
      timer.restoreLevel(pos.levelIndex, pos.remainingSeconds, sanitizedConfig.levels, pos.elapsedSeconds, pos.levelStartSeconds);
      if (pos.running) timer.start?.();
    } else {
      timer.restoreLevel(
        pendingCheckpoint.timer.currentLevelIndex,
        pendingCheckpoint.timer.remainingSeconds,
        sanitizedConfig.levels,
        pendingCheckpoint.timer.elapsedSeconds,
        pendingCheckpoint.timer.levelStartSeconds,
      );
    }
    // Restore tournament events from checkpoint (if available)
    if (pendingCheckpoint.events) {
      setTournamentEvents(pendingCheckpoint.events);
    }

    setPendingCheckpoint(null);
    setShowSeatingOverlay(false);
    setCleanView(false);
    setShowPlayerPanel(true);
    setShowSidebar(true);
    setMode('game');
  }, [
    pendingCheckpoint,
    setSession,
    setConfig,
    setHandForHandActive,
    setSettings,
    timer,
    setPendingCheckpoint,
    setTournamentEvents,
    setCleanView,
    setShowPlayerPanel,
    setShowSidebar,
    setMode,
    t,
  ]);

  const dismissCheckpoint = useCallback(() => {
    clearCheckpoint();
    setPendingCheckpoint(null);
  }, [setPendingCheckpoint]);

  const handleResetLevel = useCallback(() => {
    confirmBeforeAction(
      t('confirm.resetLevel.title'),
      t('confirm.resetLevel.message'),
      t('confirm.resetLevel.confirm'),
      timer.resetLevel,
    );
  }, [confirmBeforeAction, t, timer]);

  const currentRows = useRefSync(config.desk?.rows);
  const handleRestart = useCallback(() => {
    if (finishPending) return;
    const rows = config.desk?.rows;
    const warning = rows?.length ? ' ' + t(rows.length === 1 ? 'confirm.restartTournament.single' : 'confirm.restartTournament.bookings', {
      count: rows.length,
      amount: (rows.reduce((sum, row) => sum + row.amount, 0) / 100).toLocaleString(state.language, {
        style: 'currency', currency: config.currency ?? 'EUR',
      }),
    }) : '';
    confirmBeforeAction(
      t('confirm.restartTournament.title'),
      t('confirm.restartTournament.message') + warning,
      t('confirm.restartTournament.confirm'),
      () => {
        if (currentRows.current !== rows) {
          showToast(t('confirm.restartTournament.changed'));
          return;
        }
        const id = generateId();
        setSession({ id, restored: false });
        setTournamentEvents([]);
        clearCheckpoint();
        setPendingCheckpoint(null);
        timer.restart();
        setConfig(prev => ({ ...freshTournament(prev), desk: startDesk(id, []) }));
        setHandForHandActive(false);
        setShowSeatingOverlay(false);
        resetGameEvents();
      },
    );
  }, [
    finishPending, config.desk, config.currency, currentRows, state.language,
    confirmBeforeAction,
    t,
    timer,
    setSession,
    setTournamentEvents,
    setConfig,
    setPendingCheckpoint,
    setHandForHandActive,
    resetGameEvents,
  ]);

  const handleExitToSetup = useCallback(() => {
    confirmBeforeAction(
      t('confirm.exitTournament.title'),
      t('confirm.exitTournament.message'),
      t('confirm.exitTournament.confirm'),
      switchToSetup,
    );
  }, [confirmBeforeAction, t, switchToSetup]);

  return {
    showSeatingOverlay,
    switchToGame,
    handleDismissSeating,
    switchToSetup,
    restoreFromCheckpoint,
    dismissCheckpoint,
    handleResetLevel,
    handleRestart,
    handleExitToSetup,
  };
}
