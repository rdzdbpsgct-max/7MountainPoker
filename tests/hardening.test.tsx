import { act, renderHook } from '@testing-library/react';
import type { Level, Settings, TimerState, TournamentResult } from '../src/domain/types';
import { advanceCarryingOverflow, computeResumedPosition } from '../src/domain/timer';
import { useTimer } from '../src/hooks/useTimer';
import { runDirector } from '../src/domain/directorLock';
import { useCheckpointManager } from '../src/hooks/useCheckpointManager';
import { useAppHeaderCallbacks } from '../src/hooks/useAppHeaderCallbacks';
import {
  shouldRemindBackup,
  summarizeBackup,
  markBackupDone,
  snoozeBackupReminder,
  shouldShowBackupReminder,
  getLastBackupAt,
  requestPersistentStorage,
  getStorageStatus,
  formatBytes,
  BACKUP_REMINDER_DAYS,
} from '../src/domain/dataSafety';
import { createFullBackup } from '../src/domain/cloudExport';
import { saveTournamentResult, loadTournamentHistory, MAX_HISTORY } from '../src/domain/historyPersistence';
import { initStorage, resetStorage } from '../src/domain/storage';
import { loadCheckpoint, defaultConfig, getCached, startDesk, defaultPlayers } from '../src/domain/logic';
import { configureAudioSession } from '../src/domain/audioContext';

const DAY = 24 * 60 * 60 * 1000;

