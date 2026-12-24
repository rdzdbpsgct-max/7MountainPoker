// ---------------------------------------------------------------------------
// storage.ts — Cache-First IndexedDB Storage Layer
// ---------------------------------------------------------------------------
//
// Architecture: In-memory cache with async IndexedDB persistence.
// - initStorage() loads everything into cache on app start (async, ~50ms)
// - All reads are synchronous (from cache)
// - All writes update cache synchronously + fire-and-forget async persist
// - Migration: On first run, copies localStorage data → IndexedDB
// - Fallback: If IndexedDB unavailable, uses localStorage directly
// ---------------------------------------------------------------------------

import { openDB, type IDBPDatabase } from 'idb';
import type {
  TournamentConfig,
  Settings,
  TournamentCheckpoint,
  TournamentResult,
  RegisteredPlayer,
  League,
  GameDay,
  TournamentEvent,
  TournamentSeries,
  CustomAudioFile,
  CustomAudioMapping,
} from './types';
import type { TournamentTemplate } from './templatePersistence';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Stores that hold a single value (key-value pattern). */
type SingletonStore = 'night' | 'chipCases' | 'config' | 'settings' | 'checkpoint';

/** Stores that hold arrays of items with an `id` field. */
type CollectionStore = 'templates' | 'history' | 'players' | 'leagues' | 'gameDays' | 'events' | 'series' | 'customAudio' | 'audioMappings';

/** All store names. */
export type StoreKey = SingletonStore | CollectionStore;

/** Map from store name to its value type. */
export interface StoreTypeMap {
  night: import('./night').Night | null;
  chipCases: import('./chipCase').CaseBook | null;
  config: TournamentConfig | null;
  settings: Settings | null;
  checkpoint: TournamentCheckpoint | null;
  templates: TournamentTemplate[];
  history: TournamentResult[];
  players: RegisteredPlayer[];
  leagues: League[];
  gameDays: GameDay[];
  events: TournamentEvent[];
  series: TournamentSeries[];
  customAudio: CustomAudioFile[];
  audioMappings: CustomAudioMapping[];
}

