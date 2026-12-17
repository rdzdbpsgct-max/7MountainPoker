import {
  buildTournamentResult, computePlayerStats, computePlayerTrends, createFullBackup, createSeries, createTable,
  computeExtendedStandings, playerSeasonSummary, defaultConfig, defaultPlayers, defaultSettings, getCached, historyByCurrency, initStorage, parseFullBackup, restoreFullBackup, saveSeries, saveTournamentResult,
} from '../src/domain/logic';
import type { TournamentCheckpoint } from '../src/domain/types';

function game() {
  const config = defaultConfig();
  config.buyIn = 5;
  config.bounty = { enabled: true, type: 'fixed', amount: 1 };
  const [a, b] = defaultPlayers(2);
  config.players = [{ ...a!, name: 'Al' }, { ...b!, name: 'Bo', status: 'eliminated', placement: 3 },
    { ...b!, name: 'Bo', id: 'again', originalPlayerId: b!.id, status: 'eliminated', placement: 2 }];
  return config;
}

function snapshot(): TournamentCheckpoint {
  return { version: 1, savedAt: new Date().toISOString(), config: game(), settings: defaultSettings(),
    timer: { currentLevelIndex: 0, remainingSeconds: 100, wasRunning: false } };
}

function backup() {
  const b = createFullBackup('7.16.0');
  b.stores.checkpoint = snapshot();
  return b;
}

beforeEach(async () => { await initStorage(); });

it('uses the final balance and all entry costs for profit and ROI', () => {
  const result = buildTournamentResult(game(), 120, 1);
  const player = result.players.find(p => p.name === 'Bo')!;
  expect(player.totalCost).toBe(12);
  const [point] = computePlayerTrends([result], 'Bo');
  expect(point?.profit).toBe(player.netBalance);
  expect(point?.roi).toBe(Math.round(player.netBalance / 12 * 100));
});

it('computes historical ROI from the saved balance when no cost field exists', () => {
  const r = buildTournamentResult(game(), 120, 1);
  const player = r.players[0]!;
  delete player.totalCost;
  player.payout = 10;
  player.bountyEarned = 2;
  player.netBalance = 4;
  expect(computePlayerTrends([r], player.name)[0]).toMatchObject({ profit: 4, roi: 50 });
});

it('keeps cents exact for cumulative trends and statistics', () => {
  const history = [0.1, 0.2].map(n => {
    const r = buildTournamentResult(game(), 100, 1);
    r.players = [{ ...r.players[0]!, netBalance: n, payout: n, bountyEarned: 0, totalCost: 0 }];
    return r;
  });
  expect(computePlayerStats(history)[0]?.netBalance).toBe(0.3);
  expect(computePlayerTrends(history, history[0]!.players[0]!.name)[1]?.cumulativeProfit).toBe(0.3);
});

it('accepts a round with a re-entry and reconciled payment rows', () => {
  const b = backup();
  b.stores.history = [buildTournamentResult(game(), 200, 1)];
  expect(parseFullBackup(JSON.stringify(b))).not.toBeNull();
});

it('rejects inconsistent open amounts, entry costs, totals and fractional cents', () => {
  for (const change of ['open', 'due', 'fraction', 'total', 'paid', 'balance']) {
    const b = backup();
    const r = buildTournamentResult(game(), 200, 1);
    const p = r.players[0]!;
    const payment = p.entryPayments![0]!;
    if (change === 'open') payment.open++;
    if (change === 'due') payment.due++;
    if (change === 'fraction') payment.rebuys = 0.1;
    if (change === 'total') p.totalCost = 9;
    if (change === 'paid') p.paidAmount = 2;
    if (change === 'balance') p.netBalance += 1;
    b.stores.history = [r];
    expect(parseFullBackup(JSON.stringify(b)) === null, change).toBe(true);
  }
});

it('rejects a checkpoint that would silently lose a player on resume', () => {
  const b = backup();
  (b.stores.checkpoint as TournamentCheckpoint).config.players[0]!.name = '  ';
  expect(parseFullBackup(JSON.stringify(b)) === null).toBe(true);
});

it('rejects duplicate seats, invalid player links and missing seat objects', () => {
  for (const mode of ['duplicate', 'orphan', 'broken']) {
    const b = backup();
    const { config } = b.stores.checkpoint as TournamentCheckpoint;
    const table = createTable('A', 8);
    table.seats[0]!.playerId = config.players[0]!.id;
    table.seats[1]!.playerId = mode === 'duplicate' ? config.players[0]!.id : 'missing';
    if (mode === 'broken') Object.assign(table.seats, { 1: null });
    config.tables = [table];
    expect(parseFullBackup(JSON.stringify(b)) === null, mode).toBe(true);
  }
});

