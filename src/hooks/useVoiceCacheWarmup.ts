import { useEffect } from 'react';
import type { Language } from '../i18n/translations';
import { loadVoiceCacheState, warmVoiceCache } from '../domain/voiceCache';

/**
 * Keep the voice files of the active language available offline. Runs once the
 * app is idle (and again after a language switch or when the connection returns),
 * only while voice announcements are enabled.
 */
export function useVoiceCacheWarmup(language: Language, enabled: boolean): void {
  useEffect(() => {
    if (!enabled || import.meta.env.DEV || !loadVoiceCacheState()[language]) return;
    let cancelled = false;
    let running = false;
    const run = () => {
      if (cancelled || running) return;
      running = true;
      void warmVoiceCache(language).catch(() => null).finally(() => { running = false; });
    };
    const timer = window.setTimeout(() => {
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (idle) idle(run, { timeout: 10_000 });
      else run();
    }, 8_000);
    window.addEventListener('online', run);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('online', run);
    };
  }, [language, enabled]);
}