/** Item types for collection stores (all have `id: string`). */
interface CollectionItemMap {
  templates: TournamentTemplate;
  history: TournamentResult;
  players: RegisteredPlayer;
  leagues: League;
  gameDays: GameDay;
  events: TournamentEvent;
  series: TournamentSeries;
  customAudio: CustomAudioFile;
  audioMappings: CustomAudioMapping;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DB_NAME = 'poker-timer-db';
export const DB_VERSION = 5;
const RECOVERY_KEY = 'poker-timer-fallback-updated';
const MIGRATED_KEY = 'poker-timer-migrated';

/**
 * Number of newest tournament history entries that keep their full event log.
 * Older entries are compacted (event log dropped) but never deleted — results
 * feed league, series and lifetime statistics, so deleting them would silently
 * change standings.
 */
export const MAX_HISTORY_ENTRIES = 100;

/** Maximum number of tournament event log entries to retain. */
export const MAX_EVENT_ENTRIES = 1000;

/** localStorage keys that should be migrated to IndexedDB. */
const MIGRATION_MAP: Record<string, StoreKey> = {
  'poker-timer-night': 'night',
  'poker-timer-chip-cases': 'chipCases',
  'poker-timer-config': 'config',
  'poker-timer-settings': 'settings',
  'poker-timer-checkpoint': 'checkpoint',
  'poker-timer-templates': 'templates',
  'poker-timer-history': 'history',
  'poker-timer-players': 'players',
  'poker-timer-leagues': 'leagues',
  'poker-timer-gamedays': 'gameDays',
  'poker-timer-events': 'events',
  'poker-timer-series': 'series',
  'poker-timer-audio-mappings': 'audioMappings',
};

/** Singleton stores use a fixed key. */
const SINGLETON_KEY = 'current';

/** Collection store names (for type narrowing). */
const COLLECTION_STORES: ReadonlySet<string> = new Set([
  'templates', 'history', 'players', 'leagues', 'gameDays', 'events', 'series', 'customAudio', 'audioMappings',
]);

// ---------------------------------------------------------------------------
// In-Memory Cache
// ---------------------------------------------------------------------------

const cache: StoreTypeMap = {
  night: null,
  chipCases: null,
  config: null,
  settings: null,
  checkpoint: null,
  templates: [],
  history: [],
  players: [],
  leagues: [],
  gameDays: [],
  events: [],
  series: [],
  customAudio: [],
  audioMappings: [],
};

const audioKeys = new Set<string>();
export function hasAudioFile(id: string) {
  return audioKeys.has(id) || cache.customAudio.some(file => file.id === id);
}

/** Keep audio bytes off the startup path. Mapped files are loaded before play. */
export async function loadAudioBytes(all = false) {
  const database = db;
  if (!database) return;
  const ids = all ? audioKeys : new Set(cache.audioMappings.map(mapping => mapping.audioFileId));
  const loaded = new Set(cache.customAudio.map(file => file.id));
  const files = await Promise.all([...ids].filter(id => !loaded.has(id)).map(id => database.get('customAudio', id)));
  if (db !== database) return;
  for (const file of files) {
    if (file && audioKeys.has(file.id) && !cache.customAudio.some(item => item.id === file.id)) {
      cache.customAudio = [...cache.customAudio, file];
    }
  }
}

let ready = false;
let db: IDBPDatabase | null = null;
let useLocalStorageFallback = false;

// A shared queue orders multi-store commits relative to single-store autosaves.
let pending = Promise.resolve();
let collecting = false;
let replacing = false;
let failed = false;

export function storageMode() {
  return failed ? 'failed' : !ready ? 'loading' : useLocalStorageFallback ? 'limited' : 'ready';
}

function reportFailure() {
  failed = true;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('storage-persist-failed'));
}

function enqueue(operation: () => Promise<void>): Promise<void> {
  const task = pending.then(operation);
  pending = task.catch(reportFailure);
  return task;
}

// ---------------------------------------------------------------------------
// Schema Migrations
// ---------------------------------------------------------------------------

/** Per-version migration functions. Each creates stores added in that version. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const migrations: Record<number, (database: any) => void> = {
  1: (database) => {
    // v1: Core singleton stores
    for (const store of ['config', 'settings', 'checkpoint'] as const) {
      if (!database.objectStoreNames.contains(store)) {
        database.createObjectStore(store);
      }
    }
  },
  2: (database) => {
    // v2: Initial collection stores
    for (const store of ['templates', 'history', 'players', 'leagues', 'gameDays'] as const) {
      if (!database.objectStoreNames.contains(store)) {
        database.createObjectStore(store, { keyPath: 'id' });
      }
    }
  },
  3: (database) => {
    // v3: Tournament event log
    if (!database.objectStoreNames.contains('events')) {
      database.createObjectStore('events', { keyPath: 'id' });
    }
  },
  4: (database) => {
    // v4: Series, custom audio, audio mappings
    for (const store of ['series', 'customAudio', 'audioMappings'] as const) {
      if (!database.objectStoreNames.contains(store)) {
        database.createObjectStore(store, { keyPath: 'id' });
      }
    }
  },
  5: (database) => {
    for (const store of ['night', 'chipCases']) {
      if (!database.objectStoreNames.contains(store)) database.createObjectStore(store);
    }
  },
};

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

/**
 * Initialize the storage layer. Must be called once before React mounts.
 * - Opens IndexedDB and creates stores if needed
 * - Migrates data from localStorage on first run
 * - Loads all data into the in-memory cache
 *
 * If IndexedDB is not available, falls back to localStorage-only mode.
 */