it('rejects unusable display settings in both saved scopes', () => {
  for (const scope of ['settings', 'checkpoint']) {
    const b = backup();
    const settings = { displayScreens: [null] };
    if (scope === 'settings') b.stores.settings = settings;
    else Object.assign(b.stores.checkpoint as object, { settings });
    expect(parseFullBackup(JSON.stringify(b)) === null, scope).toBe(true);
  }
});

it('does not silently orphan retained series on a partial restore', async () => {
  const b = backup();
  delete b.stores.series;
  const r = buildTournamentResult(game(), 200, 1);
  saveTournamentResult(r);
  saveSeries({ ...createSeries('Cup', '2026-01-01'), tournamentIds: [r.id] });
  await expect(restoreFullBackup(b)).rejects.toThrow();
  expect(getCached('history')[0]?.id).toBe(r.id);
  expect(getCached('series')[0]?.tournamentIds).toEqual([r.id]);
});

it('groups legacy results with EUR and keeps USD separate', () => {
  const r = buildTournamentResult(game(), 120, 1);
  delete r.currency;
  const groups = historyByCurrency([r, { ...r, currency: 'USD' }, { ...r, currency: 'EUR' }]);
  expect(groups.get('EUR')).toHaveLength(2);
  expect(groups.get('USD')).toHaveLength(1);
});

it('preserves overpayments and supports old results without payment details', () => {
  const b = backup();
  const config = game();
  config.players[0]!.paidAmount = 20;
  const r = buildTournamentResult(config, 120, 1);
  delete r.players[1]!.entryPayments;
  b.stores.history = [r];
  expect(parseFullBackup(JSON.stringify(b))).not.toBeNull();
});

it('rejects invalid timer flags and disconnected re-entries', () => {
  for (const change of ['timer', 'entry']) {
    const b = backup();
    const c = b.stores.checkpoint as TournamentCheckpoint;
    if (change === 'timer') Object.assign(c.timer, { wasRunning: 'false' });
    else c.config.players[2]!.originalPlayerId = 'missing';
    expect(parseFullBackup(JSON.stringify(b))).toBeNull();
  }
});

it('keeps series and matching links after an approved partial import', async () => {
  const b = backup();
  delete b.stores.series;
  const r = buildTournamentResult(game(), 200, 1);
  b.stores.history = [r];
  saveSeries({ ...createSeries('Cup', '2026-01-01'), tournamentIds: ['missing', r.id] });
  await restoreFullBackup(b, '', true);
  expect(getCached('series')[0]).toMatchObject({ name: 'Cup', tournamentIds: [r.id] });
  expect(parseFullBackup(JSON.stringify(createFullBackup('7.16.1')))).not.toBeNull();
});


it('offers a non-monetary season comparison even when games have different currencies', () => {
  const league = { id: 'cup', name: 'Cup', createdAt: '2026-01-01', pointSystem: { entries: [{ place: 1, points: 5 }] },
    seasons: [{ id: 's', name: 'Spring', startDate: '2026-01-01' }] };
  const games = (['EUR', 'USD'] as const).map((currency, index) => ({
    id: 'day' + index, currency, leagueId: 'cup', seasonId: 's', date: '2026-01-0' + (index + 1),
    totalPrizePool: 20, totalBuyIns: 20, cashBalance: 0,
    participants: [{ name: 'Al', place: 1, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 }],
  }));
  const summary = playerSeasonSummary(league, games, 's', 'Al');
  expect(summary).toMatchObject({ played: 2, wins: 2, points: 10 });
  expect(JSON.stringify(summary)).not.toMatch(/totalCost|netBalance|totalPayout|buyIn|payout|currency|participants/);
});


it('filters only the financial columns of multi-currency league standings', () => {
  const league = { id: 'cup', name: 'Cup', createdAt: '2026-01-01', pointSystem: { entries: [{ place: 1, points: 5 }] } };
  const games = ([undefined, 'USD'] as const).map((currency, index) => ({
    id: 'day' + index, currency, leagueId: 'cup', date: '2026-01-0' + (index + 1),
    totalPrizePool: 20, totalBuyIns: 20, cashBalance: 0,
    participants: [{ name: 'Al', place: 1, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 }],
  }));
  expect(computeExtendedStandings(league, games, { financeCurrency: 'EUR' })[0])
    .toMatchObject({ points: 10, wins: 2, tournaments: 2, totalCost: 10, totalPayout: 20, netBalance: 10 });
  expect(computeExtendedStandings(league, games, { financeCurrency: 'USD' })[0])
    .toMatchObject({ points: 10, wins: 2, tournaments: 2, totalCost: 10, totalPayout: 20, netBalance: 10 });
});
