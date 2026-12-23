import { describe, it, expect } from 'vitest';
import {
  createSeries,
  addTournamentToSeries,
  removeTournamentFromSeries,
  computeSeriesStandings,
  formatSeriesStandingsAsText,
  formatSeriesStandingsAsCSV,
  parseSeriesFile,
  exportSeriesToJSON,
} from '../src/domain/logic';
import type { TournamentResult, SeriesStanding, TournamentSeries } from '../src/domain/types';
import type { SeriesExport } from '../src/domain/series';

// ---------------------------------------------------------------------------
// Tournament Series
// ---------------------------------------------------------------------------

describe('Tournament Series', () => {
  // helper to create mock TournamentResult
  function mockResult(id: string, players: Array<{ name: string; place: number; payout: number; rebuys: number; addOn: boolean; knockouts: number; netBalance: number; bountyEarned: number }>): TournamentResult {
    return {
      id,
      name: 'Test Tournament',
      date: new Date().toISOString(),
      playerCount: players.length,
      buyIn: 10,
      prizePool: players.length * 10,
      players,
      bountyEnabled: false,
      bountyAmount: 0,
      rebuyEnabled: false,
      totalRebuys: 0,
      addOnEnabled: false,
      totalAddOns: 0,
      elapsedSeconds: 3600,
      levelsPlayed: 5,
    };
  }

  it('createSeries returns valid series', () => {
    const s = createSeries('Weekend Festival', '2026-03-14');
    expect(s.id).toBeTruthy();
    expect(s.name).toBe('Weekend Festival');
    expect(s.tournamentIds).toEqual([]);
    expect(s.rankingMode).toBe('points');
  });

  it('addTournamentToSeries links a result', () => {
    const s = createSeries('Fest', '2026-01-01');
    const linked = addTournamentToSeries(s, 'result-1');
    expect(linked.tournamentIds).toEqual(['result-1']);
    // Adding same ID again is idempotent
    const again = addTournamentToSeries(linked, 'result-1');
    expect(again.tournamentIds).toEqual(['result-1']);
  });

  it('removeTournamentFromSeries unlinks a result', () => {
    let s = createSeries('Fest', '2026-01-01');
    s = addTournamentToSeries(s, 'r1');
    s = addTournamentToSeries(s, 'r2');
    s = removeTournamentFromSeries(s, 'r1');
    expect(s.tournamentIds).toEqual(['r2']);
  });

  it('computeSeriesStandings aggregates across tournaments', () => {
    const s = createSeries('Series', '2026-01-01');
    s.tournamentIds = ['r1', 'r2'];

    const results = [
      mockResult('r1', [
        { name: 'Alice', place: 1, payout: 30, rebuys: 0, addOn: false, knockouts: 2, netBalance: 20, bountyEarned: 0 },
        { name: 'Bob', place: 2, payout: 20, rebuys: 1, addOn: false, knockouts: 1, netBalance: 0, bountyEarned: 0 },
      ]),
      mockResult('r2', [
        { name: 'Bob', place: 1, payout: 30, rebuys: 0, addOn: false, knockouts: 1, netBalance: 20, bountyEarned: 0 },
        { name: 'Alice', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, netBalance: -10, bountyEarned: 0 },
      ]),
    ];

    const standings = computeSeriesStandings(s, results);
    expect(standings.length).toBe(2);

    // Both have 1 win each, Alice has 10+5=15 pts (1st=10, 3rd=5), Bob has 7+10=17 pts (2nd=7, 1st=10)
    const bob = standings.find(st => st.name === 'Bob')!;
    const alice = standings.find(st => st.name === 'Alice')!;
    expect(bob.points).toBe(17);
    expect(alice.points).toBe(15);
    expect(bob.rank).toBe(1);
    expect(alice.rank).toBe(2);
  });

  it('computeSeriesStandings respects minTournaments', () => {
    const s = createSeries('Series', '2026-01-01');
    s.tournamentIds = ['r1', 'r2'];
    s.minTournaments = 2;

    const results = [
      mockResult('r1', [
        { name: 'Alice', place: 1, payout: 30, rebuys: 0, addOn: false, knockouts: 0, netBalance: 20, bountyEarned: 0 },
        { name: 'Bob', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, netBalance: -10, bountyEarned: 0 },
      ]),
      mockResult('r2', [
        { name: 'Bob', place: 1, payout: 30, rebuys: 0, addOn: false, knockouts: 0, netBalance: 20, bountyEarned: 0 },
      ]),
    ];

    const standings = computeSeriesStandings(s, results);
    const alice = standings.find(st => st.name === 'Alice')!;
    const bob = standings.find(st => st.name === 'Bob')!;
    expect(alice.qualified).toBe(false);
    expect(bob.qualified).toBe(true);
    // Bob should be ranked above Alice despite fewer points because qualified first
    expect(bob.rank).toBeLessThan(alice.rank);
  });

  it('computeSeriesStandings returns empty for no matching results', () => {
    const s = createSeries('Series', '2026-01-01');
    s.tournamentIds = ['nonexistent'];
    expect(computeSeriesStandings(s, [])).toEqual([]);
  });

  it('formatSeriesStandingsAsText produces readable output', () => {
    const s = createSeries('Weekend', '2026-03-14');
    const standings: SeriesStanding[] = [
      { name: 'Alice', points: 10, tournaments: 2, wins: 1, cashes: 2, avgPlace: 1.5, bestPlace: 1, totalCost: 20, totalPayout: 40, netBalance: 20, knockouts: 3, rank: 1, qualified: true },
    ];
    const text = formatSeriesStandingsAsText(s, standings);
    expect(text).toContain('Weekend');
    expect(text).toContain('Alice');
    expect(text).toContain('10 Pts');
    expect(text).toContain('Avg. 1.5');
    const german = formatSeriesStandingsAsText(s, standings, 'de');
    expect(german).toContain('14.3.2026');
    expect(german).toContain('10 Pkt., 2 T, Ø 1,5');
  });

  it('formatSeriesStandingsAsCSV includes all columns', () => {
    const s = createSeries('Fest', '2026-01-01');
    const standings: SeriesStanding[] = [
      { name: 'Bob', points: 7, tournaments: 1, wins: 0, cashes: 1, avgPlace: 2, bestPlace: 2, totalCost: 10, totalPayout: 20, netBalance: 10, knockouts: 1, rank: 1, qualified: true },
    ];
    const csv = formatSeriesStandingsAsCSV(s, standings);
    expect(csv).toContain('Rank,Name,Points');
    expect(csv).toContain('"Bob"');
  });

  it('exportSeriesToJSON and parseSeriesFile round-trip', () => {
    const s = createSeries('Round Trip', '2026-01-01');
    s.tournamentIds = ['r1'];
    const results: TournamentResult[] = [
      mockResult('r1', [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, netBalance: 10, bountyEarned: 0 },
      ]),
    ];
    const json = exportSeriesToJSON(s, results);
    const parsed = parseSeriesFile(json);
    expect(parsed).not.toBeNull();
    expect(parsed!.series.name).toBe('Round Trip');
    expect(parsed!.results.length).toBe(1);
  });

  it('parseSeriesFile validates structure', () => {
    expect(parseSeriesFile('invalid')).toBeNull();
    expect(parseSeriesFile('{}')).toBeNull();
    expect(parseSeriesFile('{"version":2}')).toBeNull();

    const valid: SeriesExport = {
      version: 1,
      series: createSeries('Test', '2026-01-01'),
      results: [],
      exportedAt: new Date().toISOString(),
    };
    const parsed = parseSeriesFile(JSON.stringify(valid));
    expect(parsed).not.toBeNull();
    expect(parsed!.series.name).toBe('Test');
  });
});