export async function initStorage(): Promise<void> {
  // Already initialized (e.g. called multiple times in tests)
  if (ready) return;

  try {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB not available');

    db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(database, oldVersion) {
        for (let v = oldVersion + 1; v <= DB_VERSION; v++) {
          const migration = migrations[v];
          if (migration) migration(database);
        }
      },
    });

  } catch {
    // Opening the database failed. Never merge fallback writes into a previously
    // migrated database automatically, as that could replace newer records.
    useLocalStorageFallback = true;
    loadAllFromLocalStorage();
    ready = true;
    return;
  }
  // Once opened, read errors must stop boot instead of starting from defaults.
  await migrateFromLocalStorage();
  await loadAllIntoCache();
  cache.history.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  enforceRetentionPolicies();
  ready = true;
}

/** Stop this document from issuing any more writes before handing off to another window. */
export async function closeStorageForNavigation(): Promise<void> {
  replacing = true;
  await pending;
  db?.close();
}

/**
 * Reset storage state. Used in tests to ensure clean state between test runs.
 * Closes the IndexedDB connection so the database can be deleted cleanly.
 */
export async function resetStorage(): Promise<void> {
  await pending;
  pending = Promise.resolve();
  failed = replacing = collecting = false;
  audioKeys.clear();
  if (db) {
    db.close();
  }
  ready = false;
  db = null;
  useLocalStorageFallback = false;
  cache.night = null;
  cache.chipCases = null;
  cache.config = null;
  cache.settings = null;
  cache.checkpoint = null;
  cache.templates = [];
  cache.history = [];
  cache.players = [];
  cache.leagues = [];
  cache.gameDays = [];
  cache.events = [];
  cache.series = [];
  cache.customAudio = [];
  cache.audioMappings = [];
}

/** Whether the storage layer has been initialized. */
export function isStorageReady(): boolean {
  return ready;
}

// ---------------------------------------------------------------------------
// Cache Getters (synchronous)
// ---------------------------------------------------------------------------

/** Get the cached value for a store. Synchronous — reads from in-memory cache. */
export function getCached<K extends StoreKey>(store: K): StoreTypeMap[K] {
  return cache[store] as StoreTypeMap[K];
}

// ---------------------------------------------------------------------------
// Cache Setters (synchronous cache + async persist)
// ---------------------------------------------------------------------------

/**
 * Type-safe helper to set a cache value by store key.
 * Avoids TS2352 with interface → Record<string, unknown> in strict mode.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function setCacheValue(store: string, value: any): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (cache as any)[store] = value;
}

/** Set the entire value for a store. Updates cache synchronously, persists async. */
export function setCached<K extends StoreKey>(store: K, value: StoreTypeMap[K]): void {
  if (replacing) return;
  setCacheValue(store, value);
  persistStore(store);
}

/**
 * Upsert an item in a collection store. Updates cache synchronously, persists async.
 * If an item with the same `id` exists, it is replaced; otherwise the item is appended.
 * Uses single-item IndexedDB put (not clear+rewrite) for much better performance.
 */
export function setCachedItem<K extends CollectionStore>(store: K, item: CollectionItemMap[K], prepend = store === 'history'): void {
  if (replacing) return;
  const arr = cache[store] as Array<{ id: string }>;
  if (store === 'customAudio') audioKeys.add(item.id);
  const idx = arr.findIndex((existing) => existing.id === (item as { id: string }).id);
  // Replace the array with a new reference (immutable update) so React consumers
  // that do setState(getCached(store)) after a mutation actually re-render —
  // an in-place mutation would keep the same reference and be skipped.
  const next = arr.slice();
  if (prepend) {
    if (idx >= 0) next.splice(idx, 1);
    next.unshift(item);
  } else if (idx >= 0) {
    next[idx] = item as { id: string };
  } else {
    next.push(item as { id: string });
  }
  cache[store] = next as typeof cache[K];
  persistSingleItem(store, item as { id: string });
}

/**
 * Delete an item from a collection store by id. Updates cache synchronously, persists async.
 */
