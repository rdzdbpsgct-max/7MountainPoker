import { useEffect, useState } from 'react';
import { getSharedAudioContext } from '../domain/audioContext';

/**
 * Reports whether the shared AudioContext is currently unable to play
 * (suspended by autoplay policy, or "interrupted" on iOS after a call / app switch).
 * Polls cheaply every 2 s while `active`.
 */
export function useAudioBlocked(active: boolean): boolean {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!active) return;
    const check = () => {
      const ctx = getSharedAudioContext();
      const state = ctx?.state as string | undefined;
      setBlocked(state === 'suspended' || state === 'interrupted');
    };
    const first = setTimeout(check, 1500);
    const id = setInterval(check, 2000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [active]);

  return active && blocked;
}
