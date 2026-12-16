import { generateKeyPairSync, sign, webcrypto } from 'node:crypto';
import { buildTournamentResult, computeSettlement, createSeries, defaultConfig, defaultPlayers, defaultPointSystem,
  defaultSettings, encodeResult7mpx, finalizeTournament, getCached, importLeague, initStorage, isTournamentFinished,
  json7mpxFromHash, parseFullBackup, createFullBackup, resetStorage, saveCheckpoint, saveLeague, saveSeries, to7mpxHash,
  verifyLicenseKey, parseLicenseKey, deleteTournamentResult, loadAudioBytes, hasAudioFile, setCachedItem } from '../src/domain/logic';
import { freshTournament } from '../src/domain/startPlan';

beforeEach(async () => { await initStorage(); });

function configFor(count: number) {
  const config = defaultConfig();
  config.buyIn = 5;
  config.payout = { mode: 'percent', entries: [{ place: 1, value: 100 }] };
  config.players = defaultPlayers(count).map((player, index) => ({
    ...player, status: index === 0 ? 'active' : 'eliminated', placement: index === 0 ? null : index + 1,
  }));
  return config;
}

it('credits a paid eliminated player exactly once and keeps payment data local', () => {
  const config = configFor(8);
  const payer = config.players[4]!;
  payer.paidAmount = 5;
  const result = buildTournamentResult(config, 400, 2);
  const settlement = computeSettlement(result);
  expect(settlement.payments).toEqual({ paid: 5, open: 35 });
  expect(settlement.bank).toBe(-5);
  expect(settlement.transfers.some(t => t.from === payer.name)).toBe(false);
  expect(encodeResult7mpx(result)).not.toMatch(/paidAmount|entryPayments/);
});

it('accounts for multiple entries, bounty and a deal, and resets every entry on restart', () => {
  const config = configFor(2);
  config.bounty = { enabled: true, type: 'fixed', amount: 1 };
  const lost = config.players[1]!;
  lost.paidAmount = 6;
  lost.placement = 3;
  const first = config.players[0]!;
  first.knockouts = 1;
  first.status = 'eliminated';
  first.placement = 1;
  first.dealPayout = 8;
  config.players.push({ ...lost, id: 'second', originalPlayerId: lost.id, paidAmount: 0, placement: 2, dealPayout: 7 });
  expect(isTournamentFinished(config.players)).toBe(true);
  const result = buildTournamentResult(config, 150, 2);
  expect(result.players).toHaveLength(2);
  const payer = result.players.find(p => p.name === lost.name)!;
  expect(payer).toMatchObject({ entryCount: 2, totalCost: 12, paidAmount: 6, netBalance: -4 });
  expect(payer.entryPayments?.map(entry => entry.open)).toEqual([0, 600]);
  expect(result.players.reduce((sum, p) => sum + p.netBalance, 0)).toBe(0);
  const next = freshTournament(config);
  expect(next.players).toHaveLength(2);
  expect(next.players.every(p => p.status === 'active' && p.paidAmount === undefined && p.dealPayout === undefined && !p.knockouts)).toBe(true);
});

it('saves corrected results, league and series together once, retaining links after reload', async () => {
  const config = configFor(6);
  const league = saveLeague({ id: 'league', name: 'Liga', pointSystem: defaultPointSystem(), createdAt: new Date().toISOString() });
  const series = createSeries('Series', '2026-01-01');
  saveSeries(series);
  config.leagueId = league.id;
  config.seriesId = series.id;
  const result = buildTournamentResult(config, 300, 2);
  await finalizeTournament(result, config, String);
  const day = getCached('gameDays')[0]!.id;
  await finalizeTournament({ ...result, elapsedSeconds: 301 }, config, String);
  await resetStorage();
  await initStorage();
  expect(getCached('history')).toHaveLength(1);
  expect(getCached('history')[0]?.elapsedSeconds).toBe(301);
  expect(getCached('gameDays')).toHaveLength(1);
  expect(getCached('gameDays')[0]).toMatchObject({ id: day, tournamentResultId: result.id });
  expect(getCached('series')[0]?.tournamentIds).toEqual([result.id]);
  expect(parseFullBackup(JSON.stringify(createFullBackup('7.9.0')))).not.toBeNull();
  deleteTournamentResult(result.id);
  expect(getCached('gameDays')[0]?.tournamentResultId).toBeUndefined();
  expect(getCached('series')[0]?.tournamentIds).toEqual([]);
});

it('does not clear a recoverable checkpoint if finalization fails', async () => {
  const config = configFor(3);
  const result = buildTournamentResult(config, 180, 1);
  saveCheckpoint({ version: 1, tournamentId: result.id, config: freshTournament(config), settings: defaultSettings(),
    timer: { currentLevelIndex: 0, remainingSeconds: 234 }, savedAt: new Date().toISOString() });
  await resetStorage();
  await initStorage();
  const original = IDBObjectStore.prototype.put;
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) {
    if (this.name === 'history') throw new DOMException('Quota', 'QuotaExceededError');
    return original.call(this, value, key);
  });
  try {
    await expect(finalizeTournament(result, config, String)).rejects.toThrow();
  } finally { spy.mockRestore(); }
  await resetStorage();
  await initStorage();
  expect(getCached('history')).toHaveLength(0);
  expect(getCached('checkpoint')?.tournamentId).toBe(result.id);
});

