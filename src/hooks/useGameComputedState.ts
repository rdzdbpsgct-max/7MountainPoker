import { useEffect, useMemo, useRef, useState } from 'react';
import type { TournamentConfig, TournamentEvent, ChipDenomination } from '../domain/types';
import type { TournamentResult } from '../domain/types';
import {
  isTournamentFinished,
  isRebuyActive,
  isLateRegistrationOpen,
  computeAverageStack,
  scheduleToColorUpMap,
  isBubble,
  isInTheMoney,
  buildTournamentResult,
  loadLeagues,
  playerProfiles,
  computeLiveLeagueStandings,
  loadLeagueScopeGameDays,
  getActiveSeason,
} from '../domain/logic';
import type { ExtendedLeagueStanding } from '../domain/types';
import { collectStartErrors } from '../domain/startValidation';
import type { TranslationKey } from '../i18n';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

interface UseGameComputedStateParams {
  mode: 'setup' | 'game' | 'league';
  tournamentId?: string | undefined;
  config: TournamentConfig;
  timerState: {
    currentLevelIndex: number;
    remainingSeconds: number;
    elapsedSeconds?: number | undefined;
    levelStartSeconds?: number | undefined;
    status: 'stopped' | 'running' | 'paused';
  };
  tournamentEvents: TournamentEvent[];
  t: Translate;
  /** Pre-computed lastRebuyLevelIndex (stays in App.tsx for useTimer dependency) */
  lastRebuyLevelIndex: number;
  displaySeconds: number;
}

export interface GameComputedState {
  displaySeconds: number;
  tournamentElapsed: number;
  rebuyActive: boolean;
  lateRegOpen: boolean;
  currentPlayLevel: number;
  averageStack: number;
  colorUpMap: Map<number, ChipDenomination[]>;
  activePlayerCount: number;
  paidPlaces: number;
  bubbleActive: boolean;
  inTheMoney: boolean;
  isBreak: boolean;
  tournamentFinished: boolean;
  winner: TournamentConfig['players'][number] | null;
  finishedResult: TournamentResult | null;
  startErrors: string[];
  /** League table of the linked league (active season), incl. the running tournament live */
  leagueDisplayData: { name: string; standings: ExtendedLeagueStanding[]; isLive: boolean } | undefined;
  addOnWindowOpen: boolean;
}

export function useGameComputedState({
  mode,
  tournamentId,
  config,
  timerState,
  tournamentEvents,
  t,
  lastRebuyLevelIndex,
  displaySeconds,
}: UseGameComputedStateParams): GameComputedState {
  const tournamentElapsed = Math.floor(timerState.elapsedSeconds ?? 0);

  const rebuyActive = isRebuyActive(
    config.rebuy,
    timerState.currentLevelIndex,
    config.levels,
    tournamentElapsed,
  );

  const lateRegOpen = isLateRegistrationOpen(config, timerState.currentLevelIndex, config.levels);

  const addOnWindowOpen = (() => {
    if (!config.addOn.enabled || !config.rebuy.enabled) return false;
    const idx = timerState.currentLevelIndex;

    if (config.rebuy.limitType === 'levels' && lastRebuyLevelIndex >= 0) {
      // Show at the end of the last rebuy level (timer expired, waiting for advance)
      if (idx === lastRebuyLevelIndex && displaySeconds <= 0) return true;
      // Show during the break after the last rebuy level (if any) + next play level
      const nextIdx = lastRebuyLevelIndex + 1;
      if (nextIdx >= config.levels.length) return false;
      if (config.levels[nextIdx]?.type === 'break') {
        // Show only during the break — not in the level after the break
        return idx === nextIdx;
      }
      // No break — show during the next play level only
      return idx === nextIdx;
    }

    // A resumed or throttled clock may already have passed the entire add-on window.
    return !rebuyActive && (timerState.levelStartSeconds ?? 0) <= config.rebuy.timeLimit;
  })();

  const currentPlayLevel = config.levels
    .slice(0, timerState.currentLevelIndex + 1)
    .filter((l) => l.type === 'level').length;

  const averageStack = computeAverageStack(
    config.players,
    config.startingChips,
    config.rebuy.enabled ? config.rebuy.rebuyChips : 0,
    config.addOn.enabled ? config.addOn.chips : 0,
  );

  const colorUpMap = config.chips.enabled && config.chips.colorUpEnabled && config.chips.colorUpSchedule.length > 0
    ? scheduleToColorUpMap(config.chips.colorUpSchedule, config.chips.denominations)
    : new Map();

  const activePlayerCount = config.players.filter((p) => p.status === 'active').length;

  const paidPlaces = config.payout.entries.length;

  const bubbleActive = isBubble(activePlayerCount, paidPlaces);

  const inTheMoney = isInTheMoney(activePlayerCount, paidPlaces);

  const isBreak = config.levels[timerState.currentLevelIndex]?.type === 'break';

  // Setup drafts can contain old eliminations while the host changes the rules.
  const tournamentFinished = mode === 'game' && isTournamentFinished(config.players);

  const winner = (() => {
    if (!tournamentFinished) return null;
    // Normal win: single active player
    const active = config.players.find((p) => p.status === 'active');
    if (active) return active;
    // Deal case: player with best placement (1)
    return config.players.find((p) => p.placement === 1) ?? null;
  })();

  // Capture snapshot values at the moment the tournament finishes so that the
  // finishedResult memo doesn't recompute on every timer tick.
  const [finishedResult, setFinishedResult] = useState<TournamentResult | null>(null);
  const finishedConfigRef = useRef(config);
  useEffect(() => { finishedConfigRef.current = config; });

  useEffect(() => {
    // useGameEvents pauses at the finish. Wait for its precise clock sample
    // instead of freezing the previous displayed second into the result.
    if (tournamentFinished && !finishedResult && timerState.status !== 'running') {
      const result = buildTournamentResult(finishedConfigRef.current, tournamentElapsed, currentPlayLevel, tournamentEvents);
      if (tournamentId) result.id = tournamentId;
      setFinishedResult(result);
    }
    if (!tournamentFinished && finishedResult) {
      setFinishedResult(null);
    }
  }, [tournamentId, tournamentFinished, finishedResult, timerState.status, tournamentElapsed, currentPlayLevel, tournamentEvents]);

  const startErrors = useMemo(() => collectStartErrors(config, t), [config, t]);

  const leagueDisplayData = (() => {
    if (mode !== 'game' || !config.leagueId) return undefined;
    const leagues = loadLeagues();
    const league = leagues.find((l) => l.id === config.leagueId);
    if (!league) return undefined;
    const season = getActiveSeason(league);
    const profiles = playerProfiles();
    const view = profiles.projection(config.players);
    const { standings, isLive } = computeLiveLeagueStandings(
      view.league(league),
      view.days(loadLeagueScopeGameDays(league)),
      profiles.aliases.size ? { ...config, players: config.players.map(p => ({ ...p, name: view.name(p.name) })) } : config,
      finishedResult?.id ?? null,
    );
    if (standings.length === 0) return undefined;
    return { name: season ? `${league.name} · ${season.name}` : league.name, standings, isLive };
  })();

  return {
    displaySeconds,
    tournamentElapsed,
    rebuyActive,
    lateRegOpen,
    currentPlayLevel,
    averageStack,
    colorUpMap,
    activePlayerCount,
    paidPlaces,
    bubbleActive,
    inTheMoney,
    isBreak,
    tournamentFinished,
    winner,
    finishedResult,
    startErrors,
    leagueDisplayData,
    addOnWindowOpen,
  };
}
