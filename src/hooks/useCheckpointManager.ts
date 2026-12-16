import { useEffect, useRef, useState } from 'react';
import type { TournamentConfig, Settings, TournamentEvent, TournamentCheckpoint } from '../domain/types';
import { CHECKPOINT_SCHEMA_VERSION, createFullBackup, requestBackupDownload, saveAtomically, saveCheckpoint, isTournamentFinished } from '../domain/logic';

type Mode = 'setup' | 'game' | 'league';

interface UseCheckpointManagerParams {
  tournamentId?: string | undefined;
  mode: Mode;
  config: TournamentConfig;
  settings: Settings;
  currentLevelIndex: number;
  remainingSeconds: number;
  timerStatus: 'stopped' | 'running' | 'paused';
  tournamentEvents: TournamentEvent[];
}

/**
 * Auto-saves tournament checkpoint in game mode.
 *
 * - Debounces saves by 500ms on config/settings changes to avoid blocking during rapid interactions.
 * - Periodic saves every 5s while timer is running (instead of every tick).
 * - Flushes immediately when the page is hidden or closed (tab switch, app switch,
 *   browser close) so a crash or eviction loses at most a few seconds.
 * - `remainingSeconds` is intentionally excluded from the dependency array; the periodic
 *   interval handles timer-progress saves.
 */
export function useCheckpointManager({
  mode,
  tournamentId,
  config,
  settings,
  currentLevelIndex,
  remainingSeconds,
  timerStatus,
  tournamentEvents,
}: UseCheckpointManagerParams) {
  const enabled = mode === 'game' && !isTournamentFinished(config.players);
  const checkpointIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const checkpointDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep refs for values that change frequently so saves always read fresh data
  const latestRef = useRef({ tournamentId, config, settings, currentLevelIndex, remainingSeconds, timerStatus, tournamentEvents });
  useEffect(() => {
    latestRef.current = { tournamentId, config, settings, currentLevelIndex, remainingSeconds, timerStatus, tournamentEvents };
  });

  const buildSnapshotRef = useRef((): TournamentCheckpoint => {
    const l = latestRef.current;
    return {
      version: 1,
      schemaVersion: CHECKPOINT_SCHEMA_VERSION,
      tournamentId: l.tournamentId,
      config: l.config,
      settings: l.settings,
      timer: {
        currentLevelIndex: l.currentLevelIndex,
        remainingSeconds: l.remainingSeconds,
        wasRunning: l.timerStatus === 'running',
      },
      savedAt: new Date().toISOString(),
      events: l.tournamentEvents,
    };
  });

  const [receipt, setReceipt] = useState<{ desk: TournamentConfig['desk']; at: string; failed: boolean }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled || !config.desk) return;
    let active = true;
    const snapshot = buildSnapshotRef.current();
    const update = (failed: boolean) => {
      if (active) setReceipt({ desk: snapshot.config.desk, at: snapshot.savedAt, failed });
    };
    void saveAtomically(() => saveCheckpoint(snapshot)).then(() => update(false), () => update(true));
    return () => { active = false; };
  }, [enabled, config.desk, attempt, timerStatus, tournamentId]);

  // Debounced save on state changes (config, settings, level, events, status)
  useEffect(() => {
    if (!enabled) return;
    if (checkpointDebounceRef.current) clearTimeout(checkpointDebounceRef.current);
    checkpointDebounceRef.current = setTimeout(() => {
      saveCheckpoint(buildSnapshotRef.current());
    }, 500);
    return () => {
      if (checkpointDebounceRef.current) {
        clearTimeout(checkpointDebounceRef.current);
        checkpointDebounceRef.current = null;
      }
    };
  // remainingSeconds intentionally excluded — read via ref to avoid debounce reset on every tick
  }, [enabled, tournamentId, config, settings, currentLevelIndex, tournamentEvents, timerStatus]);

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
    // Run before the director's pagehide handler retires the app and closes storage.
    window.addEventListener('pagehide', flush, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  const current = receipt && receipt.desk === config.desk ? receipt : undefined;
  return { snapshot: enabled ? () => buildSnapshotRef.current() : undefined,
    saved: current && !current.failed ? current.at : '', failed: !!current?.failed,
    retry: () => setAttempt(n => n + 1),
    rescue: () => {
      const backup = createFullBackup(__APP_VERSION__);
      backup.stores.checkpoint = buildSnapshotRef.current();
      requestBackupDownload({ filename: '7mountain-recovery-' + Date.now() + '.json',
        mimeType: 'application/json', content: JSON.stringify(backup) });
    } };
}