const levels: Level[] = [
  { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
  { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
  { id: '3', type: 'break', durationSeconds: 300 },
  { id: '4', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
];

const settings: Settings = {
  soundEnabled: false,
  voiceEnabled: false,
  countdownEnabled: false,
  autoAdvance: true,
  volume: 100,
  callTheClockSeconds: 60,
  accentColor: 'emerald',
  backgroundImage: 'none',
};

function running(levelIndex: number, startedAt: number, remainingAtStart: number): TimerState {
  return { currentLevelIndex: levelIndex, remainingSeconds: remainingAtStart, status: 'running', startedAt, remainingAtStart };
}

// ---------------------------------------------------------------------------
// Timer: overrun carried into the next level(s)
// ---------------------------------------------------------------------------

describe('advanceCarryingOverflow', () => {
  it('starts the next level at the real level end, not at "now"', () => {
    // Level 1 ended at t=600s, tick fires at t=630s (throttled background tab)
    const next = advanceCarryingOverflow(running(0, 0, 600), levels, 630_000);
    expect(next.currentLevelIndex).toBe(1);
    expect(next.status).toBe('running');
    expect(next.startedAt).toBe(600_000);
    expect(next.remainingSeconds).toBeCloseTo(570, 5);
  });

  it('skips several levels when the tab slept longer than a level', () => {
    // 600 (L1) + 600 (L2) + 300 (break) = 1500s; wake up at 1600s → 100s into L4
    const next = advanceCarryingOverflow(running(0, 0, 600), levels, 1_600_000);
    expect(next.currentLevelIndex).toBe(3);
    expect(next.remainingSeconds).toBeCloseTo(500, 5);
    expect(next.startedAt).toBe(1_500_000);
  });

  it('stops at the end of the structure', () => {
    const next = advanceCarryingOverflow(running(3, 0, 600), levels, 700_000);
    expect(next.status).toBe('stopped');
    expect(next.remainingSeconds).toBe(0);
  });

  it('pauses at the add-on level instead of running through it', () => {
    const next = advanceCarryingOverflow(running(0, 0, 600), levels, 700_000, 1);
    expect(next.currentLevelIndex).toBe(1);
    expect(next.status).toBe('paused');
    expect(next.remainingSeconds).toBe(600);
  });
});

describe('computeResumedPosition', () => {
  it('stays in the same level when little time passed', () => {
    expect(computeResumedPosition(levels, 0, 300, 120)).toEqual({
      levelIndex: 0, remainingSeconds: 180, elapsedSeconds: 420, running: true,
    });
  });

  it('walks into later levels when the browser was gone for long', () => {
    const pos = computeResumedPosition(levels, 0, 300, 300 + 600 + 50);
    expect(pos.levelIndex).toBe(2);
    expect(pos.remainingSeconds).toBeCloseTo(250, 5);
  });

  it('ignores negative elapsed time (clock skew)', () => {
    expect(computeResumedPosition(levels, 1, 100, -50)).toEqual({
      levelIndex: 1, remainingSeconds: 100, elapsedSeconds: 1100, running: true,
    });
  });
});

describe('useTimer level navigation', () => {
  it('previousLevel restores the remaining time after an accidental nextLevel', () => {
    const { result } = renderHook(() => useTimer(levels, { ...settings, autoAdvance: false }));
    act(() => { result.current.setRemainingSeconds(123); });
    act(() => { result.current.nextLevel(); });
    expect(result.current.timerState.currentLevelIndex).toBe(1);
    act(() => { result.current.previousLevel(); });
    expect(result.current.timerState.currentLevelIndex).toBe(0);
    expect(Math.round(result.current.timerState.remainingSeconds)).toBe(123);
  });

  it('previousLevel without a preceding nextLevel restarts the level', () => {
    const { result } = renderHook(() => useTimer(levels, { ...settings, autoAdvance: false }));
    act(() => { result.current.restoreLevel(2, 50); });
    act(() => { result.current.previousLevel(); });
    expect(result.current.timerState.currentLevelIndex).toBe(1);
    expect(result.current.timerState.remainingSeconds).toBe(600);
  });
});

// ---------------------------------------------------------------------------
// Data safety
// ---------------------------------------------------------------------------

describe('backup reminder logic', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  const base = { historyCount: 0, gameDayCount: 0, lastBackupAt: null, snoozedUntil: null, now: 100 * DAY };

  it('stays quiet without valuable data', () => {
    expect(shouldRemindBackup({ ...base, historyCount: 2 })).toBe(false);
  });

  it('reminds as soon as a league game day exists and no backup was made', () => {
    expect(shouldRemindBackup({ ...base, gameDayCount: 1 })).toBe(true);
  });

  it('respects a recent real backup and reminds again after the interval', () => {
    const recent = base.now - (BACKUP_REMINDER_DAYS - 1) * DAY;
    const old = base.now - (BACKUP_REMINDER_DAYS + 1) * DAY;
    expect(shouldRemindBackup({ ...base, historyCount: 5, lastBackupAt: recent })).toBe(false);
    expect(shouldRemindBackup({ ...base, historyCount: 5, lastBackupAt: old })).toBe(true);
  });

  it('snooze hides the reminder without counting as a backup', () => {
    const now = Date.now();
    snoozeBackupReminder(now);
    expect(shouldShowBackupReminder(10, 3, now + DAY)).toBe(false);
    expect(getLastBackupAt()).toBeNull();
    expect(shouldShowBackupReminder(10, 3, now + 8 * DAY)).toBe(true);
  });

  it('markBackupDone records the time and clears the snooze', () => {
    snoozeBackupReminder(1000);
    markBackupDone(5000);
    expect(getLastBackupAt()).toBe(5000);
    expect(shouldShowBackupReminder(10, 3, 5000 + DAY)).toBe(false);
  });
});

describe('summarizeBackup', () => {
  beforeEach(async () => { await resetStorage(); await initStorage(); });

  it('counts the entities a backup would restore', () => {
    const backup = createFullBackup('7.4.0');
    (backup.stores as Record<string, unknown>).history = [{ id: 'a' }, { id: 'b' }];
    (backup.stores as Record<string, unknown>).leagues = [{ id: 'l' }];
    (backup.stores as Record<string, unknown>).gameDays = [{ id: 'g1' }, { id: 'g2' }, { id: 'g3' }];
    const s = summarizeBackup(backup);
    expect(s.tournaments).toBe(2);
    expect(s.leagues).toBe(1);
    expect(s.gameDays).toBe(3);
    expect(s.appVersion).toBe('7.4.0');
    expect(s.exportedAt).not.toBeNull();
  });
});

describe('persistent storage', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'storage');
  afterEach(() => {
    if (original) Object.defineProperty(navigator, 'storage', original);
    else delete (navigator as unknown as Record<string, unknown>).storage;
  });

  it('reports unsupported when the Storage API is missing', async () => {
    Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true });
    expect(await requestPersistentStorage()).toBe('unsupported');
    expect((await getStorageStatus()).persist).toBe('unsupported');
  });

  it('requests persistence and reports the result', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'storage', {
      value: { persisted: vi.fn().mockResolvedValue(false), persist, estimate: vi.fn().mockResolvedValue({ usage: 2048, quota: 4096 }) },
      configurable: true,
    });
    expect(await requestPersistentStorage()).toBe('persisted');
    expect(persist).toHaveBeenCalledOnce();
    const status = await getStorageStatus();
    expect(status.usageBytes).toBe(2048);
    expect(status.quotaBytes).toBe(4096);
  });

  it('formats byte sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
    expect(formatBytes(3 * 1024 * 1024, 'de')).toBe('3,0 MB');
  });
});