// ---------------------------------------------------------------------------
// Series Export/Import Round-Trip
// ---------------------------------------------------------------------------
describe('Series Export/Import Round-Trip', () => {
  function makeSeries(overrides?: Partial<TournamentSeries>): TournamentSeries {
    return {
      id: 'series-1',
      name: 'Test Series',
      startDate: '2025-01-01',
      tournamentIds: ['t1', 't2'],
      pointSystem: {
        entries: [
          { place: 1, points: 10 },
          { place: 2, points: 7 },
          { place: 3, points: 5 },
        ],
      },
      rankingMode: 'points',
      createdAt: '2025-01-01T00:00:00.000Z',
      ...overrides,
    };
  }

  it('preserves ranking mode through round-trip (netBalance)', () => {
    const series = makeSeries({ rankingMode: 'netBalance' });
    const json = exportSeriesToJSON(series, []);
    const parsed = parseSeriesFile(json);
    expect(parsed!.series.rankingMode).toBe('netBalance');
  });

  it('preserves ranking mode through round-trip (avgPlace)', () => {
    const series = makeSeries({ rankingMode: 'avgPlace' });
    const json = exportSeriesToJSON(series, []);
    const parsed = parseSeriesFile(json);
    expect(parsed!.series.rankingMode).toBe('avgPlace');
  });

  it('returns null for missing series fields', () => {
    const data = { version: 1, series: { id: 'x' }, results: [] }; // missing name + tournamentIds
    expect(parseSeriesFile(JSON.stringify(data))).toBeNull();
  });

  it('returns null for non-object input', () => {
    expect(parseSeriesFile('"just a string"')).toBeNull();
    expect(parseSeriesFile('null')).toBeNull();
    expect(parseSeriesFile('42')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Series Ranking Modes (computeSeriesStandings)
// ---------------------------------------------------------------------------
describe('Series Ranking Modes', () => {
  function makeSeriesWithMode(mode: 'points' | 'netBalance' | 'avgPlace', tournamentIds: string[], minTournaments?: number): TournamentSeries {
    return {
      id: 'series-rank',
      name: 'Ranking Test',
      startDate: '2025-01-01',
      tournamentIds,
      pointSystem: {
        entries: [
          { place: 1, points: 10 },
          { place: 2, points: 7 },
          { place: 3, points: 5 },
          { place: 4, points: 3 },
        ],
      },
      rankingMode: mode,
      createdAt: '2025-01-01T00:00:00.000Z',
      minTournaments,
    };
  }

  function makeResultFull(id: string, players: { name: string; place: number; payout: number; netBalance: number }[]): TournamentResult {
    return {
      id,
      name: 'T-' + id,
      date: '2025-02-01T10:00:00.000Z',
      playerCount: players.length,
      buyIn: 10,
      prizePool: 40,
      players: players.map(p => ({
        name: p.name,
        place: p.place,
        payout: p.payout,
        rebuys: 0,
        addOn: false,
        knockouts: 0,
        bountyEarned: 0,
        netBalance: p.netBalance,
      })),
      bountyEnabled: false,
      bountyAmount: 0,
      rebuyEnabled: false,
      totalRebuys: 0,
      addOnEnabled: false,
      totalAddOns: 0,
      elapsedSeconds: 1800,
      levelsPlayed: 5,
    };
  }

  it('netBalance mode: ranks by net balance descending', () => {
    const series = makeSeriesWithMode('netBalance', ['t1']);
    const results = [
      makeResultFull('t1', [
        { name: 'Alice', place: 1, payout: 30, netBalance: 20 },
        { name: 'Bob', place: 2, payout: 10, netBalance: 0 },
        { name: 'Charlie', place: 3, payout: 0, netBalance: -10 },
      ]),
    ];

    const standings = computeSeriesStandings(series, results);
    expect(standings[0]!.name).toBe('Alice');
    expect(standings[0]!.netBalance).toBe(20);
    expect(standings[1]!.name).toBe('Bob');
    expect(standings[2]!.name).toBe('Charlie');
    expect(standings[2]!.netBalance).toBe(-10);
  });

  it('avgPlace mode: ranks by average place ascending, tiebreaker by points', () => {
    const series = makeSeriesWithMode('avgPlace', ['t1', 't2']);
    const results = [
      makeResultFull('t1', [
        { name: 'Alice', place: 1, payout: 20, netBalance: 10 },
        { name: 'Bob', place: 3, payout: 0, netBalance: -10 },
      ]),
      makeResultFull('t2', [
        { name: 'Alice', place: 2, payout: 12, netBalance: 2 },
        { name: 'Bob', place: 1, payout: 20, netBalance: 10 },
      ]),
    ];

    const standings = computeSeriesStandings(series, results);
    // Alice avg: 1.5, Bob avg: 2.0
    expect(standings[0]!.name).toBe('Alice');
    expect(standings[0]!.avgPlace).toBe(1.5);
    expect(standings[1]!.name).toBe('Bob');
    expect(standings[1]!.avgPlace).toBe(2);
  });

});
