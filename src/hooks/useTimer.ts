import { useState, useRef, useCallback, useEffect } from 'react';
import type { Level, TimerState, Settings } from '../domain/types';
import {
  computeTournamentElapsedSeconds,
  advanceLevel,
  previousLevel as prevLevel,
  resetCurrentLevel,
  restartTournament,
  timerAt,
} from '../domain/logic';
import { initAudio, playBeep } from '../domain/sounds';
import { initAudioContext } from '../domain/audioPlayer';
import { initSpeech, announceCountdown } from '../domain/speech';

const TICK_INTERVAL_MS = 250;

export function useTimer(levels: Level[], settings: Settings, pauseAtLevelIndex?: number) {
  const [timerState, setTimerState] = useState<TimerState>(() =>
    restartTournament(levels),
  );

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Remaining time of levels left via "next level", so "previous level" can
  // restore it instead of restarting the level (protects against accidental N).
  const navHistoryRef = useRef<Array<{ index: number; remaining: number }>>([]);
  const lastCountdownSecRef = useRef<number | null>(null);
  const levelEndAudioPlayedRef = useRef(false);
  // Epoch counter: bumped when we clearTick + setState to 'running' so the
  // useEffect that starts the interval re-fires even when status stays 'running'.
  const [tickEpoch, setTickEpoch] = useState(0);

  const clearTick = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const sample = useCallback((state: TimerState, now: number) =>
    timerAt(state, levels, now, settings.autoAdvance, pauseAtLevelIndex),
  [levels, settings.autoAdvance, pauseAtLevelIndex]);

  // Tick function: compute remaining from wall clock
  const tick = useCallback(() => {
    setTimerState((prev) => {
      if (prev.status !== 'running' || prev.startedAt === null || prev.remainingAtStart === null) {
        return prev;
      }

      const current = sample(prev, Date.now());
      const ended = current.currentLevelIndex !== prev.currentLevelIndex || current.status !== 'running';
      const remaining = ended ? 0 : current.remainingSeconds;

      // Countdown for last 10 seconds — uses Math.floor to match the
      // displayed time (formatTime also uses Math.floor)
      const displaySec = Math.floor(remaining);
      const isPlayLevel = levels[prev.currentLevelIndex]?.type === 'level';

      if (settings.countdownEnabled && settings.audioCategories?.countdown !== false) {
        if (displaySec <= 10 && displaySec >= 0 && displaySec !== lastCountdownSecRef.current) {
          lastCountdownSecRef.current = displaySec;
          if (displaySec === 0) {
            // Don't announce zero — level end beep handles this (below)
          } else if (settings.voiceEnabled && isPlayLevel && announceCountdown(displaySec)) {
            // Voice countdown (MP3 or speech) — plays for play levels only (not breaks)
          } else if (settings.soundEnabled) {
            // Beep when voice is off or during breaks
            playBeep(displaySec <= 3 ? 880 : 660, 100);
          }
        }
      }

      // Level-end beep: play when display shows 0:00 (not when remaining
      // actually crosses zero — that can be up to 1 second later)
      if (displaySec <= 0 && !levelEndAudioPlayedRef.current) {
        levelEndAudioPlayedRef.current = true;
        if (settings.soundEnabled) playBeep(1000, 500);
      }

      if (ended) {
        lastCountdownSecRef.current = null;
        levelEndAudioPlayedRef.current = false;
        navHistoryRef.current = [];
        return current;
      }

      // Only trigger re-render when the displayed second changes (reduces 4x/sec → 1x/sec)
      if (Math.floor(remaining) === Math.floor(prev.remainingSeconds)) return prev;
      return current;
    });
  }, [levels, sample, settings.countdownEnabled, settings.audioCategories?.countdown, settings.soundEnabled, settings.voiceEnabled]);

  // Start the interval when running. tickEpoch ensures the interval restarts
  // when nextLevel/previousLevel are called while already running (status
  // stays 'running' so without the epoch the effect would not re-fire).
  useEffect(() => {
    if (timerState.status === 'running') {
      clearTick();
      intervalRef.current = setInterval(tick, TICK_INTERVAL_MS);
    } else {
      clearTick();
    }
    return clearTick;
  }, [timerState.status, tick, clearTick, tickEpoch]);

  // Background tabs get throttled (Chrome: once per minute after 5 min hidden,
  // iOS: suspended). Re-sync immediately when the page becomes visible again.
  useEffect(() => {
    if (timerState.status !== 'running') return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [timerState.status, tick]);

  // Future-only edits keep the exact timer, including its wall-clock anchor.
  // A different schedule (e.g. preset switch) still resets the timer.
  const prevLevelsRef = useRef(levels);
  useEffect(() => {
    if (levels !== prevLevelsRef.current) {
      const previous = prevLevelsRef.current;
      prevLevelsRef.current = levels;
      if (previous.length > timerState.currentLevelIndex &&
        previous.slice(0, timerState.currentLevelIndex + 1).every((level, index) => level === levels[index])) return;
      navHistoryRef.current = [];
      setTimerState(restartTournament(levels));
      // clearTick will happen via the status-based useEffect above
      // since restartTournament returns status='stopped'
    }
  }, [levels, timerState.currentLevelIndex]);

  const start = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState((prev) => {
      if (prev.status === 'running') return prev;
      const now = Date.now();
      return {
        ...prev,
        status: 'running',
        startedAt: now,
        remainingAtStart: prev.remainingSeconds,
      };
    });
  }, []);

  const paused = useCallback((prev: TimerState): TimerState => {
    if (prev.status !== 'running') return prev;
    return { ...sample(prev, Date.now()), status: 'paused', startedAt: null, remainingAtStart: null };
  }, [sample]);

  const pause = useCallback(() => {
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState(paused);
  }, [paused]);

  const toggleStartPause = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    setTimerState((prev) => {
      if (prev.status === 'running') {
        // Pause
        lastCountdownSecRef.current = null;
        levelEndAudioPlayedRef.current = false;
        return paused(prev);
      } else {
        // Start / Resume
        if (prev.remainingSeconds <= 0) return prev;
        lastCountdownSecRef.current = null;
        levelEndAudioPlayedRef.current = false;
        const now = Date.now();
        return {
          ...prev,
          status: 'running',
          startedAt: now,
          remainingAtStart: prev.remainingSeconds,
        };
      }
    });
  }, [paused]);

  const nextLevel = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    clearTick();
    setTimerState((prev) => {
      // Reset refs inside updater to avoid render-phase mutations
      lastCountdownSecRef.current = null;
      levelEndAudioPlayedRef.current = false;
      const now = Date.now();
      const current = timerAt(prev, levels, now, false);
      const currentRemaining = current.remainingSeconds;
      const next = advanceLevel(current, levels);
      if (next.currentLevelIndex !== prev.currentLevelIndex && currentRemaining > 0) {
        navHistoryRef.current = [
          ...navHistoryRef.current.slice(-19),
          { index: prev.currentLevelIndex, remaining: currentRemaining },
        ];
      }
      if (next.remainingSeconds > 0) {
        if (prev.status === 'paused' || next.currentLevelIndex === pauseAtLevelIndex) return { ...next, status: 'paused' };
        return { ...next, status: 'running', startedAt: now, remainingAtStart: next.remainingSeconds };
      }
      return next;
    });
    // Bump epoch so the interval-useEffect re-fires even when status stays 'running'
    setTickEpoch((e) => e + 1);
  }, [levels, clearTick, pauseAtLevelIndex]);

  const previousLevel = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    clearTick();
    setTimerState((prev) => {
      // Reset refs inside updater to avoid render-phase mutations
      lastCountdownSecRef.current = null;
      levelEndAudioPlayedRef.current = false;
      const now = Date.now();
      let next = prevLevel(timerAt(prev, levels, now, false), levels);
      const last = navHistoryRef.current[navHistoryRef.current.length - 1];
      if (last && last.index === next.currentLevelIndex) {
        // Came here via "next level" — restore the time that was left.
        navHistoryRef.current = navHistoryRef.current.slice(0, -1);
        next = { ...next, remainingSeconds: last.remaining };
      } else {
        navHistoryRef.current = [];
      }
      if (next.remainingSeconds > 0) {
        if (prev.status === 'paused') return { ...next, status: 'paused' };
        return { ...next, status: 'running', startedAt: now, remainingAtStart: next.remainingSeconds };
      }
      return next;
    });
    // Bump epoch so the interval-useEffect re-fires even when status stays 'running'
    setTickEpoch((e) => e + 1);
  }, [levels, clearTick]);

  const resetLevel = useCallback(() => {
    clearTick();
    navHistoryRef.current = [];
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState((prev) => resetCurrentLevel(timerAt(prev, levels, Date.now(), false), levels));
  }, [levels, clearTick]);

  const restart = useCallback((nextLevels: Level[] = levels) => {
    // The first checkpoint must already match the new schedule.
    prevLevelsRef.current = nextLevels;
    clearTick();
    navHistoryRef.current = [];
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState(restartTournament(nextLevels));
  }, [levels, clearTick]);

  const setRemainingSeconds = useCallback((seconds: number) => {
    clearTick();
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState((prev) => ({
      ...timerAt(prev, levels, Date.now(), false),
      remainingSeconds: Math.max(0, Math.min(seconds, levels[prev.currentLevelIndex]?.durationSeconds ?? 0)),
      status: 'paused' as const,
      startedAt: null,
      remainingAtStart: null,
    }));
  }, [levels, clearTick]);

  const extendLevel = useCallback((additionalSeconds: number) => {
    setTimerState((prev) => {
      if (additionalSeconds <= 0) return prev;
      if (prev.status === 'running' && prev.remainingAtStart !== null) {
        // Running: extend the remaining-at-start so wall-clock computation yields more time
        return {
          ...prev,
          remainingAtStart: prev.remainingAtStart + additionalSeconds,
          remainingSeconds: prev.remainingSeconds + additionalSeconds,
        };
      }
      // Paused or stopped: just add to remainingSeconds
      return {
        ...prev,
        remainingSeconds: prev.remainingSeconds + additionalSeconds,
      };
    });
  }, []);

  /**
   * Fine time correction (e.g. ±60 s) without pausing a running clock.
   * Keeps the remaining time within [1 s, level duration].
   */
  const adjustTime = useCallback((deltaSeconds: number) => {
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState((prev) => {
      const duration = levels[prev.currentLevelIndex]?.durationSeconds ?? 0;
      const target = Math.max(1, Math.min(duration, prev.remainingSeconds + deltaSeconds));
      const delta = target - prev.remainingSeconds;
      if (delta === 0) return prev;
      if (prev.status === 'running' && prev.remainingAtStart !== null) {
        return { ...prev, remainingAtStart: prev.remainingAtStart + delta, remainingSeconds: target };
      }
      return { ...prev, remainingSeconds: target };
    });
  }, [levels]);

  const restoreLevel = useCallback((levelIndex: number, remaining: number, restoredLevels: Level[] = levels, elapsedSeconds?: number, levelStartSeconds?: number) => {
    // The configuration and the recovered clock are applied together.
    prevLevelsRef.current = restoredLevels;
    clearTick();
    navHistoryRef.current = [];
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    const clamped = Math.max(0, Math.min(levelIndex, restoredLevels.length - 1));
    const elapsed = elapsedSeconds ?? computeTournamentElapsedSeconds(restoredLevels, clamped, remaining);
    const spent = Math.max(0, (restoredLevels[clamped]?.durationSeconds ?? 0) - remaining);
    setTimerState({
      currentLevelIndex: clamped,
      remainingSeconds: Math.max(0, remaining),
      elapsedSeconds: elapsed,
      levelStartSeconds: levelStartSeconds ?? Math.max(0, elapsed - spent),
      status: 'paused',
      startedAt: null,
      remainingAtStart: null,
    });
  }, [levels, clearTick]);

  return {
    timerState,
    start,
    pause,
    toggleStartPause,
    nextLevel,
    previousLevel,
    resetLevel,
    restart,
    setRemainingSeconds,
    extendLevel,
    adjustTime,
    restoreLevel,
  };
}
