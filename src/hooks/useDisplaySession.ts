import { useEffect, useLayoutEffect, useRef } from 'react';
import type { DisplayStatePayload } from '../domain/displayChannel';
import { withDisplayContract } from '../domain/displayChannel';
import type { RemoteHost } from '../domain/remote';

interface UseDisplaySessionOptions {
  hostRef: React.RefObject<RemoteHost | null>;
  enabled: boolean;
  displayCount: number;
  buildFullStatePayload: () => DisplayStatePayload;
  remainingSeconds: number;
  timerStatus: 'stopped' | 'running' | 'paused';
  currentLevelIndex: number;
  showCallTheClock: boolean;
  callTheClockSeconds: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
}

interface UseDisplaySessionReturn {
  displayCount: number;
}

export function useDisplaySession({
  hostRef,
  enabled,
  displayCount,
  buildFullStatePayload,
  remainingSeconds,
  timerStatus,
  currentLevelIndex,
  showCallTheClock,
  callTheClockSeconds,
  soundEnabled,
  voiceEnabled,
}: UseDisplaySessionOptions): UseDisplaySessionReturn {
  // Refs for values that change every tick — excluded from interval deps to avoid teardown
  const remainingRef = useRef(remainingSeconds);
  const statusRef = useRef(timerStatus);
  const levelIndexRef = useRef(currentLevelIndex);
  useEffect(() => { remainingRef.current = remainingSeconds; });
  useEffect(() => { statusRef.current = timerStatus; });
  useEffect(() => { levelIndexRef.current = currentLevelIndex; });

  // Read the latest state at approval, never a cached tick or a previous overlay.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!enabled || !host) return;
    host.setDisplaySnapshot(() => [
      withDisplayContract({ type: 'full-state', payload: buildFullStatePayload() }),
      ...(showCallTheClock ? [withDisplayContract({
        type: 'call-the-clock',
        payload: { durationSeconds: callTheClockSeconds, soundEnabled, voiceEnabled },
      })] : []),
    ]);
    return () => host.setDisplaySnapshot(undefined);
  }, [enabled, hostRef, buildFullStatePayload, showCallTheClock, callTheClockSeconds, soundEnabled, voiceEnabled]);

  useEffect(() => {
    const host = hostRef.current;
    if (!enabled || !host || host.displayCount === 0) return;
    host.sendDisplayState(withDisplayContract({ type: 'full-state', payload: buildFullStatePayload() }));
  }, [enabled, hostRef, buildFullStatePayload]);

  // Timer ticks every 500ms — uses refs to avoid interval teardown on every tick
  useEffect(() => {
    if (!enabled) return;
    const interval = setInterval(() => {
      const host = hostRef.current;
      if (!host || host.displayCount === 0) return;
      host.sendDisplayState(withDisplayContract({
        type: 'timer-tick',
        payload: { remainingSeconds: remainingRef.current, status: statusRef.current, currentLevelIndex: levelIndexRef.current },
      }));
    }, 500);
    return () => clearInterval(interval);
  }, [enabled, hostRef]);

  // Call-the-clock state
  useEffect(() => {
    const host = hostRef.current;
    if (!enabled || !host || host.displayCount === 0) return;
    if (showCallTheClock) {
      host.sendDisplayState(withDisplayContract({
        type: 'call-the-clock',
        payload: { durationSeconds: callTheClockSeconds, soundEnabled, voiceEnabled },
      }));
    } else {
      host.sendDisplayState(withDisplayContract({ type: 'call-the-clock-dismiss' }));
    }
  }, [enabled, hostRef, showCallTheClock, callTheClockSeconds, soundEnabled, voiceEnabled]);

  return { displayCount };
}
