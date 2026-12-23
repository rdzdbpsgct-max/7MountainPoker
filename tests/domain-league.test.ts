import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultPointSystem,
  computeLeagueStandings,
  loadLeagues,
  saveLeague,
  deleteLeague,
  formatLeagueAsText,
  exportLeagueToJSON,
  parseLeagueFile,
  extractLeagueConfig,
  saveGameDay,
  computeExtendedStandings,
  initStorage,
  resetStorage,
  computeHeadToHeadMatrix,
  computeEloRatings,
  computeWeightedPoints,
  getLeaguePlayerNames,
} from '../src/domain/logic';
import type { TournamentConfig, League, TournamentResult, GameDay } from '../src/domain/types';
import { makeConfig } from './domain-fixtures';

// ---------------------------------------------------------------------------
// League — Point System & CRUD
// ---------------------------------------------------------------------------
describe('defaultPointSystem', () => {
  it('returns correct entries', () => {
    const ps = defaultPointSystem();
    expect(ps.entries).toHaveLength(7);
    expect(ps.entries[0]).toEqual({ place: 1, points: 10 });
    expect(ps.entries[6]).toEqual({ place: 7, points: 1 });
  });
});

describe('League CRUD', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('save + load round-trip', () => {
    const league: League = {
      id: 'league_test_1',
      name: 'Friday Night',
      pointSystem: defaultPointSystem(),
      createdAt: new Date().toISOString(),
    };
    saveLeague(league);
    const loaded = loadLeagues();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('Friday Night');
  });

  it('delete removes league', () => {
    const league: League = {
      id: 'league_test_2',
      name: 'Test League',
      pointSystem: defaultPointSystem(),
      createdAt: new Date().toISOString(),
    };
    saveLeague(league);
    expect(loadLeagues()).toHaveLength(1);
    deleteLeague('league_test_2');
    expect(loadLeagues()).toHaveLength(0);
  });

  it('upsert updates existing league', () => {
    const league: League = {
      id: 'league_test_3',
      name: 'Original',
      pointSystem: defaultPointSystem(),
      createdAt: new Date().toISOString(),
    };
    saveLeague(league);
    saveLeague({ ...league, name: 'Updated' });
    const loaded = loadLeagues();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('Updated');
  });
});

