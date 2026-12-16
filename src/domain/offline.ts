import { record } from './importValidation';

export type OfflineState = 'incomplete' | 'core' | 'complete';

export function offlineState(checks: { app: boolean; storage: boolean; tv: boolean; voice: boolean }): OfflineState {
  if (!checks.app || !checks.storage) return 'incomplete';
  return checks.voice && checks.tv ? 'complete' : 'core';
}

// Use the current page entry point so a stale cache cannot certify another build.
export function coversApp(index: unknown, base: string, entry: string, cached: string[]) {
  if (!record(index) || !Array.isArray(index.files) || !index.files.length ||
      !index.files.every(f => typeof f === 'string' && /^assets\/[\w.-]+\.(js|css)$/.test(f))) return false;
  const assets = index.files.map(f => new URL(f, base).href);
  if (!assets.includes(entry) || !entry.endsWith('.js') || !assets.some(f => f.endsWith('.css'))) return false;
  const urls = new Set(cached.map(value => {
    const url = new URL(value);
    url.searchParams.delete('__WB_REVISION__');
    return url.href;
  }));
  return [...assets, ...['index.html', 'audio-index.json', 'offline-index.json'].map(f => new URL(f, base).href)]
    .every(url => urls.has(url));
}

export async function probeApp() {
  if (!('caches' in window) || !navigator.serviceWorker?.controller) return false;
  const base = new URL(import.meta.env.BASE_URL, location.href).href;
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  const registration = await navigator.serviceWorker.getRegistration(base);
  if (!entry || !registration || registration.scope !== base || registration.active?.state !== 'activated' ||
      registration.active !== navigator.serviceWorker.controller || registration.waiting || registration.installing) return false;
  const names = await caches.keys();
  for (const name of names) {
    if (!name.includes('precache') || !name.endsWith(base)) continue;
    const cache = await caches.open(name);
    const index = await cache.match(base + 'offline-index.json', { ignoreSearch: true });
    if (index?.ok && coversApp(await index.json(), base, entry, (await cache.keys()).map(key => key.url))) return true;
  }
  return false;
}