describe('history retention', () => {
  beforeEach(async () => { await resetStorage(); await initStorage(); });

  function result(i: number): TournamentResult {
    return {
      id: `r${i}`, name: `T${i}`, date: new Date(2026, 0, 1 + i).toISOString(), playerCount: 2, buyIn: 10, prizePool: 20,
      players: [], bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
      addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 60, levelsPlayed: 1,
      events: [{ id: `e${i}`, type: 'level_change', timestamp: '2026-01-01T00:00:00Z', levelIndex: 0 } as never],
    };
  }

  it('never deletes results, only compacts old event logs', () => {
    for (let i = 0; i < MAX_HISTORY + 5; i++) saveTournamentResult(result(i));
    const history = loadTournamentHistory();
    expect(history).toHaveLength(MAX_HISTORY + 5);
    expect(history[0]!.events).toHaveLength(1);
    expect(history[history.length - 1]!.events).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Checkpoint: wasRunning + flush on pagehide
// ---------------------------------------------------------------------------

describe('useCheckpointManager', () => {
  beforeEach(async () => { await resetStorage(); await initStorage(); });

  it('saves a manual time correction while paused without another config change', () => {
    vi.useFakeTimers();
    try {
      const props = { mode: 'game', config: defaultConfig(), settings } as const;
      const events: never[] = [];
      const { rerender } = renderHook((remainingSeconds: number) =>
        useCheckpointManager({ ...props, tournamentEvents: events,
          timerState: { remainingSeconds, currentLevelIndex: 0, status: 'paused', startedAt: null, remainingAtStart: null },
        }), { initialProps: 300 });
      act(() => vi.advanceTimersByTime(600));
      expect(loadCheckpoint()?.timer.remainingSeconds).toBe(300);
      rerender(95);
      act(() => vi.advanceTimersByTime(600));
      expect(loadCheckpoint()?.timer.remainingSeconds).toBe(95);
    } finally { vi.useRealTimers(); }
  });

  it('records an elimination immediately even when the desk and paused timer stay unchanged', () => {
    const config = defaultConfig();
    config.players = defaultPlayers(8);
    config.desk = startDesk('round', config.players);
    const { rerender, unmount } = renderHook((players: typeof config.players) => useCheckpointManager({
      mode: 'game', config: { ...config, players }, settings, tournamentId: 'round', tournamentEvents: [],
      timerState: { remainingSeconds: 359, currentLevelIndex: 1, status: 'paused', startedAt: null, remainingAtStart: null },
    }), { initialProps: config.players });
    rerender(config.players.map((player, index) => index ? player : { ...player, status: 'eliminated', placement: 8 }));
    expect(loadCheckpoint()?.config.players[0]).toMatchObject({ status: 'eliminated', placement: 8 });
    unmount();
  });

  it('does not replace a freshly saved desk snapshot again after 500ms', () => {
    vi.useFakeTimers();
    try {
      const config = defaultConfig();
      config.desk = startDesk('round', config.players);
      const events: never[] = [];
      const { unmount } = renderHook(() => useCheckpointManager({
        mode: 'game', config, settings, tournamentId: 'round', tournamentEvents: events,
        timerState: { remainingSeconds: 42, currentLevelIndex: 0, status: 'paused', startedAt: null, remainingAtStart: null },
      }));
      const snapshot = getCached('checkpoint');
      expect(snapshot?.timer.remainingSeconds).toBe(42);
      act(() => vi.advanceTimersByTime(600));
      expect(getCached('checkpoint')).toBe(snapshot);
      unmount();
    } finally { vi.useRealTimers(); }
  });

  it('flushes a checkpoint with wasRunning when the page is hidden', async () => {
    const session = runDirector({ start: vi.fn(), blocked: vi.fn(), retire: async () => {}, reload: vi.fn() });
    const config = defaultConfig();
    renderHook(() => useCheckpointManager({
      mode: 'game', config, settings, timerState: running(2, Date.now(), 42), tournamentEvents: [],
    }));
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    await session;
    const cp = loadCheckpoint();
    expect(cp).not.toBeNull();
    expect(cp!.timer.currentLevelIndex).toBe(2);
    expect(cp!.timer.remainingSeconds).toBeCloseTo(42, 0);
    expect(cp!.timer.wasRunning).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Header start button never bypasses the validated start
// ---------------------------------------------------------------------------

describe('useAppHeaderCallbacks', () => {
  function setup(mode: 'setup' | 'league') {
    const setMode = vi.fn();
    const startTournament = vi.fn();
    const noop = () => {};
    const modals = {
      setShowTemplates: noop, setShowHistory: noop, setShowHelp: noop, setShowStats: noop,
      setShowInstallGuide: noop, setShowTournamentLog: noop, setShowSeries: noop, setShowShareHub: noop,
      setShowTour: noop, setShowWizard: noop, setShowGameSettings: noop, setShowDataBackup: vi.fn(),
    };
    const { result } = renderHook(() => useAppHeaderCallbacks(
      { mode, setMode, modals, canUseSeries: true, openFeatureGate: noop, openRemoteControl: noop,
        tournamentFinished: false, startTournament },
      { setSettings: noop, handleExitToSetup: noop },
    ));
    return { result, setMode, startTournament, modals };
  }

  it('setup mode: "start game" goes through the validated start path', () => {
    const { result, setMode, startTournament } = setup('setup');
    result.current.onToggleSetupGame();
    expect(startTournament).toHaveBeenCalledOnce();
    expect(setMode).not.toHaveBeenCalled();
  });

  it('league mode: the button returns to setup', () => {
    const { result, setMode, startTournament } = setup('league');
    result.current.onToggleSetupGame();
    expect(setMode).toHaveBeenCalledWith('setup');
    expect(startTournament).not.toHaveBeenCalled();
  });

  it('opens the data backup dialog', () => {
    const { result, modals } = setup('setup');
    result.current.onShowBackup();
    expect(modals.setShowDataBackup).toHaveBeenCalledWith(true);
  });
});

// ---------------------------------------------------------------------------
// iOS audio session
// ---------------------------------------------------------------------------

describe('configureAudioSession', () => {
  it('switches the iOS audio session to playback so the silent switch does not mute announcements', () => {
    const session = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
    configureAudioSession();
    expect(session.type).toBe('playback');
    delete (navigator as unknown as Record<string, unknown>).audioSession;
  });
});

describe('compareVersions', () => {
  it('compares numerically, not lexicographically', async () => {
    const { compareVersions } = await import('../src/domain/whatsNew');
    expect(compareVersions('7.10.0', '7.9.0')).toBeGreaterThan(0);
    expect(compareVersions('6.13.0', '7.3.1')).toBeLessThan(0);
    expect(compareVersions('7.4.0', '7.4.0')).toBe(0);
  });
});
