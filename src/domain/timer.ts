import type { Level, TimerState, TournamentConfig } from './types';

// ---------------------------------------------------------------------------
// Drift-free remaining computation
// ---------------------------------------------------------------------------

/** Computes remaining seconds using wall-clock timestamps for drift-free timing. */
export function computeRemaining(
  startedAt: number,
  remainingAtStart: number,
  now: number,
): number {
  const elapsed = Math.max(0, now - startedAt) / 1000;
  return Math.max(0, remainingAtStart - elapsed);
}

// ---------------------------------------------------------------------------
// Level navigation
// ---------------------------------------------------------------------------

/** A scheduled break already provides time for add-ons. Otherwise pause before the next play level. */
export function rebuyBoundary({ rebuy, addOn, levels }: Pick<TournamentConfig, 'rebuy' | 'addOn' | 'levels'>) {
  let count = 0;
  const lastRebuyLevelIndex = rebuy.enabled && rebuy.limitType === 'levels'
    ? levels.findIndex(l => l.type === 'level' && ++count === rebuy.levelLimit)
    : -1;
  const next = lastRebuyLevelIndex + 1;
  const addOnPauseLevelIndex = addOn.enabled && lastRebuyLevelIndex >= 0 && levels[next]?.type === 'level'
    ? next : undefined;
  return { lastRebuyLevelIndex, addOnPauseLevelIndex };
}

/** Advances to the next level and resets the timer. Returns stopped state if no more levels. */
export function advanceLevel(
  state: TimerState,
  levels: Level[],
): TimerState {
  const nextIndex = state.currentLevelIndex + 1;
  if (nextIndex >= levels.length) {
    return {
      ...state,
      status: 'stopped',
      remainingSeconds: 0,
      startedAt: null,
      remainingAtStart: null,
    };
  }
  return {
    ...state,
    currentLevelIndex: nextIndex,
    levelStartSeconds: state.elapsedSeconds ?? 0,
    remainingSeconds: levels[nextIndex]!.durationSeconds,
    status: 'stopped',
    startedAt: null,
    remainingAtStart: null,
  };
}

// Only clock ticks consume time. Manual changes to remainingSeconds never do.
function withProgress(state: TimerState, remainingSeconds: number): TimerState {
  const consumed = Math.max(0, state.remainingSeconds - remainingSeconds);
  const elapsedSeconds = Math.round(((state.elapsedSeconds ?? 0) + consumed) * 1000) / 1000;
  return { ...state, remainingSeconds, elapsedSeconds };
}

/** Sample a live clock for rendering, user actions, checkpointing or recovery. */
export function timerAt(
  state: TimerState, levels: Level[], now: number, autoAdvance: boolean, pauseAtLevelIndex?: number,
): TimerState {
  if (state.status !== 'running' || state.startedAt === null || state.remainingAtStart === null) return state;
  const remaining = computeRemaining(state.startedAt, state.remainingAtStart, now);
  if (remaining > 0) return withProgress(state, Math.min(state.remainingSeconds, remaining));
  if (autoAdvance) return advanceCarryingOverflow(state, levels, now, pauseAtLevelIndex);
  return { ...withProgress(state, 0), status: 'stopped', startedAt: null, remainingAtStart: null };
}

/**
 * Auto-advance after a level ran out, carrying the overrun into the following
 * level(s). When the tab was throttled or suspended, the tick can fire long
 * after the level ended — the next level then starts at the real level end
 * instead of "now", so the schedule never drifts behind the wall clock.
 */
export function advanceCarryingOverflow(
  prev: TimerState,
  levels: Level[],
  now: number,
  pauseAtLevelIndex?: number,
): TimerState {
  if (prev.startedAt === null || prev.remainingAtStart === null) return prev;
  let levelEnd = prev.startedAt + prev.remainingAtStart * 1000;
  let state: TimerState = prev;
  for (let guard = 0; guard <= levels.length; guard++) {
    const next = advanceLevel(withProgress(state, 0), levels);
    if (next.currentLevelIndex <= state.currentLevelIndex) {
      return next; // end of structure
    }
    if (pauseAtLevelIndex !== undefined && next.currentLevelIndex === pauseAtLevelIndex) {
      return { ...next, status: 'paused' };
    }
    const remaining = next.remainingSeconds - (now - levelEnd) / 1000;
    if (remaining > 0) {
      return {
        ...withProgress(next, remaining),
        status: 'running',
        startedAt: levelEnd,
        remainingAtStart: next.remainingSeconds,
      };
    }
    levelEnd += next.remainingSeconds * 1000;
    state = next;
  }
  return state;
}

