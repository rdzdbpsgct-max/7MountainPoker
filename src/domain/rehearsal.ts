import { probeApp } from './offline';
import type { FullBackup } from './cloudExport';
import { parseFullBackup } from './cloudExport';
import { BACKUP_STORES } from './importValidation';
import { generateId } from './helpers';
import { parseVoiceCacheIndex, loadVoiceCacheState } from './voiceCache';
import type { Language } from '../i18n/translations';

const trialKey = 'poker-timer-last-restore-trial';

export function lastTrial() {
  try {
    const value = Number(localStorage.getItem(trialKey));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch { return null; }
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Exercise storage without changing the director cache or the live database. */
export async function rehearseRestore(json: string) {
  const backup = parseFullBackup(json);
  if (!backup) return false;
  const name = 'poker-timer-trial-' + generateId();
  const open = indexedDB.open(name, 1);
  open.onupgradeneeded = () => {
    for (const key of BACKUP_STORES) open.result.createObjectStore(key);
  };
  const db = await request(open);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([...BACKUP_STORES], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      for (const key of BACKUP_STORES) tx.objectStore(key).put(backup.stores[key], 'value');
    });
    const read = db.transaction([...BACKUP_STORES], 'readonly');
    const copy: FullBackup = { ...backup, stores: {} };
    await Promise.all(BACKUP_STORES.map(async key => {
      copy.stores[key] = await request(read.objectStore(key).get('value'));
    }));
    if (!parseFullBackup(JSON.stringify(copy)) ||
        BACKUP_STORES.some(k => JSON.stringify(copy.stores[k]) !== JSON.stringify(backup.stores[k]))) return false;
  } finally {
    db.close();
    await request(indexedDB.deleteDatabase(name));
  }
  try { localStorage.setItem(trialKey, String(Date.now())); } catch { /* Optional timestamp. */ }
  return true;
}

async function probeChannel() {
  if (typeof BroadcastChannel !== 'function') return false;
  const name = 'poker-timer-probe-' + generateId();
  const sender = new BroadcastChannel(name);
  const listener = new BroadcastChannel(name);
  try {
    return await new Promise<boolean>(resolve => {
      const timeout = setTimeout(() => resolve(false), 1500);
      listener.onmessage = event => { clearTimeout(timeout); resolve(event.data === name); };
      sender.postMessage(name);
    });
  } finally { sender.close(); listener.close(); }
}

async function probeVoice(language: Language) {
  if (!('caches' in window)) return false;
  const base = import.meta.env.BASE_URL;
  const cached = await caches.match(base + 'audio-index.json', { ignoreSearch: true });
  const index = cached && parseVoiceCacheIndex(await cached.json(), language);
  if (!index || !index.files.length || loadVoiceCacheState()[language] !== index.version) return false;
  const cache = await caches.open('audio-cache');
  const files = new Set((await cache.keys()).map(key => key.url));
  return index.files.every(file => files.has(new URL(base + 'audio/' + language + '/' + file, location.href).href));
}

async function probeStorage() {
  const name = 'poker-timer-probe-' + generateId();
  const open = indexedDB.open(name, 1);
  open.onupgradeneeded = () => open.result.createObjectStore('probe');
  const db = await request(open);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('probe', 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore('probe').put(name, 'test');
    });
    return await request(db.transaction('probe').objectStore('probe').get('test')) === name;
  } finally {
    db.close();
    await request(indexedDB.deleteDatabase(name));
  }
}

export async function probeLocalServices(language: Language) {
  const [app, tv, voice, storage] = await Promise.all([
    probeApp().catch(() => false), probeChannel().catch(() => false),
    probeVoice(language).catch(() => false), probeStorage().catch(() => false),
  ]);
  return { app, tv, voice, storage };
}