export function deleteCachedItem<K extends CollectionStore>(store: K, id: string): void {
  if (replacing) return;
  const arr = cache[store] as Array<{ id: string }>;
  if (store === 'customAudio') audioKeys.delete(id);
  const idx = arr.findIndex((item) => item.id === id);
  if (idx >= 0) {
    // New array reference (immutable update) — see setCachedItem for why.
    cache[store] = arr.filter((item) => item.id !== id) as typeof cache[K];
    if (db && !collecting) {
      const database = db;
      void enqueue(() => database.delete(store, id));
    } else persistStore(store);
  }
}

// ---------------------------------------------------------------------------
// Async Persistence (fire-and-forget)
// ---------------------------------------------------------------------------

// Replacements use clear + put, while regular batches write only changed IDs.
// Every request, including the count checks, runs inside the same transaction.
async function commit(values: Partial<StoreTypeMap>, before?: StoreTypeMap) {
  const names = Object.keys(values) as StoreKey[];
  if (!names.length) return;
  if (!db) throw new Error('IndexedDB unavailable');
  const tx = db.transaction(names, 'readwrite');
  const requests: Promise<unknown>[] = [];
  try {
    for (const name of names) {
      const store = tx.objectStore(name);
      const value = values[name];
      if (Array.isArray(value)) {
        const previous = before?.[name] as { id: string }[] | undefined;
        const old = new Map(previous?.map(item => [item.id, item]));
        if (!previous) requests.push(store.clear());
        for (const item of value) {
          if (old.get(item.id) !== item) requests.push(store.put(item));
          old.delete(item.id);
        }
        for (const id of old.keys()) requests.push(store.delete(id));
      } else {
        requests.push(value == null ? store.delete(SINGLETON_KEY) : store.put(value, SINGLETON_KEY));
      }
      if (!before) {
        const expected = Array.isArray(value) ? value.length : Number(value != null);
        requests.push(store.count().then(count => {
          if (count !== expected) throw new Error('Unexpected record count');
        }));
      }
    }
    // Submit a live snapshot before navigation can discard the document.
    // Replacements still need their asynchronous count checks before commit.
    if (before && names.length === 1 && names[0] === 'checkpoint') tx.commit?.();
    await Promise.all(requests);
    await tx.done;
  } catch (error) {
    try { tx.abort(); } catch { /* transaction already aborted */ }
    await Promise.allSettled([...requests, tx.done]);
    throw error;
  }
}

/** Fence old autosaves (including pagehide) until the UI reloads the restored state. */
export async function replaceStores(values: Partial<StoreTypeMap>) {
  if (replacing || !db || !ready) throw new Error('Restore unavailable');
  replacing = true;
  try {
    await pending;
    await commit(values);
    Object.assign(cache, values);
  } catch (error) {
    replacing = false;
    throw error;
  }
}

/**
 * A prize receipt must never be visible in a backup before its transaction
 * succeeds. Serialize the single record and publish only that record, keeping
 * simultaneous changes to other tournaments intact.
 */
export async function saveConfirmedPayout(previous: TournamentResult, next: TournamentResult): Promise<void> {
  const current = () => cache.history.find(r => r.id === previous.id);
  if (replacing || collecting || next.id !== previous.id || current() !== previous) throw new Error('Stale result');
  if (useLocalStorageFallback) {
    // All fallback writes and any rollback complete synchronously.
    return saveAtomically(() => setCachedItem('history', next, false));
  }
  const database = db;
  if (!database) throw new Error('IndexedDB unavailable');
  await enqueue(async () => {
    if (current() !== previous) throw new Error('Stale result');
    await database.put('history', next);
    // Never resurrect a record deleted while this transaction was pending.
    cache.history = cache.history.map(r => r === previous ? next : r);
  });
}

