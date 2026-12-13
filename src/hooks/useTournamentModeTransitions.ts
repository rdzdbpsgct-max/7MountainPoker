import { useCallback, useState } from 'react';
import type { SetStateAction } from 'react';
import type { Settings, TableMove, TournamentCheckpoint, TournamentConfig, TournamentEvent } from '../domain/types';
import { generateId, clearCheckpoint, computeResumedPosition, distributePlayersToTables, loadLeagues, loadAllSeries, sanitizeRecoveredConfig } from '../domain/logic';
import { announceTournamentStart, cancelSpeech, initSpeech } from '../domain/speech';
import { showToast } from '../domain/toast';
import type { TranslationKey } from '../i18n';

type AppMode = 'setup' | 'game' | 'league';

export interface TimerModeTransitions {
  restart: () => void;
  resetLevel: () => void;
  restoreLevel: (levelIndex: number, remainingSeconds: number, levels: TournamentConfig['levels']) => void;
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
}

/** All setState dispatchers used during mode transitions. */
export interface TransitionSetters {
  setSession: (session: { id: string; restored: boolean }) => void;
  setConfig: (value: SetStateAction<TournamentConfig>) => void;
  setSettings: (value: SetStateAction<Settings>) => void;
  setMode: (value: SetStateAction<AppMode>) => void;
  setPendingCheckpoint: (value: SetStateAction<TournamentCheckpoint | null>) => void;
  setAddOnEndLevelIndex: (value: SetStateAction<number | null>) => void;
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

function resetPlayerForNewTournament(player: TournamentConfig['players'][number]) {
  return {
    id: player.id,
    name: player.name,
    rebuys: 0,
    addOn: false,
    status: 'active' as const,
    placement: null,
    eliminatedBy: null,
    knockouts: 0,
  };
}

export function freshTournament(prev: TournamentConfig): TournamentConfig {
  const resetPlayers = prev.players.filter(p => !p.originalPlayerId).map(resetPlayerForNewTournament);

  let updatedTables = prev.tables;
  if (updatedTables && updatedTables.length > 0) {
    const playerIds = resetPlayers.map((player) => player.id);
    updatedTables = distributePlayersToTables(playerIds, updatedTables);
    updatedTables = updatedTables.map((table) => {
      if (table.status !== 'active') return table;
      const firstOccupiedSeat = table.seats.find((seat) => seat.playerId !== null);
      return { ...table, dealerSeat: firstOccupiedSeat?.seatNumber ?? null };
    });
  }

  return { ...prev, players: resetPlayers, tables: updatedTables };
}

export function useTournamentModeTransitions({
  state,
  timer,
  t,
  setters,
  callbacks,
}: UseTournamentModeTransitionsParams) {
  const { config, settings, pendingCheckpoint } = state;
  const {
    setSession,
    setConfig,
    setSettings,
    setMode,
    setPendingCheckpoint,
    setAddOnEndLevelIndex,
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

  const switchToGame = useCallback(() => {
    setSession({ id: generateId(), restored: false });
    // Starting a fresh tournament supersedes any stale recoverable checkpoint.
    clearCheckpoint();
    setPendingCheckpoint(null);

    setConfig(freshTournament);

    setAddOnEndLevelIndex(null);
    setRecentTableMoves([]);
    setCleanView(false);
    setShowPlayerPanel(true);
    setShowSidebar(true);
    setShowDealerBadges(true);
    setMode('game');
    initSpeech();

    if (config.tables && config.tables.length > 0) {
      setShowSeatingOverlay(true);
      return;
    }

    timer.restart();
    if (settings.voiceEnabled) {
      announceTournamentStart(t);
    }
  }, [
    config.tables,
    setSession,
    setConfig,
    setPendingCheckpoint,
    setAddOnEndLevelIndex,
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

  const handleDismissSeating = useCallback(() => {
    setShowSeatingOverlay(false);
    timer.restart();
    if (settings.voiceEnabled) {
      announceTournamentStart(t);
    }
  }, [timer, settings.voiceEnabled, t]);

  const switchToSetup = useCallback(() => {
    cancelSpeech();
    timer.restart();
    setShowSeatingOverlay(false);
    setAddOnEndLevelIndex(null);
    setLastHandActive(false);
    setHandForHandActive(false);
    closeTVWindow();
    setShowRemoteControl(false);
    resetGameEvents();
    resetVoice();
    clearCheckpoint();
    setPendingCheckpoint(null);
    setMode('setup');
  }, [
    timer,
    setAddOnEndLevelIndex,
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

    setSession({ id: pendingCheckpoint.tournamentId ?? generateId(), restored: true });
    setConfig(sanitizedConfig);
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
      );
      timer.restoreLevel(pos.levelIndex, pos.remainingSeconds, sanitizedConfig.levels);
      if (pos.remainingSeconds > 0) timer.start?.();
    } else {
      timer.restoreLevel(
        pendingCheckpoint.timer.currentLevelIndex,
        pendingCheckpoint.timer.remainingSeconds,
        sanitizedConfig.levels,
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

  const handleRestart = useCallback(() => {
    confirmBeforeAction(
      t('confirm.restartTournament.title'),
      t('confirm.restartTournament.message'),
      t('confirm.restartTournament.confirm'),
      () => {
        setSession({ id: generateId(), restored: false });
        setTournamentEvents([]);
        clearCheckpoint();
        setPendingCheckpoint(null);
        timer.restart();
        setConfig(freshTournament);
        setAddOnEndLevelIndex(null);
        setHandForHandActive(false);
        setShowSeatingOverlay(false);
        resetGameEvents();
      },
    );
  }, [
    confirmBeforeAction,
    t,
    timer,
    setSession,
    setTournamentEvents,
    setConfig,
    setPendingCheckpoint,
    setAddOnEndLevelIndex,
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
