import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultPointSystem,
  saveLeague,
  exportLeagueToJSON,
  parseLeagueFile,
  loadGameDays,
  loadGameDaysForLeague,
  loadGameDaysForSeason,
  saveGameDay,
  createGameDayFromResult,
  computeExtendedStandings,
  normalizePlayerName,
  formatLeagueStandingsAsText,
  formatLeagueStandingsAsCSV,
  computeLeaguePlayerStats,
  encodeLeagueStandingsForQR,
  decodeLeagueStandingsFromQR,
  formatLeagueFinancesAsCSV,
} from '../src/domain/logic';
import type { League, GameDay, ExtendedLeagueStanding } from '../src/domain/types';

describe('League Module', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const makeLeague = (overrides?: Partial<League>): League => ({
    id: 'league1',
    name: 'Test League',
    pointSystem: defaultPointSystem(),
    createdAt: new Date().toISOString(),
    ...overrides,
  });

  const makeGameDay = (overrides?: Partial<GameDay>): GameDay => ({
    id: `gd_${Math.random().toString(36).slice(2)}`,
    leagueId: 'league1',
    date: '2025-01-15',
    label: 'Spieltag 1',
    participants: [
      { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 25, netBalance: 15 },
      { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 1, addOnCost: 0, payout: 15, netBalance: -5 },
      { name: 'Charlie', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
    ],
    totalPrizePool: 40,
    totalBuyIns: 40,
    cashBalance: 0,
    ...overrides,
  });

  // === Phase 2 Tests ===

  describe('Guest players', () => {
    it('excludes guests from standings when excludeGuests is true', () => {
      const league = makeLeague();
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Guest1', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10, isGuest: true },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays, { excludeGuests: true });
      expect(standings).toHaveLength(1);
      expect(standings[0].name).toBe('Alice');
    });

    it('includes guests in standings by default', () => {
      const league = makeLeague();
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Guest1', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10, isGuest: true },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings).toHaveLength(2);
    });
  });


  describe('Variable Buy-Ins', () => {
    it('computes netBalance correctly with different buy-ins', () => {
      const league = makeLeague();
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 20, rebuys: 0, addOnCost: 0, payout: 50, netBalance: 30 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 1, addOnCost: 5, payout: 15, netBalance: -10 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      const alice = standings.find(s => s.name === 'Alice');
      const bob = standings.find(s => s.name === 'Bob');
      expect(alice?.totalCost).toBe(20);
      expect(alice?.netBalance).toBe(30);
      expect(bob?.totalCost).toBe(25); // 10 + 10 (rebuy) + 5 (addon)
      expect(bob?.netBalance).toBe(-10);
    });

    it('derives totalCost from payout and netBalance for variable rebuy costs', () => {
      const league = makeLeague();
      const gameDays = [
        makeGameDay({ participants: [
          // This mirrors a game day created from a result with rebuyCost lower than buyIn.
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 2, addOnCost: 3, payout: 30, netBalance: 7 },
        ]}),
      ];

      const standings = computeExtendedStandings(league, gameDays);
      const bob = standings.find(s => s.name === 'Bob');

      // Cost must match recorded economics: payout - net = 30 - 7 = 23.
      expect(bob?.totalCost).toBe(23);
      expect(bob?.netBalance).toBe(7);
    });
  });


  describe('Point Corrections', () => {
    it('adds corrections to standings points', () => {
      const league = makeLeague({
        corrections: [
          { id: 'c1', playerName: 'Alice', points: 3, reason: 'Bonus', date: '2025-01-01' },
        ],
      });
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings[0].points).toBe(13); // 10 + 3 correction
      expect(standings[0].corrections).toBe(3);
    });

    it('applies negative corrections', () => {
      const league = makeLeague({
        corrections: [
          { id: 'c1', playerName: 'Alice', points: -2, reason: 'Penalty', date: '2025-01-01' },
        ],
      });
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings[0].points).toBe(8); // 10 - 2
      expect(standings[0].corrections).toBe(-2);
    });

    it('applies multiple corrections for same player', () => {
      const league = makeLeague({
        corrections: [
          { id: 'c1', playerName: 'Alice', points: 2, reason: 'Bonus', date: '2025-01-01' },
          { id: 'c2', playerName: 'Alice', points: -1, reason: 'Penalty', date: '2025-01-02' },
        ],
      });
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings[0].points).toBe(11); // 10 + 2 - 1
      expect(standings[0].corrections).toBe(1);
    });
  });


  describe('Tiebreaker Configuration', () => {
    it('breaks tie using cashes criterion', () => {
      const league = makeLeague({
        tiebreaker: { criteria: ['cashes'] },
      });
      const gameDays = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 15, netBalance: 5 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'Alice', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Charlie', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 15, netBalance: 5 },
        ]}),
      ];
      // Alice: 15pts, Bob: 17pts, Charlie: 7pts
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings[0].name).toBe('Bob');
      expect(standings[0].rank).toBe(1);
    });

    it('uses headToHead tiebreaker', () => {
      const league = makeLeague({
        tiebreaker: { criteria: ['headToHead'] },
      });
      // Both get same points across 2 game days
      const gameDays = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'Alice', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      // Both have 17pts — tied. H2H is 1-1. Falls through to default.
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings).toHaveLength(2);
      expect(standings[0].points).toBe(standings[1].points);
    });

    it('uses lastResult tiebreaker to break tie', () => {
      const league = makeLeague({
        tiebreaker: { criteria: ['lastResult'] },
      });
      const gameDays = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'Alice', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      // Both have 17pts. Last GD: Alice 2nd, Bob 1st → Bob should be ranked higher
      const standings = computeExtendedStandings(league, gameDays);
      expect(standings[0].name).toBe('Bob');
    });
  });


  describe('Season filtering', () => {
    it('loadGameDaysForSeason filters by seasonId', () => {
      saveGameDay(makeGameDay({ id: 'gd1', leagueId: 'league1', seasonId: 's1' }));
      saveGameDay(makeGameDay({ id: 'gd2', leagueId: 'league1', seasonId: 's2' }));
      saveGameDay(makeGameDay({ id: 'gd3', leagueId: 'league1', seasonId: 's1' }));
      const s1Days = loadGameDaysForSeason('league1', 's1');
      expect(s1Days).toHaveLength(2);
      expect(s1Days.every(gd => gd.seasonId === 's1')).toBe(true);
    });

    it('standings can be computed per season', () => {
      const league = makeLeague();
      const s1Days = [
        makeGameDay({ seasonId: 's1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const s2Days = [
        makeGameDay({ seasonId: 's2', participants: [
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const s1Standings = computeExtendedStandings(league, s1Days);
      expect(s1Standings).toHaveLength(1);
      expect(s1Standings[0].name).toBe('Alice');

      const s2Standings = computeExtendedStandings(league, s2Days);
      expect(s2Standings).toHaveLength(1);
      expect(s2Standings[0].name).toBe('Bob');
    });
  });


  describe('Venue support', () => {
    it('saves and loads GameDay with venue', () => {
      const gd = makeGameDay({ venue: 'Pauls Garage' });
      saveGameDay(gd);
      const loaded = loadGameDays();
      expect(loaded[0].venue).toBe('Pauls Garage');
    });
  });


  // ==========================================================================
  // Phase 3: Statistics, Exports, QR, LeagueExport v2
  // ==========================================================================

  describe('League Player Stats', () => {
    it('computes points history with cumulative total', () => {
      const gameDays = [
        makeGameDay({ id: 'gd1', date: '2025-01-01', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
        makeGameDay({ id: 'gd2', date: '2025-01-15', participants: [
          { name: 'Alice', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 10, netBalance: 0 },
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.pointsHistory).toHaveLength(2);
      expect(stats.pointsHistory[0].points).toBe(10);
      expect(stats.pointsHistory[0].cumulative).toBe(10);
      expect(stats.pointsHistory[1].points).toBe(7);
      expect(stats.pointsHistory[1].cumulative).toBe(17);
    });

    it('computes place distribution', () => {
      const gameDays = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
        makeGameDay({ id: 'gd3', participants: [
          { name: 'Alice', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
      ];
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.placeDistribution[1]).toBe(2);
      expect(stats.placeDistribution[3]).toBe(1);
    });

    it('computes streaks', () => {
      const gameDays = [
        makeGameDay({ id: 'gd1', date: '2025-01-01', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
        makeGameDay({ id: 'gd2', date: '2025-01-08', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
        makeGameDay({ id: 'gd3', date: '2025-01-15', participants: [
          { name: 'Alice', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
      ];
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.streaks.bestWin).toBe(2);
      expect(stats.streaks.currentWin).toBe(0);
    });

    it('computes formLast5', () => {
      const gameDays = Array.from({ length: 6 }, (_, i) =>
        makeGameDay({ id: `gd${i}`, date: `2025-01-${String(i + 1).padStart(2, '0')}`, participants: [
          { name: 'Alice', place: i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 5, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: i % 3 === 0 ? 20 : i % 3 === 1 ? 10 : 0, netBalance: 0 },
        ]}),
      );
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.formLast5).toHaveLength(5); // Last 5 only
    });

    it('computes head-to-head records', () => {
      const gameDays = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'Alice', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.headToHead['bob'].wins).toBe(1);
      expect(stats.headToHead['bob'].losses).toBe(1);
    });
  });


  describe('League Exports (Phase 3)', () => {
    it('formatLeagueStandingsAsText includes medals and balance', () => {
      const league = makeLeague({ name: 'Test Liga' });
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      const text = formatLeagueStandingsAsText(league, standings);
      expect(text).toContain('Test Liga');
      expect(text).toContain('Alice');
      expect(text).toContain('Bob');
    });

    it('formatLeagueStandingsAsCSV includes all columns', () => {
      const league = makeLeague();
      const gameDays = [
        makeGameDay({ participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      const csv = formatLeagueStandingsAsCSV(standings);
      expect(csv).toContain('Rank,Name,Points');
      expect(csv).toContain('TotalCost,TotalPayout,NetBalance');
      expect(csv).toContain('"Alice"');
    });

    it('keeps dates with commas and quoted labels in their own CSV columns', () => {
      const day = makeGameDay({ date: 'March 17, 2025', label: 'Final, "A"' });
      expect(formatLeagueFinancesAsCSV([day])).toContain('"March 17, 2025","Final, ""A""",');
      const file = { version: 2, league: makeLeague(), results: [], gameDays: [day] };
      expect(parseLeagueFile(JSON.stringify(file))).not.toBeNull();
      expect(parseLeagueFile(JSON.stringify({ ...file, gameDays: [{ ...day, label: {} }] }))).toBeNull();
    });

    it('formatLeagueFinancesAsCSV includes per-gameday data', () => {
      saveGameDay(makeGameDay({ id: 'gd1', date: '2025-01-01', cashBalance: 5, totalBuyIns: 30, totalPrizePool: 25, leagueId: 'league1' }));
      saveGameDay(makeGameDay({ id: 'gd2', date: '2025-01-08', cashBalance: -3, totalBuyIns: 40, totalPrizePool: 43, leagueId: 'league1' }));
      const gameDays = loadGameDaysForLeague('league1');
      const csv = formatLeagueFinancesAsCSV(gameDays);
      expect(csv).toContain('Date,Label');
      expect(csv).toContain('Cumulative');
    });
  });


  describe('QR Encoding for League Standings', () => {
    it('encodes and decodes league standings round-trip', () => {
      const league = makeLeague({ name: 'Poker Liga' });
      const standings: ExtendedLeagueStanding[] = [
        { name: 'Alice', points: 30, tournaments: 4, wins: 2, cashes: 3, avgPlace: 1.5, bestPlace: 1, totalCost: 40, totalPayout: 80, netBalance: 40, participationRate: 1, knockouts: 5, corrections: 0, rank: 1 },
        { name: 'Bob', points: 20, tournaments: 4, wins: 1, cashes: 2, avgPlace: 2.5, bestPlace: 1, totalCost: 40, totalPayout: 50, netBalance: 10, participationRate: 1, knockouts: 3, corrections: 0, rank: 2 },
      ];
      const hash = encodeLeagueStandingsForQR(league, standings);
      expect(hash).toMatch(/^#ls=/);
      const decoded = decodeLeagueStandingsFromQR(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.leagueName).toBe('Poker Liga');
      expect(decoded!.standings).toHaveLength(2);
      expect(decoded!.standings[0].name).toBe('Alice');
      expect(decoded!.standings[0].points).toBe(30);
      expect(decoded!.standings[1].netBalance).toBe(10);
    });

    it('returns null for invalid hash', () => {
      expect(decodeLeagueStandingsFromQR('#invalid')).toBeNull();
      expect(decodeLeagueStandingsFromQR('')).toBeNull();
    });
  });


  describe('LeagueExport v2', () => {
    it('keeps game day notes local when sharing a league', () => {
      const league = makeLeague();
      saveLeague(league);
      saveGameDay(makeGameDay({ id: 'local', leagueId: league.id, notes: 'PrivateDay' }));
      const json = exportLeagueToJSON(league);
      expect(JSON.parse(json).gameDays[0].id).toBe('local');
      expect(json).not.toContain('PrivateDay');
      expect(loadGameDaysForLeague(league.id)[0]?.notes).toBe('PrivateDay');
    });

    it('exportLeagueToJSON includes gameDays', () => {
      const league = makeLeague();
      saveLeague(league);
      saveGameDay(makeGameDay({ id: 'gd1', leagueId: league.id }));
      const json = exportLeagueToJSON(league);
      const parsed = JSON.parse(json);
      expect(parsed.version).toBe(2);
      expect(parsed.gameDays).toBeDefined();
      expect(parsed.gameDays).toHaveLength(1);
    });

    it('parseLeagueFile handles v1 format (no gameDays)', () => {
      const v1Data = JSON.stringify({
        version: 1,
        league: makeLeague(),
        results: [],
        exportedAt: new Date().toISOString(),
      });
      const parsed = parseLeagueFile(v1Data);
      expect(parsed).not.toBeNull();
      expect(parsed!.gameDays).toEqual([]);
    });

    it('parseLeagueFile handles v2 format with gameDays', () => {
      const v2Data = JSON.stringify({
        version: 2,
        league: makeLeague(),
        results: [],
        gameDays: [makeGameDay({ id: 'gd1' })],
        exportedAt: new Date().toISOString(),
      });
      const parsed = parseLeagueFile(v2Data);
      expect(parsed).not.toBeNull();
      expect(parsed!.gameDays).toHaveLength(1);
    });
  });


  describe('Name normalization', () => {
    it('normalizePlayerName trims and lowercases', () => {
      expect(normalizePlayerName('  Alice  ')).toBe('alice');
      expect(normalizePlayerName('BOB')).toBe('bob');
      expect(normalizePlayerName('Charlie')).toBe('charlie');
    });

    it('standings aggregate case-insensitively', () => {
      const league = makeLeague();
      const gameDays = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'alice', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 10, netBalance: 0 },
        ]}),
      ];
      const standings = computeExtendedStandings(league, gameDays);
      // Should merge into one player
      expect(standings).toHaveLength(1);
      expect(standings[0].tournaments).toBe(2);
      expect(standings[0].points).toBe(17);
    });
  });


  describe('registeredPlayerId population', () => {
    it('createGameDayFromResult populates registeredPlayerId when players match', () => {
      const result = {
        id: 'r1',
        name: 'Test',
        date: '2025-01-01',
        players: [
          { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
          { name: 'Bob', place: 2, payout: 10, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 0 },
        ],
        prizePool: 30,
        buyIn: 10,
        playerCount: 2,
        totalRebuys: 0,
        totalAddOns: 0,
        rebuyEnabled: false,
        bountyEnabled: false,
        bountyAmount: 0,
        elapsedSeconds: 3600,
        leagueId: 'league1',
      } as const;
      const league = makeLeague();
      const registeredPlayers = [
        { id: 'rp_alice', name: 'Alice', createdAt: '2025-01-01', lastPlayedAt: '2025-01-01' },
        { id: 'rp_charlie', name: 'Charlie', createdAt: '2025-01-01', lastPlayedAt: '2025-01-01' },
      ];
      const gd = createGameDayFromResult(result, league, registeredPlayers);
      // Alice should have registeredPlayerId
      const alice = gd.participants.find(p => p.name === 'Alice');
      expect(alice?.registeredPlayerId).toBe('rp_alice');
      // Bob should not (not in registered players)
      const bob = gd.participants.find(p => p.name === 'Bob');
      expect(bob?.registeredPlayerId).toBeUndefined();
    });

    it('createGameDayFromResult matches case-insensitively', () => {
      const result = {
        id: 'r2',
        name: 'Test',
        date: '2025-01-01',
        players: [
          { name: 'alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
        ],
        prizePool: 20,
        buyIn: 10,
        playerCount: 1,
        totalRebuys: 0,
        totalAddOns: 0,
        rebuyEnabled: false,
        bountyEnabled: false,
        bountyAmount: 0,
        elapsedSeconds: 1800,
      } as const;
      const league = makeLeague();
      const registeredPlayers = [
        { id: 'rp_ALICE', name: 'ALICE', createdAt: '2025-01-01', lastPlayedAt: '2025-01-01' },
      ];
      const gd = createGameDayFromResult(result, league, registeredPlayers);
      expect(gd.participants[0].registeredPlayerId).toBe('rp_ALICE');
    });

    it('createGameDayFromResult works without registeredPlayers param', () => {
      const result = {
        id: 'r3',
        name: 'Test',
        date: '2025-01-01',
        players: [
          { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
        ],
        prizePool: 20,
        buyIn: 10,
        playerCount: 1,
        totalRebuys: 0,
        totalAddOns: 0,
        rebuyEnabled: false,
        bountyEnabled: false,
        bountyAmount: 0,
        elapsedSeconds: 1800,
      } as const;
      const league = makeLeague();
      const gd = createGameDayFromResult(result, league);
      // Should not have registeredPlayerId when no players provided
      expect(gd.participants[0].registeredPlayerId).toBeUndefined();
    });
  });
});
