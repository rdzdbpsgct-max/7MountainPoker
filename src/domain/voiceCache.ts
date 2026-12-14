// Voice MP3 offline cache: instead of precaching both languages (~18 MB) on install,
// the app downloads the selected language on request and
// keeps them in the service worker's runtime cache ('audio-cache').

import type { Language } from '../i18n/translations';

const CACHE_NAME = 'audio-cache';
const STATE_KEY = 'poker-timer-voice-cache';
// Relative path below audio/<lang>/: lowercase segments, dots allowed (ante-1.5.mp3), no '..'
const SAFE_PATH = /^[a-z0-9][a-z0-9/._-]*\.mp3$/;
const CONCURRENCY = 4;

export interface VoiceCacheIndex {
  version: string;
  files: string[];
}

export type VoiceCacheState = Partial<Record<Language, string>>;

/** Pick and validate the file list for one language from audio-index.json. */
export function parseVoiceCacheIndex(raw: unknown, language: Language): VoiceCacheIndex | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const list = r[language];
  if (typeof r.version !== 'string' || !Array.isArray(list)) return null;
  const files = list.filter((f): f is string => typeof f === 'string' && SAFE_PATH.test(f) && !f.includes('..') && !f.includes('/.'));
  return files.length > 0 ? { version: r.version, files } : null;
}

export function loadVoiceCacheState(): VoiceCacheState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as VoiceCacheState) : {};
  } catch {
    return {};
  }
}

function saveVoiceCacheState(state: VoiceCacheState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // private mode — the warm-up simply runs again next time
  }
}

/**
 * True when the browser can keep voice files offline (Cache API + service worker
 * support). The page writes into the cache itself, so this also works on the very
 * first visit, before the freshly installed service worker controls the page.
 */
export function canWarmVoiceCache(): boolean {
  return typeof window !== 'undefined'
    && 'caches' in window
    && typeof navigator !== 'undefined'
    && !!navigator.serviceWorker;
}

/**
 * Download the voice files of `language` into the offline cache, skipping files
 * that are already there. Returns how many files are cached, or null when the
 * warm-up was skipped (offline, no service worker, no index, already done).
 */
export async function warmVoiceCache(
  language: Language,
  baseUrl: string = import.meta.env.BASE_URL,
  onProgress?: (cached: number, total: number) => void,
): Promise<{ cached: number; total: number } | null> {
  if (!canWarmVoiceCache() || !navigator.onLine) return null;
  let index: VoiceCacheIndex | null;
  try {
    const res = await fetch(`${baseUrl}audio-index.json`, { cache: 'no-cache' });
    if (!res.ok) return null;
    index = parseVoiceCacheIndex(await res.json(), language);
  } catch {
    return null;
  }
  if (!index) return null;

  const state = loadVoiceCacheState();
  const cache = await caches.open(CACHE_NAME);
  const stale = state[language] !== undefined && state[language] !== index.version;
  let missing = false;

  const urls = index.files.map((f) => `${baseUrl}audio/${language}/${f}`);
  let cached = 0;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++]!;
      try {
        if (!stale && await cache.match(url)) { cached++; continue; }
        missing = true;
        // Workbox matches URLs ending in .mp3. Bypass its CacheFirst route on
        // refresh, leaving the old playback URL intact until cache.put succeeds.
        const res = stale
          ? await fetch(`${url}?v=${encodeURIComponent(index.version)}`, { cache: 'no-store' })
          : await fetch(url);
        const type = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
        if (res.status !== 200 || res.headers.get('content-length') === '0' ||
            (type && !type.startsWith('audio/') && type !== 'application/octet-stream')) {
          failed++;
          continue;
        }
        if (stale || !(await cache.match(url))) await cache.put(url, res);
        cached++;
      } catch {
        failed++;
      } finally { onProgress?.(cached, urls.length); }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  if (failed === 0) saveVoiceCacheState({ ...loadVoiceCacheState(), [language]: index.version });
  if (!missing && state[language] === index.version && !onProgress) return null;
  return { cached, total: urls.length };
}
