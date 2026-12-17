import { useState, useRef, useCallback, useEffect } from 'react';
import type { Level, TimerState, Settings } from '../domain/types';
import {
  computeRemaining,
  advanceLevel,
  previousLevel as prevLevel,
  resetCurrentLevel,
  restartTournament,
  advanceCarryingOverflow,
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

  // Tick function: compute remaining from wall clock
  const tick = useCallback(() => {
    setTimerState((prev) => {
      if (prev.status !== 'running' || prev.startedAt === null || prev.remainingAtStart === null) {
        return prev;
      }

      const now = Date.now();
      const remaining = computeRemaining(prev.startedAt, prev.remainingAtStart, now);

      // Countdown for last 10 seconds — uses Math.floor to match the
      // displayed time (formatTime also uses Math.floor)
      const displaySec = Math.floor(remaining);
      const isPlayLevel = levels[prev.currentLevelIndex]?.type === 'level';

      if (settings.countdownEnabled) {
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

      if (remaining <= 0) {

        if (settings.autoAdvance) {
          lastCountdownSecRef.current = null;
          levelEndAudioPlayedRef.current = false;
          navHistoryRef.current = [];
          return advanceCarryingOverflow(prev, levels, now, pauseAtLevelIndex);
        }

        return {
          ...prev,
          remainingSeconds: 0,
          status: 'stopped',
          startedAt: null,
          remainingAtStart: null,
        };
      }

      // Only trigger re-render when the displayed second changes (reduces 4x/sec → 1x/sec)
      if (Math.floor(remaining) === Math.floor(prev.remainingSeconds)) return prev;
      return { ...prev, remainingSeconds: remaining };
    });
  }, [levels, settings.autoAdvance, settings.countdownEnabled, settings.soundEnabled, settings.voiceEnabled, pauseAtLevelIndex]);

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

  // Reset timer state when levels change externally (e.g. preset switch)
  // This is a legitimate prop→state sync — setState is needed to reset the timer.
  const prevLevelsRef = useRef(levels);
  useEffect(() => {
    if (levels !== prevLevelsRef.current) {
      prevLevelsRef.current = levels;
      setTimerState(restartTournament(levels));
      // clearTick will happen via the status-based useEffect above
      // since restartTournament returns status='stopped'
    }
  }, [levels]);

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

  const pause = useCallback(() => {
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    setTimerState((prev) => {
      if (prev.status !== 'running' || prev.startedAt === null || prev.remainingAtStart === null) return prev;
      const remaining = computeRemaining(prev.startedAt, prev.remainingAtStart, Date.now());
      return {
        ...prev,
        status: 'paused',
        remainingSeconds: remaining,
        startedAt: null,
        remainingAtStart: null,
      };
    });
  }, []);

  const toggleStartPause = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    setTimerState((prev) => {
      if (prev.status === 'running') {
        // Pause
        lastCountdownSecRef.current = null;
        levelEndAudioPlayedRef.current = false;
        if (prev.startedAt === null || prev.remainingAtStart === null) return prev;
        const remaining = computeRemaining(prev.startedAt, prev.remainingAtStart, Date.now());
        return {
          ...prev,
          status: 'paused',
          remainingSeconds: remaining,
          startedAt: null,
          remainingAtStart: null,
        };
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
  }, []);

  const nextLevel = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    clearTick();
    setTimerState((prev) => {
      // Reset refs inside updater to avoid render-phase mutations
      lastCountdownSecRef.current = null;
      levelEndAudioPlayedRef.current = false;
      const now = Date.now();
      const currentRemaining = prev.status === 'running' && prev.startedAt !== null && prev.remainingAtStart !== null
        ? computeRemaining(prev.startedAt, prev.remainingAtStart, now)
        : prev.remainingSeconds;
      const next = advanceLevel(prev, levels);
      if (next.currentLevelIndex !== prev.currentLevelIndex && currentRemaining > 0) {
        navHistoryRef.current = [
          ...navHistoryRef.current.slice(-19),
          { index: prev.currentLevelIndex, remaining: currentRemaining },
        ];
      }
      if (next.remainingSeconds > 0) {
        return { ...next, status: 'running', startedAt: now, remainingAtStart: next.remainingSeconds };
      }
      return next;
    });
    // Bump epoch so the interval-useEffect re-fires even when status stays 'running'
    setTickEpoch((e) => e + 1);
  }, [levels, clearTick]);

  const previousLevel = useCallback(() => {
    initAudio(); initAudioContext(); initSpeech(); // Unlock AudioContext + Speech from user gesture
    clearTick();
    setTimerState((prev) => {
      // Reset refs inside updater to avoid render-phase mutations
      lastCountdownSecRef.current = null;
      levelEndAudioPlayedRef.current = false;
      const now = Date.now();
      let next = prevLevel(prev, levels);
      const last = navHistoryRef.current[navHistoryRef.current.length - 1];
      if (last && last.index === next.currentLevelIndex) {
        // Came here via "next level" — restore the time that was left.
        navHistoryRef.current = navHistoryRef.current.slice(0, -1);
        next = { ...next, remainingSeconds: last.remaining };
      } else {
        navHistoryRef.current = [];
      }
      if (next.remainingSeconds > 0) {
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
    setTimerState((prev) => resetCurrentLevel(prev, levels));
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
      ...prev,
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

  const restoreLevel = useCallback((levelIndex: number, remaining: number, restoredLevels: Level[] = levels) => {
    // The configuration and the recovered clock are applied together.
    prevLevelsRef.current = restoredLevels;
    clearTick();
    navHistoryRef.current = [];
    lastCountdownSecRef.current = null;
    levelEndAudioPlayedRef.current = false;
    const clamped = Math.max(0, Math.min(levelIndex, restoredLevels.length - 1));
    setTimerState({
      currentLevelIndex: clamped,
      remainingSeconds: Math.max(0, remaining),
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
