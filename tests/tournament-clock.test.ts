import { act, renderHook } from '@testing-library/react';
import type { Level, TournamentCheckpoint } from '../src/domain/types';
import { defaultConfig, defaultPlayers, defaultSettings, computeLiveRemainingDuration } from '../src/domain/logic';
import { useTimer } from '../src/hooks/useTimer';
import { useTournamentModeTransitions } from '../src/hooks/useTournamentModeTransitions';
import { useGameComputedState } from '../src/hooks/useGameComputedState';
import { useCheckpointManager } from '../src/hooks/useCheckpointManager';

const levels: Level[] = [
  { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
  { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
  { id: '3', type: 'break', durationSeconds: 300 },
  { id: '4', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
];
const settings = { ...defaultSettings(), autoAdvance: true, soundEnabled: false, voiceEnabled: false };
const config = { ...defaultConfig(), players: defaultPlayers(3), levels };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('counts only running time across manual navigation, extensions, corrections and resets', () => {
  const { result } = renderHook(() => useTimer(levels, settings));
  act(() => result.current.start());
  act(() => vi.advanceTimersByTime(5100));
  act(() => result.current.nextLevel());
  act(() => result.current.nextLevel());
  act(() => result.current.extendLevel(600));
  act(() => vi.advanceTimersByTime(1900));
  act(() => result.current.previousLevel());
  act(() => result.current.adjustTime(-60));
  act(() => result.current.setRemainingSeconds(400));
  act(() => vi.advanceTimersByTime(60000));
  expect(result.current.timerState.elapsedSeconds).toBeCloseTo(7);
  act(() => result.current.toggleStartPause());
  act(() => vi.advanceTimersByTime(3456));
  act(() => result.current.resetLevel());
  expect(result.current.timerState.elapsedSeconds).toBeCloseTo(10.456);
  act(() => result.current.restart());
  expect(result.current.timerState.elapsedSeconds).toBe(0);
});

it('keeps a paused clock paused when navigating either way', () => {
  const { result } = renderHook(() => useTimer(levels, settings));
  act(() => result.current.setRemainingSeconds(72));
  act(() => result.current.nextLevel());
  expect(result.current.timerState.status).toBe('paused');
  act(() => result.current.previousLevel());
  expect(result.current.timerState).toMatchObject({ status: 'paused', remainingSeconds: 72 });
});

it('uses actual elapsed time for rebuy deadlines and tournament history after skipping levels', () => {
  const cfg = { ...config, rebuy: { ...config.rebuy, enabled: true, limitType: 'time' as const, timeLimit: 60 } };
  const { result, rerender } = renderHook((elapsedSeconds: number) => useGameComputedState({
    mode: 'game',
    config: { ...cfg, players: cfg.players.map((p, i) => elapsedSeconds < 60 || i === 0
      ? p : { ...p, status: 'eliminated', placement: i + 1 }) },
    timerState: { currentLevelIndex: 3, remainingSeconds: 500, status: elapsedSeconds > 60 ? 'paused' : 'running', elapsedSeconds },
    tournamentEvents: [], t: key => key, lastRebuyLevelIndex: -1, displaySeconds: 500,
  }), { initialProps: 5 });
  expect(result.current.rebuyActive).toBe(true);
  rerender(60);
  expect(result.current.rebuyActive).toBe(false);
  expect(result.current.finishedResult).toBeNull();
  rerender(61);
  expect(result.current.finishedResult?.elapsedSeconds).toBe(61);
});

it('saves the running position and elapsed seconds at the same instant, even between ticks', () => {
  const { result } = renderHook(() => {
    const timer = useTimer(levels, settings);
    const checkpoint = useCheckpointManager({
      mode: 'game', config, settings, timerState: timer.timerState, tournamentEvents: [],
    });
    return { timer, checkpoint };
  });
  act(() => result.current.timer.start());
  act(() => result.current.timer.nextLevel());
  act(() => vi.advanceTimersByTime(1234));
  const snapshot = result.current.checkpoint.snapshot!();
  expect(snapshot.timer.elapsedSeconds).toBeCloseTo(1.234);
  expect(snapshot.timer.remainingSeconds).toBeCloseTo(598.766);
});

it.each([
  [true, true, true, 1, 600, 13, 'paused'],
  [true, false, true, 3, 510, 1003, 'running'],
  [false, false, true, 0, 0, 13, 'paused'],
  [true, false, false, 0, 10, 3, 'paused'],
] as const)('restores a checkpoint with autoAdvance=%s, add-on=%s and continue=%s', (
  autoAdvance, addOn, continueClock, levelIndex, remainingSeconds, elapsedSeconds, status,
) => {
  const checkpoint: TournamentCheckpoint = {
    version: 1, savedAt: new Date(Date.now() - 1_000_000).toISOString(),
    settings: { ...settings, autoAdvance },
    timer: { currentLevelIndex: 0, remainingSeconds: 10, elapsedSeconds: 3, wasRunning: true },
    config: { ...config, rebuy: { ...config.rebuy, enabled: true, limitType: 'levels', levelLimit: 1 },
      addOn: { ...config.addOn, enabled: addOn } },
  };
  const { result } = renderHook(() => {
    const timer = useTimer(levels, settings);
    const transitions = useTournamentModeTransitions({
      state: { config, settings, pendingCheckpoint: checkpoint }, timer, t: key => key,
      setters: {
        setSession: vi.fn(), setConfig: vi.fn(), setSettings: vi.fn(), setMode: vi.fn(), setPendingCheckpoint: vi.fn(),
        setRecentTableMoves: vi.fn(), setCleanView: vi.fn(), setShowPlayerPanel: vi.fn(),
        setShowSidebar: vi.fn(), setShowDealerBadges: vi.fn(), setLastHandActive: vi.fn(), setHandForHandActive: vi.fn(),
        setShowRemoteControl: vi.fn(), setTournamentEvents: vi.fn(),
      },
      callbacks: { closeTVWindow: vi.fn(), resetGameEvents: vi.fn(), resetVoice: vi.fn(), confirmBeforeAction: vi.fn() },
    });
    return { timer, transitions };
  });
  act(() => result.current.transitions.restoreFromCheckpoint(continueClock));
  expect(result.current.timer.timerState).toMatchObject({ currentLevelIndex: levelIndex, remainingSeconds, elapsedSeconds, status });
});

it('uses the old position as a baseline for legacy checkpoints only', () => {
  const { result } = renderHook(() => useTimer(levels, settings));
  act(() => result.current.restoreLevel(2, 100));
  expect(result.current.timerState.elapsedSeconds).toBe(1400);
  act(() => result.current.previousLevel());
  expect(result.current.timerState.elapsedSeconds).toBe(1400);
});

it('keeps the active clock when future blinds and durations change', () => {
  const { result, rerender } = renderHook((schedule: Level[]) => useTimer(schedule, settings), { initialProps: levels });
  act(() => result.current.start());
  act(() => vi.advanceTimersByTime(2500));
  const before = result.current.timerState;
  rerender(levels.map((level, i) => i === 1 ? { ...level, bigBlind: 150, durationSeconds: 480 } : level));
  expect(result.current.timerState).toEqual(before);
  act(() => vi.advanceTimersByTime(1000));
  act(() => result.current.nextLevel());
  expect(result.current.timerState).toMatchObject({ currentLevelIndex: 1, remainingSeconds: 480, elapsedSeconds: 3.5 });
});

it('estimates the end from chips still in play, including chips redistributed after a knockout', () => {
  expect(computeLiveRemainingDuration(levels, 0, 600, 4, 500)).toBe(1200);
  expect(computeLiveRemainingDuration(levels, 0, 600, 2, 1000)).toBe(1200);
  expect(computeLiveRemainingDuration(levels, 0, 600, 18, 500)).toBe(2100);
});

it('keeps a time-based add-on in the level in which the rebuy deadline passed, including after reload', () => {
  const cfg = { ...config, rebuy: { ...config.rebuy, enabled: true, limitType: 'time' as const, timeLimit: 60 },
    addOn: { ...config.addOn, enabled: true } };
  const { result } = renderHook(() => {
    const timer = useTimer(levels, settings);
    const checkpoint = useCheckpointManager({
      mode: 'game', config: cfg, settings, timerState: timer.timerState, tournamentEvents: [],
    });
    const game = useGameComputedState({
      mode: 'game',
      config: cfg, timerState: timer.timerState, tournamentEvents: [], t: key => key, lastRebuyLevelIndex: -1,
      displaySeconds: Math.floor(timer.timerState.remainingSeconds),
    });
    return { timer, checkpoint, game };
  });
  act(() => result.current.timer.start());
  act(() => vi.advanceTimersByTime(62000));
  expect(result.current.game.addOnWindowOpen).toBe(true);
  act(() => result.current.timer.nextLevel());
  expect(result.current.game.addOnWindowOpen).toBe(false);
  act(() => result.current.timer.setRemainingSeconds(400));
  const saved = result.current.checkpoint.snapshot!().timer;
  expect(saved.levelStartSeconds).toBe(62);
  act(() => result.current.timer.restart());
  act(() => result.current.timer.restoreLevel(1, saved.remainingSeconds, levels, saved.elapsedSeconds, saved.levelStartSeconds));
  expect(result.current.game.addOnWindowOpen).toBe(false);
});
