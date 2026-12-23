import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BEFORE_DIRECTOR_RETIRE } from '../domain/directorLock';
import type { TournamentConfig, Settings, TournamentEvent, TournamentCheckpoint, TimerState } from '../domain/types';
import { CHECKPOINT_SCHEMA_VERSION, createFullBackup, requestBackupDownload, saveAtomically, saveCheckpoint, isTournamentFinished, timerAt, rebuyBoundary } from '../domain/logic';

type Mode = 'setup' | 'game' | 'league';

interface UseCheckpointManagerParams {
  tournamentId?: string | undefined;
  mode: Mode;
  config: TournamentConfig;
  settings: Settings;
  timerState: TimerState;
  tournamentEvents: TournamentEvent[];
}

/**
 * Auto-saves tournament checkpoint in game mode.
 *
 * - Persists changes to players and the desk immediately.
 * - Debounces other config/settings changes by 500ms to avoid blocking during rapid interactions.
 * - Periodic saves every 5s while timer is running (instead of every tick).
 * - Flushes immediately when the page is hidden or closed (tab switch, app switch,
 *   browser close) so a crash or eviction loses at most a few seconds.
 * - Running ticks use the periodic save. Manual changes while paused or stopped
 *   are saved even when the rest of the configuration stays the same.
 */
export function useCheckpointManager({
  mode,
  tournamentId,
  config,
  settings,
  timerState,
  tournamentEvents,
}: UseCheckpointManagerParams) {
  const { currentLevelIndex, remainingSeconds, status: timerStatus } = timerState;
  const enabled = mode === 'game' && !isTournamentFinished(config.players);
  const checkpointIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const manualSeconds = timerStatus === 'running' ? undefined : remainingSeconds;

  // Keep refs for values that change frequently so saves always read fresh data
  const latestRef = useRef({ tournamentId, config, settings, timerState, tournamentEvents, savedImmediately: false });
  useLayoutEffect(() => {
    latestRef.current = { tournamentId, config, settings, timerState, tournamentEvents, savedImmediately: false };
  });

  const buildSnapshotRef = useRef((): TournamentCheckpoint => {
    const l = latestRef.current;
    const now = Date.now();
    const clock = timerAt(l.timerState, l.config.levels, now, l.settings.autoAdvance, rebuyBoundary(l.config).addOnPauseLevelIndex);
    return {
      version: 1,
      schemaVersion: CHECKPOINT_SCHEMA_VERSION,
      tournamentId: l.tournamentId,
      config: l.config,
      settings: l.settings,
      timer: {
        currentLevelIndex: clock.currentLevelIndex,
        remainingSeconds: clock.remainingSeconds,
        elapsedSeconds: clock.elapsedSeconds,
        levelStartSeconds: clock.levelStartSeconds,
        wasRunning: clock.status === 'running',
      },
      savedAt: new Date(now).toISOString(),
      events: l.tournamentEvents,
    };
  });

  const [receipt, setReceipt] = useState<{ desk: TournamentConfig['desk']; players: TournamentConfig['players']; at: string; failed: boolean }>();
  const [attempt, setAttempt] = useState(0);
  // Queue a player change before the browser can paint it or start a reload.
  // A knockout may leave the desk itself unchanged.
  useLayoutEffect(() => {
    if (!enabled || !config.desk) return;
    let active = true;
    // This commit already includes all changes from the current render.
    latestRef.current.savedImmediately = true;
    const snapshot = buildSnapshotRef.current();
    const update = (failed: boolean) => {
      if (active) setReceipt({ desk: snapshot.config.desk, players: snapshot.config.players, at: snapshot.savedAt, failed });
    };
    void saveAtomically(() => saveCheckpoint(snapshot)).then(() => update(false), () => update(true));
    return () => { active = false; };
  }, [enabled, config.desk, config.players, config.levels, attempt, timerStatus, tournamentId]);

  // Other edits share a trailing save.
  useEffect(() => {
    if (!enabled || latestRef.current.savedImmediately) return;
    const timeout = setTimeout(() => saveCheckpoint(buildSnapshotRef.current()), 500);
    return () => clearTimeout(timeout);
  }, [enabled, tournamentId, config, settings, currentLevelIndex, tournamentEvents, timerStatus, manualSeconds]);

  // Periodic save every 5s while timer is running
  useEffect(() => {
    if (!enabled || timerStatus !== 'running') return;
    checkpointIntervalRef.current = setInterval(() => {
      saveCheckpoint(buildSnapshotRef.current());
    }, 5000);
    return () => {
      if (checkpointIntervalRef.current) {
        clearInterval(checkpointIntervalRef.current);
        checkpointIntervalRef.current = null;
      }
    };
  }, [enabled, timerStatus]);

  // Flush when the page goes away (mobile app switch, tab close, crash-prone moments)
  useEffect(() => {
    if (!enabled) return;
    const flush = () => saveCheckpoint(buildSnapshotRef.current());
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener(BEFORE_DIRECTOR_RETIRE, flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener(BEFORE_DIRECTOR_RETIRE, flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  const current = receipt && receipt.desk === config.desk && receipt.players === config.players ? receipt : undefined;
  return { snapshot: enabled ? () => buildSnapshotRef.current() : undefined,
    saved: current && !current.failed ? current.at : '', failed: !!current?.failed,
    // A reload after closing settings must resume the same preferences as the host.
    flushSettings: async () => {
      if (!enabled) return;
      const snapshot = buildSnapshotRef.current();
      try {
        await saveAtomically(() => saveCheckpoint(snapshot));
      } catch {
        setReceipt({ desk: snapshot.config.desk, players: snapshot.config.players, at: snapshot.savedAt, failed: true });
      }
    },
    retry: () => setAttempt(n => n + 1),
    rescue: () => {
      const backup = createFullBackup(__APP_VERSION__);
      backup.stores.checkpoint = buildSnapshotRef.current();
      requestBackupDownload({ filename: '7mountain-recovery-' + Date.now() + '.json',
        mimeType: 'application/json', content: JSON.stringify(backup) });
    } };
}