/** Collect synchronous immutable updates and persist their deltas as one unit. */
export async function saveAtomically(update: () => void): Promise<void> {
  if (replacing || collecting) throw new Error('Storage busy');
  const before = { ...cache };
  collecting = true;
  try {
    update();
  } catch (error) {
    Object.assign(cache, before);
    throw error;
  } finally { collecting = false; }
  const names = (Object.keys(cache) as StoreKey[]).filter(key => cache[key] !== before[key]);
  const values = Object.fromEntries(names.map(key => [key, cache[key]]));
  try {
    if (useLocalStorageFallback) {
      persistToLocalStorage(names);
    } else {
      await enqueue(() => commit(values, before));
    }
  } catch (error) {
    for (const key of names) if (cache[key] === values[key]) setCacheValue(key, before[key]);
    if (useLocalStorageFallback) reportFailure();
    throw error;
  }
}

function persistStore(store: StoreKey): void {
  if (collecting) return;
  if (useLocalStorageFallback) {
    try { persistToLocalStorage([store]); } catch { reportFailure(); }
  } else if (db) {
    const value = cache[store];
    void enqueue(() => commit({ [store]: value }));
  }
}

function persistSingleItem(store: CollectionStore, item: { id: string }): void {
  if (collecting) return;
  const database = db;
  if (database) void enqueue(async () => { await database.put(store, item); });
  else persistStore(store);
}

// localStorage has no transactions. Keep the exact previous strings, including
// absent keys, so a failed multi-store write can be undone before a retry.
function persistToLocalStorage(stores: StoreKey[]): void {
  if (!stores.length) return;
  const written: [string, string | null][] = [];
  const write = (key: string, value: string | null) => {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  };
  const change = (key: string, value: string | null) => {
    const previous = localStorage.getItem(key);
    if (previous === value) return;
    write(key, value);
    written.push([key, previous]);
  };
  const save = (store: StoreKey) => {
    const key = localStorageKeyForStore(store);
    if (!key) throw new Error('Unsupported fallback store');
    change(key, cache[store] === null ? null : JSON.stringify(cache[store]));
  };
  try {
    for (const store of stores) if (store !== 'checkpoint') save(store);
    change(RECOVERY_KEY, String(Date.now()));
    // Keep the recovery point until all other writes have succeeded.
    if (stores.includes('checkpoint')) save('checkpoint');
  } catch (error) {
    // Undo in reverse order to release space before restoring larger values.
    let incomplete = false;
    for (const [key, previous] of written.reverse()) {
      try { write(key, previous); } catch { incomplete = true; }
    }
    if (incomplete) throw Object.assign(new Error('Incomplete fallback rollback'), { cause: error });
    throw error;
  }
}

// A previous limited session must never overwrite a recovered IndexedDB.
export function fallbackUpdatedAt(): number | null {
  try {
    return !useLocalStorageFallback ? Number(localStorage.getItem(RECOVERY_KEY)) || null : null;
  } catch { return null; }
}

export function fallbackStores() {
  const values: Record<string, unknown> = {};
  for (const [key, store] of Object.entries(MIGRATION_MAP)) {
    const raw = localStorage.getItem(key);
    values[store] = raw ? JSON.parse(raw) : COLLECTION_STORES.has(store) ? [] : null;
  }
  return values;
}

export function markFallbackExported() {
  try { localStorage.removeItem(RECOVERY_KEY); } catch { /* keep the reminder */ }
}