it('retains all 220 league results and rewrites every linked day', async () => {
  const league = { id: 'l', name: 'Liga', pointSystem: defaultPointSystem(), createdAt: new Date().toISOString() };
  const result = buildTournamentResult(configFor(2), 180, 1);
  const results = Array.from({ length: 220 }, (_, n) => ({ ...result, id: String(n), leagueId: league.id }));
  const days = results.map(r => ({ id: 'd' + r.id, tournamentResultId: r.id, leagueId: league.id, participants: [],
    date: result.date, totalBuyIns: 10, totalPrizePool: 10, cashBalance: 0 }));
  const imported = await importLeague({ version: 2, league, results, gameDays: days, exportedAt: result.date });
  await resetStorage();
  await initStorage();
  const ids = new Set(getCached('history').map(r => r.id));
  expect(ids.size).toBe(220);
  expect(getCached('gameDays')).toHaveLength(220);
  expect(getCached('gameDays').every(day => day.leagueId === imported.id && ids.has(day.tournamentResultId!))).toBe(true);
});

it('rejects compressed or Unicode payloads beyond 64 KiB', () => {
  for (const body of ['x'.repeat(65537), 'ä'.repeat(36000)]) {
    const json = JSON.stringify({ fmt: '7mpx', kind: 'template', v: 1, payload: { name: body } });
    expect(json7mpxFromHash(to7mpxHash(json))).toBeNull();
  }
});

it('loads audio keys at boot, then bytes only on demand', async () => {
  setCachedItem('customAudio', { id: 'file', name: 'Test', mimeType: 'audio/mpeg', data: new ArrayBuffer(16), size: 16, createdAt: '2026-01-01' });
  await resetStorage();
  await initStorage();
  expect(hasAudioFile('file')).toBe(true);
  expect(getCached('customAudio')).toHaveLength(0);
  await loadAudioBytes(true);
  expect(getCached('customAudio')[0]?.data.byteLength).toBe(16);
});

it('accepts a signed P-256 license and rejects changed or obsolete licenses', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  vi.stubGlobal('crypto', webcrypto);
  vi.stubEnv('VITE_LICENSE_PUBLIC_KEY', publicKey.export({ type: 'spki', format: 'der' }).toString('base64'));
  try {
    const body = '7MP-PREMIUM-0';
    const key = body + '-' + sign('sha256', Buffer.from(body), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('hex');
    expect(await verifyLicenseKey(key)).toBe(true);
    expect(await verifyLicenseKey(key.replace('PREMIUM', 'PRO'))).toBe(false);
    expect(await verifyLicenseKey('7MP-PREMIUM-0-AABBCCDDEEFF')).toBe(false);
    expect(parseLicenseKey('7MP-PREMIUM-20260431-AABBCCDDEEFF')).toBeNull();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

describe('fallback writes when IndexedDB is unavailable', () => {
  beforeEach(async () => {
    await resetStorage();
    localStorage.clear();
    vi.stubGlobal('indexedDB', undefined);
    await initStorage();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    await resetStorage();
    localStorage.clear();
  });

  it.each(['poker-timer-gamedays', 'poker-timer-fallback-updated', 'poker-timer-checkpoint'])(
    'keeps the previous data on disk if writing %s fails, then saves once on retry',
    async blocked => {
      const config = configFor(3);
      config.leagueId = saveLeague({ id: 'club', name: 'League', pointSystem: defaultPointSystem(), createdAt: new Date().toISOString() }).id;
      const previous = buildTournamentResult(configFor(2), 90, 1);
      await finalizeTournament(previous, configFor(2), String);
      const result = buildTournamentResult(config, 180, 1);
      saveCheckpoint({ version: 1, tournamentId: result.id, config: freshTournament(config), settings: defaultSettings(),
        timer: { currentLevelIndex: 0, remainingSeconds: 234 }, savedAt: new Date().toISOString() });
      // Force a distinct recovery timestamp even within the same millisecond.
      localStorage.setItem('poker-timer-fallback-updated', '123');
      const snapshot = { ...localStorage };
      const target = blocked === 'poker-timer-checkpoint' ? 'removeItem' : 'setItem';
      const original = Storage.prototype[target];
      const spy = vi.spyOn(Storage.prototype, target).mockImplementation(function(this: Storage, key: string, value?: string) {
        if (key === blocked) throw new DOMException('Full', 'QuotaExceededError');
        original.call(this, key, value!);
      });
      try {
        await expect(finalizeTournament(result, config, String)).rejects.toThrow();
      } finally { spy.mockRestore(); }
      await resetStorage();
      await initStorage();
      expect(getCached('history').map(r => r.id)).toEqual([previous.id]);
      expect(getCached('checkpoint')?.tournamentId).toBe(result.id);
      expect(getCached('gameDays')).toHaveLength(0);
      expect({ ...localStorage }).toEqual(snapshot);
      await finalizeTournament(result, config, String);
      await resetStorage();
      await initStorage();
      expect(getCached('history').map(r => r.id)).toEqual([result.id, previous.id]);
      expect(getCached('gameDays').map(d => d.tournamentResultId)).toEqual([result.id]);
      expect(getCached('checkpoint')).toBeNull();
    },
  );
});
