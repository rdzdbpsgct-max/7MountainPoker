import { useEffect, useState } from 'react';

/** A second tap can land on the next player or the confirmation button. */
export function useEliminationLock(initiallyLocked = false) {
  const [locked, setLocked] = useState(initiallyLocked);
  useEffect(() => {
    if (!locked) return;
    const timeout = window.setTimeout(() => setLocked(false), 600);
    return () => window.clearTimeout(timeout);
  }, [locked]);
  return { locked, lock: () => setLocked(true) };
}
