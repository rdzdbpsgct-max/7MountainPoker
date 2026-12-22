import { describe, it, expect } from 'vitest';
import type { Level, TimerState } from '../src/domain/types';
import {
  formatTime,
  computeRemaining,
  advanceLevel,
  previousLevel,
  resetCurrentLevel,
  restartTournament,
  computeTournamentElapsedSeconds,
  formatElapsedTime,
  computeEstimatedRemainingSeconds,
} from '../src/domain/logic';

// ---------------------------------------------------------------------------
// formatTime
// ---------------------------------------------------------------------------
describe('formatTime', () => {
  it('formats 61 seconds', () => {
    expect(formatTime(61)).toBe('01:01');
  });

  it('formats 900 seconds (15 min)', () => {
    expect(formatTime(900)).toBe('15:00');
  });

  it('floors fractional seconds', () => {
    expect(formatTime(59.9)).toBe('00:59');
  });
});

// ---------------------------------------------------------------------------
// computeRemaining
// ---------------------------------------------------------------------------
describe('computeRemaining', () => {
  it('computes correctly for 10s elapsed', () => {
    const startedAt = 1000;
    const remainingAtStart = 60;
    const now = 11000; // 10s later
    expect(computeRemaining(startedAt, remainingAtStart, now)).toBe(50);
  });
});

// ---------------------------------------------------------------------------
// advanceLevel
// ---------------------------------------------------------------------------
describe('advanceLevel', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
    { id: '3', type: 'break', durationSeconds: 300, label: 'Break' },
  ];

  it('advances to the next level', () => {
    const state: TimerState = {
      currentLevelIndex: 0,
      remainingSeconds: 0,
      status: 'running',
      startedAt: null,
      remainingAtStart: null,
    };
    const next = advanceLevel(state, levels);
    expect(next.currentLevelIndex).toBe(1);
    expect(next.remainingSeconds).toBe(600);
    expect(next.status).toBe('stopped');
  });

  it('stops at the end of the tournament', () => {
    const state: TimerState = {
      currentLevelIndex: 2,
      remainingSeconds: 0,
      status: 'running',
      startedAt: null,
      remainingAtStart: null,
    };
    const next = advanceLevel(state, levels);
    expect(next.currentLevelIndex).toBe(2);
    expect(next.status).toBe('stopped');
    expect(next.remainingSeconds).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// previousLevel
// ---------------------------------------------------------------------------
describe('previousLevel', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'level', durationSeconds: 900, smallBlind: 50, bigBlind: 100 },
  ];

  it('goes back one level', () => {
    const state: TimerState = {
      currentLevelIndex: 1,
      remainingSeconds: 100,
      status: 'running',
      startedAt: null,
      remainingAtStart: null,
    };
    const prev = previousLevel(state, levels);
    expect(prev.currentLevelIndex).toBe(0);
    expect(prev.remainingSeconds).toBe(600);
    expect(prev.status).toBe('stopped');
  });

  it('stays at 0 when already first', () => {
    const state: TimerState = {
      currentLevelIndex: 0,
      remainingSeconds: 300,
      status: 'paused',
      startedAt: null,
      remainingAtStart: null,
    };
    const prev = previousLevel(state, levels);
    expect(prev.currentLevelIndex).toBe(0);
    expect(prev.remainingSeconds).toBe(600);
  });
});

// ---------------------------------------------------------------------------
// resetCurrentLevel / restartTournament
// ---------------------------------------------------------------------------
describe('resetCurrentLevel', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
  ];

  it('resets time to full duration', () => {
    const state: TimerState = {
      currentLevelIndex: 0,
      remainingSeconds: 100,
      status: 'running',
      startedAt: 1000,
      remainingAtStart: 600,
    };
    const reset = resetCurrentLevel(state, levels);
    expect(reset.remainingSeconds).toBe(600);
    expect(reset.status).toBe('stopped');
    expect(reset.startedAt).toBeNull();
  });
});

describe('resetCurrentLevel with empty levels', () => {
  it('returns stopped state with 0 remaining when levels empty', () => {
    const state: TimerState = {
      currentLevelIndex: 0,
      remainingSeconds: 100,
      status: 'running',
      startedAt: 1000,
      remainingAtStart: 600,
    };
    const reset = resetCurrentLevel(state, []);
    expect(reset.remainingSeconds).toBe(0);
    expect(reset.status).toBe('stopped');
    expect(reset.startedAt).toBeNull();
  });
});

describe('previousLevel with empty levels', () => {
  it('returns stopped state with 0 remaining when levels empty', () => {
    const state: TimerState = {
      currentLevelIndex: 0,
      remainingSeconds: 100,
      status: 'running',
      startedAt: 1000,
      remainingAtStart: 600,
    };
    const result = previousLevel(state, []);
    expect(result.remainingSeconds).toBe(0);
    expect(result.status).toBe('stopped');
  });
});

describe('restartTournament', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'level', durationSeconds: 900, smallBlind: 50, bigBlind: 100 },
  ];

  it('goes back to level 0', () => {
    const fresh = restartTournament(levels);
    expect(fresh.currentLevelIndex).toBe(0);
    expect(fresh.remainingSeconds).toBe(600);
    expect(fresh.status).toBe('stopped');
  });

  it('handles empty levels', () => {
    const fresh = restartTournament([]);
    expect(fresh.remainingSeconds).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// computeTournamentElapsedSeconds
// ---------------------------------------------------------------------------
describe('computeTournamentElapsedSeconds', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'level', durationSeconds: 900, smallBlind: 50, bigBlind: 100 },
    { id: '3', type: 'break', durationSeconds: 300, label: 'Break' },
  ];

  it('returns 0 at the start of the tournament', () => {
    expect(computeTournamentElapsedSeconds(levels, 0, 600)).toBe(0);
  });

  it('computes elapsed including previous levels', () => {
    expect(computeTournamentElapsedSeconds(levels, 2, 200)).toBe(1600);
  });

  it('handles mid-level correctly', () => {
    expect(computeTournamentElapsedSeconds(levels, 1, 500)).toBe(1000);
  });
});

// ─── formatElapsedTime ────────────────────────────────────────────

describe('formatElapsedTime', () => {
  it('formats zero seconds as 0:00:00', () => {
    expect(formatElapsedTime(0)).toBe('0:00:00');
  });

  it('formats seconds under one hour correctly', () => {
    expect(formatElapsedTime(754)).toBe('0:12:34');
  });

  it('formats seconds over one hour correctly', () => {
    expect(formatElapsedTime(5025)).toBe('1:23:45');
  });

  it('clamps negative values to 0:00:00', () => {
    expect(formatElapsedTime(-100)).toBe('0:00:00');
  });
});

// ─── computeEstimatedRemainingSeconds ─────────────────────────────

describe('computeEstimatedRemainingSeconds', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20, ante: 0 },
    { id: '2', type: 'level', durationSeconds: 600, smallBlind: 20, bigBlind: 40, ante: 0 },
    { id: '3', type: 'level', durationSeconds: 600, smallBlind: 30, bigBlind: 60, ante: 0 },
  ];

  it('sums remaining of current level plus all future levels', () => {
    // On first level with 300s remaining + 600 + 600 = 1500
    expect(computeEstimatedRemainingSeconds(levels, 0, 300)).toBe(1500);
  });

  it('returns only remaining seconds on the last level', () => {
    expect(computeEstimatedRemainingSeconds(levels, 2, 120)).toBe(120);
  });

  it('returns 0 for negative remaining on last level', () => {
    expect(computeEstimatedRemainingSeconds(levels, 2, -10)).toBe(0);
  });
});
