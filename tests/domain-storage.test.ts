import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  buildTournamentResult,
  saveTournamentResult,
  loadTournamentHistory,
  deleteTournamentResult,
  clearTournamentHistory,
  loadPlayerDatabase,
  savePlayerDatabase,
  addRegisteredPlayer,
  deleteRegisteredPlayer,
  importPlayersFromHistory,
  syncPlayersToDatabase,
  defaultPointSystem,
  loadLeagues,
  loadGameDays,
  loadCheckpoint,
  setCached,
  getCached,
  setCachedItem,
  deleteCachedItem,
  initStorage,
  resetStorage,
  isStorageReady,
  createEvent,
  migrations,
  DB_VERSION,
} from '../src/domain/logic';
import type { Level, League, TournamentResult, RegisteredPlayer } from '../src/domain/types';
import { makeConfig, makePlayer } from './domain-fixtures';

// ─── Tournament Templates ─────────────────────────────────────────

describe('loadCheckpoint', () => {
  let storage: Record<string, string>;

  beforeEach(() => {
    storage = {};
    const mockStorage = {
      getItem: (key: string) => storage[key] ?? null,
      setItem: (key: string, value: string) => { storage[key] = value; },
      removeItem: (key: string) => { delete storage[key]; },
      clear: () => { storage = {}; },
    };
    vi.stubGlobal('localStorage', mockStorage);
  });

  it('returns null when config has empty levels array', () => {
    const checkpoint = {
      version: 1,
      config: { levels: [], buyIn: 10, startingChips: 1000 },
      timer: { currentLevelIndex: 0, remainingSeconds: 600, status: 'stopped', startedAt: null, remainingAtStart: null },
      settings: {},
      players: [],
    };
    storage['poker-timer-checkpoint'] = JSON.stringify(checkpoint);
    const result = loadCheckpoint();
    expect(result).toBeNull();
  });
});

