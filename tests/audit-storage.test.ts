import { createFullBackup, exportFullBackup, parseFullBackup, requestBackupDownload, restoreFullBackup } from '../src/domain/cloudExport';
import { fallbackStores, fallbackUpdatedAt, storageMode, getCached, initStorage, resetStorage, setCached } from '../src/domain/storage';
import { defaultConfig, defaultSettings, loadCheckpoint, saveCheckpoint } from '../src/domain/logic';
import { getLastBackupAt } from '../src/domain/dataSafety';

function backupWithResults(count: number) {
  const b = createFullBackup('7.8.3');
  b.stores.history = Array.from({ length: count }, (_, n) => ({
    id: 't' + n, name: 'Test', date: new Date().toISOString(), buyIn: 5, prizePool: 40, playerCount: 8,
    players: Array.from({ length: 8 }, (_, i) => ({
      name: 'Test ' + i, place: i + 1, payout: i ? 0 : 40, rebuys: 0, knockouts: 0, addOn: false, bountyEarned: 0, netBalance: i ? -5 : 35,
    })),
  }));
  return b;
}

beforeEach(async () => {
  localStorage.clear();
  await initStorage();
});

describe('backup download requests', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:backup'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('only offers confirmation for a restorable file and ignores old download-attempt dates', () => {
    localStorage.setItem('poker-timer-last-backup', String(Date.now()));
    const file = exportFullBackup('7.10');
    const result = requestBackupDownload(file);
    expect(result).toEqual({ filename: file.filename, exportedAt: Date.parse(JSON.parse(file.content)._exportedAt) });
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
    expect(getLastBackupAt()).toBeNull();
  });

  it('keeps invalid legacy data downloadable without offering it as a valid backup', () => {
    setCached('config', { ...defaultConfig(), name: 'Legacy', levels: [] });
    const file = exportFullBackup('7.10');
    expect(JSON.parse(file.content).stores.config).toMatchObject({ name: 'Legacy', levels: [] });
    expect(requestBackupDownload(file).exportedAt).toBeNull();
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
    expect(getLastBackupAt()).toBeNull();
  });

  it('reports a blocked attempt and releases the temporary URL', () => {
    vi.mocked(HTMLAnchorElement.prototype.click).mockImplementation(() => { throw new Error('Blocked'); });
    expect(() => requestBackupDownload(exportFullBackup('7.10'))).toThrow('Blocked');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:backup');
    expect(getLastBackupAt()).toBeNull();
  });
});

it('rejects unknown versions, wrong collections, broken IDs, links and amounts', () => {
  const b = backupWithResults(1);
  const [row] = b.stores.history as Record<string, unknown>[];
  expect(parseFullBackup(JSON.stringify({ ...b, _backupVersion: 2 }))).toBeNull();
  for (const invalid of [{ players: {} }, { history: [row, row] }, { history: [{ ...row, id: '' }] },
    { history: [{ ...row, buyIn: -1 }] }, { gameDays: [{ id: 'd', leagueId: 'missing', participants: [] }] },
    { series: [{ id: 's', name: 'a', tournamentIds: ['missing'], pointSystem: {} }] }]) {
    expect(parseFullBackup(JSON.stringify({ ...b, stores: { ...b.stores, ...invalid } }))).toBeNull();
  }
});

it('rolls back earlier writes if the history store fails during restore', async () => {
  const b = backupWithResults(15);
  setCached('config', { ...defaultConfig(), name: 'Before' });
  await resetStorage();
  await initStorage();
  const original = IDBObjectStore.prototype.put;
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) {
    if (this.name === 'history' && value.id === 't8') throw new DOMException('Full', 'QuotaExceededError');
    return original.call(this, value, key);
  });
  try {
    await expect(restoreFullBackup(b)).rejects.toThrow();
  } finally { spy.mockRestore(); }
  expect(getCached('config')?.name).toBe('Before');
  await resetStorage();
  await initStorage();
  expect(getCached('config')?.name).toBe('Before');
  expect(getCached('history')).toHaveLength(0);
});

it.each([1, 15, 220])('commits %i results before returning and leaves the export date alone', async (size) => {
  const b = backupWithResults(size);
  await restoreFullBackup(b);
  expect(getLastBackupAt()).toBeNull();
  for (let i = 0; i < 2; i++) {
    await resetStorage();
    await initStorage();
    expect(getCached('history')).toHaveLength(size);
    expect(getCached('history').find(r => r.id === 't0')?.players[0]?.payout).toBe(40);
  }
});

it('retains cash, deal, timer and tournament identity in a checkpoint', () => {
  const config = defaultConfig();
  config.seriesId = 'series';
  config.players = [{ id: 'p', name: 'Test', paidAmount: 5, dealPayout: 10, status: 'active', rebuys: 0, addOn: false, knockouts: 0, placement: null, eliminatedBy: null }];
  saveCheckpoint({ version: 1, tournamentId: 'same', config, settings: defaultSettings(),
    timer: { currentLevelIndex: 1, remainingSeconds: 358 }, savedAt: new Date().toISOString() });
  expect(loadCheckpoint()).toMatchObject({ tournamentId: 'same', timer: { currentLevelIndex: 1, remainingSeconds: 358 },
    config: { seriesId: 'series', players: [{ paidAmount: 5, dealPayout: 10 }] } });
});

it('keeps fallback data separate when the primary database becomes available', async () => {
  setCached('config', { ...defaultConfig(), name: 'Primary' });
  await resetStorage();
  vi.stubGlobal('indexedDB', undefined);
  try {
    await initStorage();
    expect(storageMode()).toBe('limited');
    setCached('config', { ...defaultConfig(), name: 'Fallback' });
    await expect(restoreFullBackup(backupWithResults(1))).rejects.toThrow();
    await resetStorage();
  } finally { vi.unstubAllGlobals(); }
  await initStorage();
  expect(getCached('config')?.name).toBe('Primary');
  expect(fallbackUpdatedAt()).toBeTruthy();
  expect(fallbackStores().config).toMatchObject({ name: 'Fallback' });
});

it('checks names and corrections before importing a profile mapping', () => {
  const b = backupWithResults(1);
  b.stores.players = [{ id: 'one', name: 'Test 0', profileName: 'Alex' }];
  const corrections = [{ playerName: 'Alex', points: -1 }];
  b.stores.leagues = [{ id: 'club', name: 'Club', pointSystem: { entries: [] }, corrections }];
  const parse = () => parseFullBackup(JSON.stringify(b));
  expect(parse()).not.toBeNull();
  corrections[0]!.points = Infinity;
  expect(parse()).toBeNull();
  corrections[0]!.points = 1;
  corrections[0]!.playerName = '  ';
  expect(parse()).toBeNull();
  corrections[0]!.playerName = 'Alex';
  b.stores.players = [{ id: 'one', name: 'Test 0', profileName: 'a'.repeat(51) }];
  expect(parse()).toBeNull();
  b.stores.players = [];
  expect(parse()).not.toBeNull();
  (b.stores.history as { players: { eliminatedBy?: unknown }[] }[])[0]!.players[0]!.eliminatedBy = {};
  expect(parse()).toBeNull();
});
