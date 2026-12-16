interface DirectorLifecycle {
  start: (protectedByLock: boolean) => void;
  blocked: () => void;
  retire: () => Promise<void>;
  reload: () => void;
}

// The same origin shares one IndexedDB, even across different installation paths.
const LOCK_NAME = 'poker-timer-director';
export const BEFORE_DIRECTOR_RETIRE = 'poker-timer-before-retire';

export async function runDirector({ start, blocked, retire, reload }: DirectorLifecycle): Promise<void> {
  let retired = false;
  const finished = new Promise<void>(resolve => {
    window.addEventListener('pagehide', event => {
      retired = true;
      if (event.persisted) {
        // A restored document must acquire a new lock and read a fresh cache.
        window.addEventListener('pageshow', reload, { once: true, capture: true });
      }
      // At the window target, native pagehide handlers may run in registration
      // order. Flush synchronously before unmount removes the checkpoint hook.
      window.dispatchEvent(new Event(BEFORE_DIRECTOR_RETIRE));
      resolve(retire());
    }, { once: true });
  });

  let answered = false;
  try {
    if (navigator.locks?.request) {
      await navigator.locks.request(LOCK_NAME, { mode: 'exclusive', ifAvailable: true }, lock => {
        answered = true;
        if (retired) return;
        if (!lock) {
          blocked();
          return;
        }
        start(true);
        // Keep ownership through the final checkpoint and outstanding writes.
        return finished;
      });
      return;
    }
  } catch (error) {
    // Permission errors can disable the API. Never retry a failed app boot unlocked.
    if (answered) throw error;
  }
  if (!retired) start(false);
}