describe('Tournament History persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('save and load round-trip', () => {
    const levels: Level[] = [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }];
    const config = makeConfig({
      name: 'Test',
      levels,
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'A', status: 'active' }),
        makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    const result = buildTournamentResult(config, 600, 1);
    saveTournamentResult(result);
    const history = loadTournamentHistory();
    expect(history).toHaveLength(1);
    expect(history[0].name).toBe('Test');
    expect(history[0].id).toBe(result.id);
  });

  it('delete removes a specific entry', () => {
    const levels: Level[] = [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }];
    const config = makeConfig({
      name: 'T1',
      levels,
      buyIn: 5,
      players: [
        makePlayer({ id: '1', name: 'A', status: 'active' }),
        makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    const r1 = buildTournamentResult(config, 600, 1);
    saveTournamentResult(r1);
    const r2 = buildTournamentResult({ ...config, name: 'T2' }, 800, 2);
    saveTournamentResult(r2);
    expect(loadTournamentHistory()).toHaveLength(2);
    deleteTournamentResult(r1.id);
    const remaining = loadTournamentHistory();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].name).toBe('T2');
  });

  it('keeps all history entries beyond MAX_HISTORY (no silent deletion)', () => {
    const levels: Level[] = [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }];
    const config = makeConfig({
      name: 'Cap',
      levels,
      buyIn: 5,
      players: [
        makePlayer({ id: '1', name: 'A', status: 'active' }),
        makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    for (let i = 0; i < 105; i++) {
      saveTournamentResult(buildTournamentResult({ ...config, name: `T${i}` }, 600, 1));
    }
    const history = loadTournamentHistory();
    // Results are never dropped any more — league/series stats depend on them
    expect(history).toHaveLength(105);
    // Most recent should be first
    expect(history[0].name).toBe('T104');
  });

  it('clearTournamentHistory removes all', () => {
    const levels: Level[] = [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }];
    const config = makeConfig({
      name: 'X',
      levels,
      buyIn: 5,
      players: [
        makePlayer({ id: '1', name: 'A', status: 'active' }),
        makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    saveTournamentResult(buildTournamentResult(config, 600, 1));
    expect(loadTournamentHistory()).toHaveLength(1);
    clearTournamentHistory();
    expect(loadTournamentHistory()).toHaveLength(0);
  });

  it('includes events when provided', () => {
    const config = makeConfig({
      name: 'Event Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active' }),
        makePlayer({ id: '2', name: 'Bob', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    const events = [createEvent('player_eliminated', 2, { playerId: 'p1' })];
    const result = buildTournamentResult(config, 3600, 8, events);
    expect(result.events).toHaveLength(1);
    expect(result.events![0].type).toBe('player_eliminated');
  });

  it('defaults to empty events when not provided', () => {
    const config = makeConfig({
      name: 'No Events',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active' }),
        makePlayer({ id: '2', name: 'Bob', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    const result = buildTournamentResult(config, 3600, 8);
    expect(result.events).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// localStorage Validation (type guards filter corrupt data)
// ---------------------------------------------------------------------------
describe('IndexedDB migration filters corrupt data', () => {
  // These tests verify that the migration from localStorage → IndexedDB
  // filters out items without a valid string `id` field (non-objects, nulls,
  // items with numeric or missing IDs).

  it('migration filters out non-object and id-less history items', async () => {
    localStorage.setItem('poker-timer-history', JSON.stringify([
      { id: 'valid', date: '2026-01-01', players: [], playerCount: 2, buyIn: 10, prizePool: 20, levelsPlayed: 1, elapsedSeconds: 60, totalRebuys: 0, totalAddOns: 0, bountyEnabled: false, name: 'T' },
      'not-an-object',
      42,
      null,
      { missing: 'fields' }, // no id field
    ]));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    const result = loadTournamentHistory();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('valid');
  });

  it('migration filters out league items without string id', async () => {
    localStorage.setItem('poker-timer-leagues', JSON.stringify([
      { id: 'league1', createdAt: '2026-01-01', pointSystem: { entries: [] }, name: 'Test' },
      { name: 'no-id' },
      null,
      'string',
    ]));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    const result = loadLeagues();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('league1');
  });

  it('migration filters out player entries without string id', async () => {
    localStorage.setItem('poker-timer-players', JSON.stringify([
      { id: 'rp1', name: 'Alice', createdAt: '2026-01-01', lastPlayedAt: '2026-01-01' },
      { id: 'rp2' }, // has id but missing other fields — still migrated
      42,
      null,
    ]));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    const result = loadPlayerDatabase();
    // Only items with typeof id === 'string' are migrated (rp1 and rp2)
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Alice');
  });

  it('migration filters out gameday items without string id', async () => {
    localStorage.setItem('poker-timer-gamedays', JSON.stringify([
      { id: 'gd1', leagueId: 'l1', date: '2026-01-01', participants: [], buyIn: 10, prizePool: 20 },
      { id: 'gd2' }, // has id but missing other fields — still migrated
      null,
    ]));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    const result = loadGameDays();
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('gd1');
  });

  it('migration filters items with non-string id from history', async () => {
    localStorage.setItem('poker-timer-history', JSON.stringify([
      { id: 'a', date: '2026-01-01', players: [] },
      { id: 123, date: '2026-01-01', players: [] }, // id is number, not string — filtered
      { id: 'b', date: '2026-01-02', players: [] },
    ]));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    const result = loadTournamentHistory();
    expect(result).toHaveLength(2);
    expect(result.map(r => r.id)).toEqual(['b', 'a']);
  });
});

// ---------------------------------------------------------------------------
// Storage Layer (IndexedDB + Cache)
// ---------------------------------------------------------------------------
describe('Storage Layer', () => {
  it('initStorage initializes with empty cache', async () => {
    await resetStorage();
    await initStorage();
    expect(getCached('config')).toBeNull();
    expect(getCached('settings')).toBeNull();
    expect(getCached('checkpoint')).toBeNull();
    expect(getCached('templates')).toEqual([]);
    expect(getCached('history')).toEqual([]);
    expect(getCached('players')).toEqual([]);
    expect(getCached('leagues')).toEqual([]);
    expect(getCached('gameDays')).toEqual([]);
  });

  it('setCached + getCached round-trip for singleton stores', () => {
    const config = makeConfig({ name: 'Test', levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 }], buyIn: 10, startingChips: 20000 });
    setCached('config', config);
    expect(getCached('config')).toEqual(config);

    setCached('config', null);
    expect(getCached('config')).toBeNull();
  });

  it('setCached + getCached round-trip for collection stores', () => {
    const players: RegisteredPlayer[] = [
      { id: 'rp1', name: 'Alice', createdAt: '2026-01-01', lastPlayedAt: '2026-01-01' },
      { id: 'rp2', name: 'Bob', createdAt: '2026-01-01', lastPlayedAt: '2026-01-01' },
    ];
    setCached('players', players);
    expect(getCached('players')).toHaveLength(2);
    expect(getCached('players')[0].name).toBe('Alice');
  });

  it('setCachedItem upserts by id', () => {
    const league1: League = { id: 'l1', name: 'League 1', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
    const league2: League = { id: 'l2', name: 'League 2', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
    setCachedItem('leagues', league1);
    setCachedItem('leagues', league2);
    expect(getCached('leagues')).toHaveLength(2);

    // Upsert existing
    setCachedItem('leagues', { ...league1, name: 'Updated League 1' });
    expect(getCached('leagues')).toHaveLength(2);
    expect(getCached('leagues').find(l => l.id === 'l1')!.name).toBe('Updated League 1');
  });

  it('deleteCachedItem removes by id', () => {
    const l1: League = { id: 'l1', name: 'A', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
    const l2: League = { id: 'l2', name: 'B', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
    setCachedItem('leagues', l1);
    setCachedItem('leagues', l2);
    expect(getCached('leagues')).toHaveLength(2);

    deleteCachedItem('leagues', 'l1');
    expect(getCached('leagues')).toHaveLength(1);
    expect(getCached('leagues')[0].id).toBe('l2');
  });

  it('deleteCachedItem is no-op for non-existent id', () => {
    const l1: League = { id: 'l1', name: 'A', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
    setCachedItem('leagues', l1);
    deleteCachedItem('leagues', 'nonexistent');
    expect(getCached('leagues')).toHaveLength(1);
  });

  it('migration copies localStorage data to cache', async () => {
    const settings = { soundEnabled: true, countdownEnabled: true, autoAdvance: false, largeDisplay: true, voiceEnabled: false, volume: 80, callTheClockSeconds: 30 };
    localStorage.setItem('poker-timer-settings', JSON.stringify(settings));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    const loaded = getCached('settings');
    expect(loaded).not.toBeNull();
    expect(loaded!.volume).toBe(80);
  });

  it('migration sets migrated flag', async () => {
    localStorage.setItem('poker-timer-settings', JSON.stringify({ soundEnabled: true }));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    expect(localStorage.getItem('poker-timer-migrated')).toBe('true');
  });

  it('migration removes migrated keys from localStorage', async () => {
    localStorage.setItem('poker-timer-history', JSON.stringify([{ id: 'h1', players: [] }]));
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    expect(localStorage.getItem('poker-timer-history')).toBeNull();
  });

  it('migration does not remove non-migrated localStorage keys', async () => {
    localStorage.setItem('poker-timer-theme', 'dark');
    localStorage.setItem('poker-timer-language', 'en');
    localStorage.setItem('poker-timer-wizard-completed', 'true');
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    expect(localStorage.getItem('poker-timer-theme')).toBe('dark');
    expect(localStorage.getItem('poker-timer-language')).toBe('en');
    expect(localStorage.getItem('poker-timer-wizard-completed')).toBe('true');
  });

  it('migration skips when already migrated', async () => {
    localStorage.setItem('poker-timer-migrated', 'true');
    localStorage.setItem('poker-timer-history', JSON.stringify([{ id: 'h1', players: [] }]));
    await resetStorage();
    await initStorage();
    // Data was NOT migrated because flag was already set
    expect(getCached('history')).toEqual([]);
    // localStorage key still present (not removed since migration was skipped)
    expect(localStorage.getItem('poker-timer-history')).not.toBeNull();
  });

  it('data persists across initStorage calls via IndexedDB', async () => {
    localStorage.removeItem('poker-timer-migrated');
    await resetStorage();
    await initStorage();
    // Write data through cache
    const league: League = { id: 'l1', name: 'Persistent', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
    setCachedItem('leagues', league);
    // Wait for async persist to IndexedDB
    await new Promise(r => setTimeout(r, 50));
    // Reset cache and re-init (simulates app restart)
    await resetStorage();
    await initStorage();
    const leagues = getCached('leagues');
    expect(leagues).toHaveLength(1);
    expect(leagues[0].name).toBe('Persistent');
  });

  it('saveTournamentResult keeps every result (compaction only)', () => {
    // Create 201 results
    for (let i = 0; i < 201; i++) {
      saveTournamentResult({
        id: `r${i}`,
        name: `T${i}`,
        date: '2026-01-01',
        playerCount: 2,
        buyIn: 10,
        prizePool: 20,
        players: [
          { name: 'A', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
          { name: 'B', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
        bountyEnabled: false,
        bountyAmount: 0,
        rebuyEnabled: false,
        totalRebuys: 0,
        addOnEnabled: false,
        totalAddOns: 0,
        elapsedSeconds: 600,
        levelsPlayed: 3,
      });
    }
    expect(getCached('history').length).toBe(201);
  });

  it('isStorageReady returns true after init', async () => {
    await resetStorage();
    expect(isStorageReady()).toBe(false);
    await initStorage();
    expect(isStorageReady()).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Persistent Player Database
// ---------------------------------------------------------------------------

describe('Player Database', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loadPlayerDatabase returns empty array when no data', () => {
    expect(loadPlayerDatabase()).toEqual([]);
  });

  it('addRegisteredPlayer adds a new player', () => {
    const player = addRegisteredPlayer('Alice');
    expect(player.name).toBe('Alice');
    expect(player.id).toMatch(/^rp_/);
    const db = loadPlayerDatabase();
    expect(db).toHaveLength(1);
    expect(db[0].name).toBe('Alice');
  });

  it('addRegisteredPlayer deduplicates case-insensitively', () => {
    addRegisteredPlayer('Alice');
    const updated = addRegisteredPlayer('alice');
    expect(updated.name).toBe('Alice'); // keeps original casing
    const db = loadPlayerDatabase();
    expect(db).toHaveLength(1);
  });

  it('deleteRegisteredPlayer removes a player', () => {
    const player = addRegisteredPlayer('Bob');
    addRegisteredPlayer('Charlie');
    deleteRegisteredPlayer(player.id);
    const db = loadPlayerDatabase();
    expect(db).toHaveLength(1);
    expect(db[0].name).toBe('Charlie');
  });

  it('syncPlayersToDatabase adds new and updates existing', () => {
    addRegisteredPlayer('Alice');
    syncPlayersToDatabase(['Alice', 'Bob', 'Charlie']);
    const db = loadPlayerDatabase();
    expect(db).toHaveLength(3);
    const names = db.map((p) => p.name);
    expect(names).toContain('Alice');
    expect(names).toContain('Bob');
    expect(names).toContain('Charlie');
  });

  it('importPlayersFromHistory imports from tournament history', () => {
    // Store history via cache (without going through saveTournamentResult
    // which auto-syncs players), to test importPlayersFromHistory in isolation
    const result = {
      id: 'test-1',
      name: 'Test Tournament',
      date: new Date().toISOString(),
      playerCount: 3,
      buyIn: 10,
      prizePool: 30,
      players: [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 2, bountyEarned: 0, netBalance: 10 },
        { name: 'Bob', place: 2, payout: 10, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 0 },
        { name: 'Charlie', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
      ],
      bountyEnabled: false,
      bountyAmount: 0,
      rebuyEnabled: false,
      totalRebuys: 0,
      addOnEnabled: false,
      totalAddOns: 0,
      elapsedSeconds: 3600,
      levelsPlayed: 8,
    };
    setCached('history', [result as TournamentResult]);

    // Add Alice to DB first — should not be duplicated
    addRegisteredPlayer('Alice');
    const added = importPlayersFromHistory();
    expect(added).toBe(2); // Bob + Charlie
    const db = loadPlayerDatabase();
    expect(db).toHaveLength(3);
  });

  it('savePlayerDatabase + loadPlayerDatabase round-trip', () => {
    const players = [
      { id: 'rp_1', name: 'Test', createdAt: '2024-01-01', lastPlayedAt: '2024-06-01' },
    ];
    savePlayerDatabase(players);
    const loaded = loadPlayerDatabase();
    expect(loaded).toEqual(players);
  });
});

// ---------------------------------------------------------------------------
// IDB Schema Migrations
// ---------------------------------------------------------------------------

describe('IDB Schema Migrations', () => {
  it('migrations registry covers all versions from 1 to DB_VERSION', () => {
    expect(typeof migrations).toBe('object');
    for (let v = 1; v <= DB_VERSION; v++) {
      expect(migrations[v]).toBeDefined();
    }
  });

  it('migration v4 creates series, customAudio, audioMappings stores', () => {
    const mockDb = {
      objectStoreNames: { contains: () => false },
      createObjectStore: vi.fn(),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    migrations[4]!(mockDb as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const calls = mockDb.createObjectStore.mock.calls.map((c: any[]) => c[0]);
    expect(calls).toContain('series');
    expect(calls).toContain('customAudio');
    expect(calls).toContain('audioMappings');
  });

  it('migrations skip existing stores (idempotent)', () => {
    const existing = new Set(['config', 'settings', 'checkpoint']);
    const mockDb = {
      objectStoreNames: { contains: (name: string) => existing.has(name) },
      createObjectStore: vi.fn(),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    migrations[1]!(mockDb as any);
    expect(mockDb.createObjectStore).not.toHaveBeenCalled();
  });
});
