import { BEFORE_DIRECTOR_RETIRE, runDirector } from '../src/domain/directorLock';
import { closeStorageForNavigation, getCached, initStorage, resetStorage, setCached } from '../src/domain/storage';
import { defaultConfig } from '../src/domain/logic';

const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');

function setLocks(value: unknown) {
  Object.defineProperty(navigator, 'locks', { configurable: true, value });
}

function lifecycle() {
  return {
    start: vi.fn(),
    blocked: vi.fn(),
    retire: vi.fn(async () => {}),
    reload: vi.fn(),
  };
}

afterEach(() => {
  window.dispatchEvent(new PageTransitionEvent('pagehide'));
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
});

it('does not initialize a second writer when the director lock is held', async () => {
  const request = vi.fn((_name, _options, acquired) => Promise.resolve(acquired(null)));
  setLocks({ request });
  const app = lifecycle();
  await runDirector(app);
  expect(request).toHaveBeenCalledWith('poker-timer-director', { mode: 'exclusive', ifAvailable: true }, expect.any(Function));
  expect(app.start).not.toHaveBeenCalled();
  expect(app.blocked).toHaveBeenCalledOnce();
});

it('flushes before releasing the lock and fences a back-forward cached director before reloading', async () => {
  await initStorage();
  const app = lifecycle();
  app.retire.mockImplementation(closeStorageForNavigation);
  const release = vi.fn();
  setLocks({
    request: async (_name: string, _options: LockOptions, acquired: (lock: object) => Promise<void>) => {
      await acquired({});
      release();
    },
  });
  const session = runDirector(app);
  expect(app.start).toHaveBeenCalledWith(true);
  window.addEventListener(BEFORE_DIRECTOR_RETIRE, () => {
    setCached('config', { ...defaultConfig(), name: 'Final checkpoint' });
  }, { once: true });
  window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
  expect(release).not.toHaveBeenCalled();
  await session;
  expect(release).toHaveBeenCalledOnce();
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  expect(app.reload).toHaveBeenCalledOnce();
  setCached('config', { ...defaultConfig(), name: 'Stale autosave' });
  expect(getCached('config')?.name).toBe('Final checkpoint');
  await resetStorage();
  await initStorage();
  expect(getCached('config')?.name).toBe('Final checkpoint');
});

it('warns if the browser lacks a lock manager', async () => {
  setLocks(undefined);
  const app = lifecycle();
  await runDirector(app);
  expect(app.start).toHaveBeenCalledWith(false);
});

it('warns if policy prevents using the lock manager', async () => {
  setLocks({ request: () => Promise.reject(new DOMException('Denied', 'SecurityError')) });
  const app = lifecycle();
  await runDirector(app);
  expect(app.start).toHaveBeenCalledWith(false);
});