/**
 * Where the clock would be now if it had kept running since a checkpoint was
 * saved (e.g. the browser was closed or crashed mid-level). Walks through the
 * following levels; stops at the add-on pause level or the end of the structure.
 */
export function computeResumedPosition(
  levels: Level[],
  levelIndex: number,
  remainingSeconds: number,
  elapsedSeconds: number,
  pauseAtLevelIndex?: number,
  autoAdvance = true,
  savedElapsed = computeTournamentElapsedSeconds(levels, levelIndex, remainingSeconds),
  levelStartSeconds?: number,
) {
  const start: TimerState = {
    currentLevelIndex: levelIndex,
    remainingSeconds,
    elapsedSeconds: savedElapsed,
    levelStartSeconds,
    status: 'running',
    startedAt: 0,
    remainingAtStart: remainingSeconds,
  };
  const next = timerAt(start, levels, Math.max(0, elapsedSeconds) * 1000, autoAdvance, pauseAtLevelIndex);
  return { levelIndex: next.currentLevelIndex, remainingSeconds: next.remainingSeconds,
    elapsedSeconds: next.elapsedSeconds, levelStartSeconds: next.levelStartSeconds, running: next.status === 'running' };
}

/** Moves back to the previous level and resets the timer. Clamps to the first level. */
export function previousLevel(
  state: TimerState,
  levels: Level[],
): TimerState {
  if (levels.length === 0) {
    return { ...state, remainingSeconds: 0, status: 'stopped', startedAt: null, remainingAtStart: null };
  }
  const prevIndex = Math.max(0, state.currentLevelIndex - 1);
  return {
    ...state,
    currentLevelIndex: prevIndex,
    levelStartSeconds: state.elapsedSeconds ?? 0,
    remainingSeconds: levels[prevIndex]!.durationSeconds,
    status: 'stopped',
    startedAt: null,
    remainingAtStart: null,
  };
}

/** Resets the current level's timer back to its full duration without changing the level index. */
export function resetCurrentLevel(
  state: TimerState,
  levels: Level[],
): TimerState {
  if (levels.length === 0) {
    return { ...state, remainingSeconds: 0, status: 'stopped', startedAt: null, remainingAtStart: null };
  }
  const clampedIndex = Math.min(state.currentLevelIndex, levels.length - 1);
  return {
    ...state,
    currentLevelIndex: clampedIndex,
    remainingSeconds: levels[clampedIndex]!.durationSeconds,
    status: 'stopped',
    startedAt: null,
    remainingAtStart: null,
  };
}

/** Returns a fresh TimerState starting at level 0 with the timer stopped. */
export function restartTournament(levels: Level[]): TimerState {
  return {
    currentLevelIndex: 0,
    elapsedSeconds: 0,
    levelStartSeconds: 0,
    remainingSeconds: levels.length > 0 ? levels[0]!.durationSeconds : 0,
    status: 'stopped',
    startedAt: null,
    remainingAtStart: null,
  };
}

// ---------------------------------------------------------------------------
// Elapsed / Estimated remaining
// ---------------------------------------------------------------------------

/** Approximate baseline for legacy checkpoints without a running-time counter. */
export function computeTournamentElapsedSeconds(
  levels: Level[],
  currentLevelIndex: number,
  remainingSeconds: number,
): number {
  let elapsed = 0;
  for (let i = 0; i < currentLevelIndex; i++) {
    elapsed += levels[i]!.durationSeconds;
  }
  if (currentLevelIndex < levels.length) {
    elapsed += levels[currentLevelIndex]!.durationSeconds - remainingSeconds;
  }
  return Math.max(0, elapsed);
}

export function computeEstimatedRemainingSeconds(
  levels: Level[],
  currentLevelIndex: number,
  remainingSeconds: number,
): number {
  let remaining = remainingSeconds;
  for (let i = currentLevelIndex + 1; i < levels.length; i++) {
    remaining += levels[i]!.durationSeconds;
  }
  return Math.max(0, remaining);
}
