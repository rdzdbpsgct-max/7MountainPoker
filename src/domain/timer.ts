import type { Level, TimerState } from './types';

// ---------------------------------------------------------------------------
// Drift-free remaining computation
// ---------------------------------------------------------------------------

/** Computes remaining seconds using wall-clock timestamps for drift-free timing. */
export function computeRemaining(
  startedAt: number,
  remainingAtStart: number,
  now: number,
): number {
  const elapsed = (now - startedAt) / 1000;
  return Math.max(0, remainingAtStart - elapsed);
}

// ---------------------------------------------------------------------------
// Level navigation
// ---------------------------------------------------------------------------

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
    currentLevelIndex: nextIndex,
    remainingSeconds: levels[nextIndex]!.durationSeconds,
    status: 'stopped',
    startedAt: null,
    remainingAtStart: null,
  };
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
    const next = advanceLevel(state, levels);
    if (next.currentLevelIndex <= state.currentLevelIndex) {
      return next; // end of structure
    }
    if (pauseAtLevelIndex !== undefined && next.currentLevelIndex === pauseAtLevelIndex) {
      return { ...next, status: 'paused' };
    }
    const remaining = next.remainingSeconds - (now - levelEnd) / 1000;
    if (remaining > 0) {
      return {
        ...next,
        status: 'running',
        startedAt: levelEnd,
        remainingAtStart: next.remainingSeconds,
        remainingSeconds: remaining,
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
): { levelIndex: number; remainingSeconds: number } {
  const elapsed = Math.max(0, elapsedSeconds);
  if (elapsed < remainingSeconds) {
    return { levelIndex, remainingSeconds: remainingSeconds - elapsed };
  }
  const start: TimerState = {
    currentLevelIndex: levelIndex,
    remainingSeconds,
    status: 'running',
    startedAt: 0,
    remainingAtStart: remainingSeconds,
  };
  const next = advanceCarryingOverflow(start, levels, elapsed * 1000, pauseAtLevelIndex);
  return { levelIndex: next.currentLevelIndex, remainingSeconds: Math.max(0, next.remainingSeconds) };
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
    currentLevelIndex: prevIndex,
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
    remainingSeconds: levels.length > 0 ? levels[0]!.durationSeconds : 0,
    status: 'stopped',
    startedAt: null,
    remainingAtStart: null,
  };
}

// ---------------------------------------------------------------------------
// Elapsed / Estimated remaining
// ---------------------------------------------------------------------------

/** Computes total elapsed tournament time in seconds by summing completed levels plus current level progress. */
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
