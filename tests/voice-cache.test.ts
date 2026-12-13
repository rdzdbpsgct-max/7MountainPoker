import { parseVoiceCacheIndex, warmVoiceCache, loadVoiceCacheState } from '../src/domain/voiceCache';

describe('voice cache index', () => {
  it('validates file paths and picks the language', () => {
    const idx = parseVoiceCacheIndex(
      { version: 'abc', de: ['levels/level-1.mp3', '../secret.mp3', 'a/../b.mp3', 'a/.hidden.mp3', 'x.wav', 42, 'fixed/start.mp3', 'ante/ante-1.5.mp3'], en: [] },
      'de',
    );
    expect(idx).toEqual({ version: 'abc', files: ['levels/level-1.mp3', 'fixed/start.mp3', 'ante/ante-1.5.mp3'] });
    expect(parseVoiceCacheIndex({ version: 'abc', de: ['a.mp3'] }, 'en')).toBeNull();
    expect(parseVoiceCacheIndex(null, 'de')).toBeNull();
  });
});

describe('warmVoiceCache', () => {
  const store = new Map<string, Response>();
  const fakeCache = {
    match: vi.fn(async (url: string) => store.get(url)),
    put: vi.fn(async (url: string, res: Response) => { store.set(url, res); }),
    delete: vi.fn(async (url: string) => store.delete(url)),
  };
  let storage: Record<string, string>;

  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    storage = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage[k] ?? null,
      setItem: (k: string, v: string) => { storage[k] = v; },
      removeItem: (k: string) => { delete storage[k]; },
    });
    vi.stubGlobal('caches', { open: vi.fn(async () => fakeCache) });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: {} } });
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('audio-index.json')) {
        return new Response(JSON.stringify({ version: 'v1', de: ['a.mp3', 'b/c.mp3'], en: ['d.mp3'] }));
      }
      return new Response('mp3');
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('downloads only the active language and remembers the version', async () => {
    store.set('/audio/de/a.mp3', new Response('old'));
    const result = await warmVoiceCache('de', '/');
    expect(result).toEqual({ cached: 2, total: 2 });
    const fetched = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(fetched).toContain('/audio/de/b/c.mp3');
    expect(fetched).not.toContain('/audio/de/a.mp3');
    expect(fetched.some((u: string) => u.includes('/audio/en/'))).toBe(false);
    expect(loadVoiceCacheState()).toEqual({ de: 'v1' });
    // A version marker alone is not proof that the cache survived eviction.
    expect(await warmVoiceCache('de', '/')).toBeNull();
    store.delete('/audio/de/a.mp3');
    expect(await warmVoiceCache('de', '/')).toEqual({ cached: 2, total: 2 });
    expect(store.has('/audio/de/a.mp3')).toBe(true);
  });

  it('refreshes cached files when the voice files changed', async () => {
    storage['poker-timer-voice-cache'] = JSON.stringify({ de: 'v0' });
    store.set('/audio/de/a.mp3', new Response('old'));
    await warmVoiceCache('de', '/');
    expect(fakeCache.delete).toHaveBeenCalledWith('/audio/de/a.mp3');
    expect(loadVoiceCacheState().de).toBe('v1');
  });

  it('works before the service worker controls the page (first visit)', async () => {
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: null } });
    expect(await warmVoiceCache('de', '/')).toEqual({ cached: 2, total: 2 });
    expect(fakeCache.put).toHaveBeenCalledTimes(2);
  });

  it('skips without service worker support or when offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    expect(await warmVoiceCache('de', '/')).toBeNull();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: undefined });
    expect(await warmVoiceCache('de', '/')).toBeNull();
  });
});