function localStorageKeyForStore(store: StoreKey): string | null {
  for (const [lsKey, storeName] of Object.entries(MIGRATION_MAP)) {
    if (storeName === store) return lsKey;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Migration: localStorage → IndexedDB
// ---------------------------------------------------------------------------

async function migrateFromLocalStorage(): Promise<void> {
  if (!db) return;

  try {
    if (localStorage.getItem(MIGRATED_KEY) === 'true') return;
  } catch {
    return; // localStorage not available
  }

  const values: Partial<StoreTypeMap> = {};
  const migrated: string[] = [];
  let incomplete = false;
  for (const [key, store] of Object.entries(MIGRATION_MAP)) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      let value = JSON.parse(raw);
      if (COLLECTION_STORES.has(store) && Array.isArray(value)) {
        const accepted = value.filter(item => typeof item?.id === 'string' && item.id);
        if (accepted.length !== value.length) {
          // Keep the original for manual recovery while migrating readable rows.
          localStorage.setItem(key + '-recovery', raw);
          reportFailure();
        }
        value = accepted;
      }
      const valid = COLLECTION_STORES.has(store)
        ? Array.isArray(value) && value.every(item => typeof item?.id === 'string')
        : value && typeof value === 'object' && !Array.isArray(value);
      if (!valid || await db.count(store)) { incomplete = true; continue; }
      values[store] = value;
      migrated.push(key);
    } catch { incomplete = true; }
  }
  await commit(values);
  try {
    for (const key of migrated) localStorage.removeItem(key);
    if (!incomplete) {
      localStorage.setItem(MIGRATED_KEY, 'true');
      localStorage.removeItem(RECOVERY_KEY);
    }
    else reportFailure();
  } catch { reportFailure(); }
}

async function loadAllIntoCache(): Promise<void> {
  if (!db) return;

  const database = db;
  await Promise.all((Object.keys(cache) as StoreKey[]).map(async store => {
    if (store === 'customAudio') {
      for (const key of await database.getAllKeys(store)) audioKeys.add(String(key));
      return;
    }
    const value = COLLECTION_STORES.has(store)
      ? await database.getAll(store)
      : await database.get(store, SINGLETON_KEY);
    setCacheValue(store, value ?? null);
  }));
}

// ---------------------------------------------------------------------------
// Load from localStorage (fallback mode)
// ---------------------------------------------------------------------------

function loadAllFromLocalStorage(): void {
  for (const [lsKey, store] of Object.entries(MIGRATION_MAP)) {
    try {
      const raw = localStorage.getItem(lsKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw);

      if (COLLECTION_STORES.has(store)) {
        if (Array.isArray(parsed)) {
          setCacheValue(store, parsed);
        }
      } else {
        if (parsed !== null && typeof parsed === 'object') {
          setCacheValue(store, parsed);
        }
      }
    } catch {
      reportFailure();
    }
  }

  // Stores without legacy localStorage keys — initialize as empty in fallback mode
  cache.customAudio = [];
}

// ---------------------------------------------------------------------------
// Retention Policies
// ---------------------------------------------------------------------------

/**
 * Enforce retention limits on history and events collections.
 * Keeps the newest entries, deletes the oldest when over the limit.
 * Called once during initStorage() after cache is populated.
 */
function enforceRetentionPolicies(): void {
  // History: compact (drop event logs of) everything beyond the newest
  // MAX_HISTORY_ENTRIES. Results themselves are kept forever.
  if (cache.history.length > MAX_HISTORY_ENTRIES) {
    const byDateDesc = [...cache.history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const compactIds = new Set(
      byDateDesc.slice(MAX_HISTORY_ENTRIES).filter((r) => r.events && r.events.length > 0).map((r) => r.id),
    );
    if (compactIds.size > 0) {
      cache.history = cache.history.map((r) => {
        if (!compactIds.has(r.id)) return r;
        const rest = { ...r };
        delete rest.events;
        return rest;
      });
      if (db && !useLocalStorageFallback) {
        for (const item of cache.history) {
          if (compactIds.has(item.id)) persistSingleItem('history', item);
        }
      }
      if (useLocalStorageFallback) {
        persistToLocalStorage(['history']);
      }
    }
  }

  // Events: keep newest MAX_EVENT_ENTRIES by timestamp
  if (cache.events.length > MAX_EVENT_ENTRIES) {
    cache.events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const removed = cache.events.splice(MAX_EVENT_ENTRIES);
    if (db && !useLocalStorageFallback) {
      for (const item of removed) {
        db.delete('events', item.id).catch(reportFailure);
      }
    }
  }
}