describe('computeLeagueStandings', () => {
  it('aggregates correctly', () => {
    const pointSystem = defaultPointSystem();
    const history: TournamentResult[] = [
      {
        id: 'r1', name: 'T1', date: '2024-01-01', playerCount: 3, buyIn: 10,
        prizePool: 30, bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false,
        totalRebuys: 0, addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 3600, levelsPlayed: 8,
        leagueId: 'league_1',
        players: [
          { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 2, bountyEarned: 0, netBalance: 10 },
          { name: 'Bob', place: 2, payout: 10, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 0 },
          { name: 'Carol', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
      },
      {
        id: 'r2', name: 'T2', date: '2024-02-01', playerCount: 3, buyIn: 10,
        prizePool: 30, bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false,
        totalRebuys: 0, addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 3600, levelsPlayed: 8,
        leagueId: 'league_1',
        players: [
          { name: 'Bob', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
          { name: 'Alice', place: 2, payout: 10, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 0 },
          { name: 'Carol', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
      },
    ];

    const standings = computeLeagueStandings('league_1', history, pointSystem);
    expect(standings).toHaveLength(3);

    // Alice: 1st (10pts) + 2nd (7pts) = 17pts
    const alice = standings.find(s => s.name === 'Alice');
    expect(alice).toBeDefined();
    expect(alice!.points).toBe(17);
    expect(alice!.tournaments).toBe(2);
    expect(alice!.wins).toBe(1);

    // Bob: 2nd (7pts) + 1st (10pts) = 17pts
    const bob = standings.find(s => s.name === 'Bob');
    expect(bob).toBeDefined();
    expect(bob!.points).toBe(17);

    // Carol: 3rd (5pts) + 3rd (5pts) = 10pts
    const carol = standings.find(s => s.name === 'Carol');
    expect(carol).toBeDefined();
    expect(carol!.points).toBe(10);
  });

  it('filters by leagueId', () => {
    const pointSystem = defaultPointSystem();
    const history: TournamentResult[] = [
      {
        id: 'r1', name: 'T1', date: '2024-01-01', playerCount: 2, buyIn: 10,
        prizePool: 20, bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false,
        totalRebuys: 0, addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 3600, levelsPlayed: 8,
        leagueId: 'league_A',
        players: [
          { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
          { name: 'Bob', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
      },
      {
        id: 'r2', name: 'T2', date: '2024-01-02', playerCount: 2, buyIn: 10,
        prizePool: 20, bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false,
        totalRebuys: 0, addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 3600, levelsPlayed: 8,
        leagueId: 'league_B',
        players: [
          { name: 'Carol', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
          { name: 'Dave', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
      },
    ];

    const standingsA = computeLeagueStandings('league_A', history, pointSystem);
    expect(standingsA).toHaveLength(2);
    expect(standingsA.map(s => s.name).sort()).toEqual(['Alice', 'Bob']);

    const standingsB = computeLeagueStandings('league_B', history, pointSystem);
    expect(standingsB).toHaveLength(2);
    expect(standingsB.map(s => s.name).sort()).toEqual(['Carol', 'Dave']);
  });
});

describe('formatLeagueAsText', () => {
  it('produces expected output', () => {
    const league: League = {
      id: 'league_1',
      name: 'Friday League',
      pointSystem: defaultPointSystem(),
      createdAt: '2024-01-01',
    };
    const standings = [
      { name: 'Alice', points: 17, tournaments: 2, wins: 1, cashes: 2, avgPlace: 1.5, bestPlace: 1 },
      { name: 'Bob', points: 10, tournaments: 2, wins: 0, cashes: 1, avgPlace: 2.5, bestPlace: 2 },
    ];
    const text = formatLeagueAsText(league, standings);
    expect(text).toContain('Friday League');
    expect(text).toContain('Alice');
    expect(text).toContain('17 Pts');
    expect(formatLeagueAsText(league, standings, 'de')).toContain('17 Pkt. (2 T, 1 S)');
    expect(text).toContain('Bob');
  });
});

// ---------------------------------------------------------------------------
// League Export / Import
// ---------------------------------------------------------------------------
describe('League Export / Import', () => {
  it('exportLeagueToJSON returns valid JSON with league and results', () => {
    const league: League = {
      id: 'test-league',
      name: 'Friday Night',
      pointSystem: { entries: [{ place: 1, points: 10 }] },
      createdAt: '2024-01-01T00:00:00.000Z',
    };
    const json = exportLeagueToJSON(league);
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(2);
    expect(parsed.league.id).toBe('test-league');
    expect(parsed.league.name).toBe('Friday Night');
    expect(Array.isArray(parsed.results)).toBe(true);
    expect(typeof parsed.exportedAt).toBe('string');
  });

  it('parseLeagueFile round-trip returns same league data', () => {
    const league: League = {
      id: 'rt-league',
      name: 'Round Trip',
      pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 7 }] },
      createdAt: '2024-06-01T00:00:00.000Z',
    };
    const json = exportLeagueToJSON(league);
    const parsed = parseLeagueFile(json);
    expect(parsed).not.toBeNull();
    expect(parsed!.league.name).toBe('Round Trip');
    expect(parsed!.league.pointSystem.entries).toHaveLength(2);
  });

  it('parseLeagueFile returns null for invalid input', () => {
    expect(parseLeagueFile('')).toBeNull();
    expect(parseLeagueFile('{}')).toBeNull();
    expect(parseLeagueFile('{"league": {}}')).toBeNull();
    expect(parseLeagueFile('not json')).toBeNull();
    expect(parseLeagueFile('{"league": {"id": "x", "name": "y"}}')).toBeNull(); // missing results
  });

  it('parseLeagueFile accepts valid export with results', () => {
    const payload = {
      version: 1,
      league: { id: 'l1', name: 'Test', pointSystem: { entries: [] }, createdAt: '2024-01-01T00:00:00.000Z' },
      results: [{ id: 'r1', leagueId: 'l1', name: 'T1', date: '2024-01-01', playerCount: 6, buyIn: 10, prizePool: 60, players: [], bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0, addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 3600, levelsPlayed: 5 }],
      exportedAt: '2024-01-01T00:00:00.000Z',
    };
    const result = parseLeagueFile(JSON.stringify(payload));
    expect(result).not.toBeNull();
    expect(result!.results).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
describe('extractLeagueConfig', () => {
  it('removes per-tournament fields (players, dealerIndex, tables, leagueId)', () => {
    const config = makeConfig({
      name: 'League Night',
      levels: [{ type: 'level', duration: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 20,
      startingChips: 30000,
    });
    config.players = [{ id: '1', name: 'Alice', rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 }];
    config.dealerIndex = 2;
    config.leagueId = 'league_123';
    config.tables = [{ id: 't1', name: 'Table 1', maxSeats: 10, seats: [], status: 'active', dealerSeat: null }];

    const extracted = extractLeagueConfig(config);
    expect(extracted).not.toHaveProperty('players');
    expect(extracted).not.toHaveProperty('dealerIndex');
    expect(extracted).not.toHaveProperty('tables');
    expect(extracted).not.toHaveProperty('leagueId');
    expect(extracted).toHaveProperty('name', 'League Night');
    expect(extracted).toHaveProperty('buyIn', 20);
    expect(extracted).toHaveProperty('startingChips', 30000);
    expect(extracted).toHaveProperty('levels');
    expect(extracted).toHaveProperty('payout');
    expect(extracted).toHaveProperty('rebuy');
  });

  it('preserves multiTable config field', () => {
    const config = makeConfig({
      name: 'MT League',
      levels: [{ type: 'level', duration: 600, smallBlind: 25, bigBlind: 50 }],
    });
    config.multiTable = { seatsPerTable: 8, dissolveThreshold: 3, autoBalanceOnElimination: true };
    const extracted = extractLeagueConfig(config);
    expect(extracted).toHaveProperty('multiTable');
    expect((extracted as TournamentConfig).multiTable?.seatsPerTable).toBe(8);
  });

  it('league with defaultConfig saves and loads via CRUD', () => {
    const leagueConfig = extractLeagueConfig(makeConfig({
      name: 'Config League',
      levels: [{ type: 'level', duration: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 15,
    }));
    const league: League = {
      id: 'league_with_config',
      name: 'Config League',
      pointSystem: defaultPointSystem(),
      createdAt: new Date().toISOString(),
      defaultConfig: leagueConfig,
    };
    saveLeague(league);
    const loaded = loadLeagues();
    const found = loaded.find(l => l.id === 'league_with_config');
    expect(found).toBeDefined();
    expect(found!.defaultConfig).toBeDefined();
    expect(found!.defaultConfig!.buyIn).toBe(15);
  });

  it('league export/import preserves defaultConfig', () => {
    const leagueConfig = extractLeagueConfig(makeConfig({
      name: 'Export Test',
      levels: [{ id: 'level1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 25,
    }));
    const league: League = {
      id: 'export_config',
      name: 'Export Config',
      pointSystem: defaultPointSystem(),
      createdAt: new Date().toISOString(),
      defaultConfig: { ...leagueConfig, buyIn: 25 },
    };
    saveLeague(league);
    const json = exportLeagueToJSON(league);
    const parsed = parseLeagueFile(json);
    expect(parsed).not.toBeNull();
    expect(parsed!.league.defaultConfig).toBeDefined();
    expect(parsed!.league.defaultConfig!.buyIn).toBe(25);
    expect(parsed!.league.defaultConfig!.levels).toEqual(leagueConfig.levels);
  });

  it('parseLeagueFile handles league without defaultConfig (backward compat)', () => {
    const payload = {
      version: 1,
      league: { id: 'old', name: 'Old League', pointSystem: { entries: [] }, createdAt: '2024-01-01' },
      results: [],
      exportedAt: '2024-01-01',
    };
    const parsed = parseLeagueFile(JSON.stringify(payload));
    expect(parsed).not.toBeNull();
    expect(parsed!.league.defaultConfig).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Extended League: Head-to-Head, ELO, Weighted Points
// ---------------------------------------------------------------------------

describe('Extended League', () => {
  function mockGameDay(
    id: string,
    leagueId: string,
    date: string,
    participants: Array<{ name: string; place: number; points: number }>,
  ): GameDay {
    return {
      id,
      leagueId,
      date,
      participants: participants.map((p) => ({
        name: p.name,
        place: p.place,
        points: p.points,
        buyIn: 10,
        rebuys: 0,
        addOnCost: 0,
        payout: p.place === 1 ? 30 : 0,
        netBalance: p.place === 1 ? 20 : -10,
      })),
      totalPrizePool: 30,
      totalBuyIns: 30,
      cashBalance: 0,
    };
  }

  const gd1 = mockGameDay('gd1', 'L1', '2026-01-01', [
    { name: 'Alice', place: 1, points: 10 },
    { name: 'Bob', place: 2, points: 7 },
    { name: 'Charlie', place: 3, points: 5 },
  ]);

  const gd2 = mockGameDay('gd2', 'L1', '2026-01-08', [
    { name: 'Bob', place: 1, points: 10 },
    { name: 'Charlie', place: 2, points: 7 },
    { name: 'Alice', place: 3, points: 5 },
  ]);

  const baseLeague: League = {
    id: 'L1',
    name: 'Test League',
    pointSystem: {
      entries: [
        { place: 1, points: 10 },
        { place: 2, points: 7 },
        { place: 3, points: 5 },
      ],
    },
    createdAt: '2026-01-01T00:00:00Z',
  };

  describe('computeHeadToHeadMatrix', () => {
    it('computes wins/losses/meetings/winRate for 3 players across 2 game days', () => {
      const result = computeHeadToHeadMatrix([gd1, gd2]);
      expect(result.players).toHaveLength(3);

      // Find Alice and Bob indices
      const ai = result.players.indexOf('Alice');
      const bi = result.players.indexOf('Bob');
      const ci = result.players.indexOf('Charlie');
      expect(ai).toBeGreaterThanOrEqual(0);
      expect(bi).toBeGreaterThanOrEqual(0);
      expect(ci).toBeGreaterThanOrEqual(0);

      // Alice vs Bob: gd1 Alice wins, gd2 Bob wins -> 1-1
      const aliceVsBob = result.matrix[ai][bi]!;
      expect(aliceVsBob.meetings).toBe(2);
      expect(aliceVsBob.wins).toBe(1);
      expect(aliceVsBob.losses).toBe(1);
      expect(aliceVsBob.winRate).toBe(0.5);

      // Alice vs Charlie: gd1 Alice wins, gd2 Charlie wins -> 1-1
      const aliceVsCharlie = result.matrix[ai][ci]!;
      expect(aliceVsCharlie.meetings).toBe(2);
      expect(aliceVsCharlie.wins).toBe(1);
      expect(aliceVsCharlie.losses).toBe(1);
    });

    it('filters to specified players when filterPlayers provided', () => {
      const result = computeHeadToHeadMatrix([gd1, gd2], ['Alice', 'Bob']);
      expect(result.players).toHaveLength(2);
      expect(result.players).toContain('Alice');
      expect(result.players).toContain('Bob');
      // Charlie should not be in the matrix
      expect(result.players).not.toContain('Charlie');
    });

    it('has null diagonal entries', () => {
      const result = computeHeadToHeadMatrix([gd1, gd2]);
      for (let i = 0; i < result.players.length; i++) {
        expect(result.matrix[i][i]).toBeNull();
      }
    });
  });

  describe('computeEloRatings', () => {
    it('produces ratings that diverge from start after 2 game days', () => {
      const ratings = computeEloRatings([gd1, gd2]);
      const alice = ratings.get('alice')!;
      const bob = ratings.get('bob')!;
      const charlie = ratings.get('charlie')!;
      // All should exist
      expect(alice).toBeDefined();
      expect(bob).toBeDefined();
      expect(charlie).toBeDefined();
      // Not all equal to start (1200)
      const allEqual = alice === 1200 && bob === 1200 && charlie === 1200;
      expect(allEqual).toBe(false);
    });

    it('gives higher rating to winner and lower to loser in single game day', () => {
      const singleGd = mockGameDay('gd_single', 'L1', '2026-01-01', [
        { name: 'Winner', place: 1, points: 10 },
        { name: 'Loser', place: 2, points: 7 },
      ]);
      const ratings = computeEloRatings([singleGd]);
      expect(ratings.get('winner')!).toBeGreaterThan(1200);
      expect(ratings.get('loser')!).toBeLessThan(1200);
    });

    it('uses default params when none provided', () => {
      const ratings = computeEloRatings([gd1]);
      // Should not throw and should return results
      expect(ratings.size).toBe(3);
    });
  });

  describe('computeWeightedPoints', () => {
    it('gives higher weight to more recent tournaments', () => {
      const wp = computeWeightedPoints([gd1, gd2], baseLeague.pointSystem, 0.5);
      // gd1 is older (index 0), weight = 0.5^(2-1-0) = 0.5
      // gd2 is newer (index 1), weight = 0.5^(2-1-1) = 1.0
      // Alice: gd1=10*0.5 + gd2=5*1.0 = 10.0
      // Bob: gd1=7*0.5 + gd2=10*1.0 = 13.5
      expect(wp.get('alice')).toBeCloseTo(10.0);
      expect(wp.get('bob')).toBeCloseTo(13.5);
    });

    it('with decayFactor 1.0 equals simple sum of points', () => {
      const wp = computeWeightedPoints([gd1, gd2], baseLeague.pointSystem, 1.0);
      // Alice: 10 + 5 = 15
      // Bob: 7 + 10 = 17
      // Charlie: 5 + 7 = 12
      expect(wp.get('alice')).toBeCloseTo(15);
      expect(wp.get('bob')).toBeCloseTo(17);
      expect(wp.get('charlie')).toBeCloseTo(12);
    });
  });

  describe('computeExtendedStandings with ranking algorithms', () => {
    it('populates eloRating when rankingAlgorithm is elo', () => {
      const league: League = { ...baseLeague, rankingAlgorithm: 'elo' };
      const standings = computeExtendedStandings(league, [gd1, gd2]);
      expect(standings.length).toBe(3);
      for (const s of standings) {
        expect(s.eloRating).toBeDefined();
        expect(typeof s.eloRating).toBe('number');
      }
      // Should be sorted by ELO descending
      for (let i = 1; i < standings.length; i++) {
        expect(standings[i - 1].eloRating!).toBeGreaterThanOrEqual(standings[i].eloRating!);
      }
    });

    it('sets meetsMinParticipation based on minParticipation threshold', () => {
      const league: League = { ...baseLeague, minParticipation: 2 };
      // gd3 has only Alice and Bob (Charlie absent)
      const gd3 = mockGameDay('gd3', 'L1', '2026-01-15', [
        { name: 'Alice', place: 1, points: 10 },
        { name: 'Bob', place: 2, points: 7 },
      ]);
      const standings = computeExtendedStandings(league, [gd1, gd3]);
      const alice = standings.find((s) => s.name === 'Alice')!;
      const charlie = standings.find((s) => s.name === 'Charlie')!;
      // Alice: 2 game days, meets threshold
      expect(alice.meetsMinParticipation).toBe(true);
      // Charlie: 1 game day, does not meet threshold
      expect(charlie.meetsMinParticipation).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// getLeaguePlayerNames
// ---------------------------------------------------------------------------

describe('getLeaguePlayerNames', () => {
  beforeEach(() => {
    resetStorage();
    initStorage();
  });

  it('returns empty array for league with no game days', () => {
    const names = getLeaguePlayerNames('nonexistent-league');
    expect(names).toEqual([]);
  });

  it('extracts and deduplicates player names from game days', () => {
    const league = saveLeague({
      id: 'test-league-players',
      name: 'Test Liga',
      pointSystem: defaultPointSystem(),
    } as ReturnType<typeof saveLeague>);

    // Create two game days with overlapping players
    saveGameDay({
      id: 'gd1',
      leagueId: league.id,
      date: '2025-01-01',
      participants: [
        { name: 'Alice', place: 1, points: 10, buyIn: 10, payout: 30 },
        { name: 'Bob', place: 2, points: 7, buyIn: 10, payout: 15 },
      ],
    } as Parameters<typeof saveGameDay>[0]);

    saveGameDay({
      id: 'gd2',
      leagueId: league.id,
      date: '2025-01-08',
      participants: [
        { name: 'Alice', place: 1, points: 10, buyIn: 10, payout: 30 },
        { name: 'Charlie', place: 2, points: 7, buyIn: 10, payout: 15 },
      ],
    } as Parameters<typeof saveGameDay>[0]);

    const names = getLeaguePlayerNames(league.id);
    expect(names).toEqual(['Alice', 'Bob', 'Charlie']); // sorted, deduplicated
  });
});
