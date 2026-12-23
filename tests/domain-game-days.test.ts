import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultPointSystem,
  loadGameDays,
  loadGameDaysForLeague,
  saveGameDay,
  deleteGameDay,
  createGameDayFromResult,
  computeExtendedStandings,
  applyTiebreaker,
  computeLeagueFinances,
  getActiveSeason,
  getGameDaysInSeason,
  createSeason,
  normalizePlayerName,
  formatLeagueStandingsAsText,
  formatLeagueStandingsAsCSV,
  computeLeaguePlayerStats,
  encodeLeagueStandingsForQR,
  decodeLeagueStandingsFromQR,
} from '../src/domain/logic';
import type { League, TournamentResult, GameDay, ExtendedLeagueStanding } from '../src/domain/types';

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

  const makeTournamentResult = (overrides?: Partial<TournamentResult>): TournamentResult => ({
    id: 'result1',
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
    leagueId: 'league1',
    ...overrides,
  });

  // --- GameDay CRUD ---

  describe('GameDay CRUD', () => {
    it('saveGameDay stores and loadGameDays retrieves', () => {
      const gd = makeGameDay({ id: 'gd1' });
      saveGameDay(gd);
      const all = loadGameDays();
      expect(all).toHaveLength(1);
      expect(all[0].id).toBe('gd1');
    });

    it('saveGameDay upserts existing game day', () => {
      const gd = makeGameDay({ id: 'gd1', label: 'Spieltag 1' });
      saveGameDay(gd);
      saveGameDay({ ...gd, label: 'Spieltag 1 (updated)' });
      const all = loadGameDays();
      expect(all).toHaveLength(1);
      expect(all[0].label).toBe('Spieltag 1 (updated)');
    });

    it('loadGameDaysForLeague filters by leagueId', () => {
      saveGameDay(makeGameDay({ id: 'gd1', leagueId: 'league1' }));
      saveGameDay(makeGameDay({ id: 'gd2', leagueId: 'league2' }));
      saveGameDay(makeGameDay({ id: 'gd3', leagueId: 'league1' }));
      expect(loadGameDaysForLeague('league1')).toHaveLength(2);
      expect(loadGameDaysForLeague('league2')).toHaveLength(1);
    });

    it('deleteGameDay removes the game day', () => {
      saveGameDay(makeGameDay({ id: 'gd1' }));
      saveGameDay(makeGameDay({ id: 'gd2' }));
      deleteGameDay('gd1');
      expect(loadGameDays()).toHaveLength(1);
      expect(loadGameDays()[0].id).toBe('gd2');
    });

    it('loadGameDays returns empty array for missing key', () => {
      expect(loadGameDays()).toEqual([]);
    });
  });


  // --- createGameDayFromResult ---

  describe('createGameDayFromResult', () => {
    it('correctly maps PlayerResult to GameDayParticipant with points', () => {
      const league = makeLeague();
      const result = makeTournamentResult();
      const gd = createGameDayFromResult(result, league);

      expect(gd.participants).toHaveLength(3);
      expect(gd.participants[0].name).toBe('Alice');
      expect(gd.participants[0].place).toBe(1);
      expect(gd.participants[0].points).toBe(10); // 1st place = 10 points
      expect(gd.participants[1].points).toBe(7);  // 2nd place = 7 points
      expect(gd.participants[2].points).toBe(5);  // 3rd place = 5 points
    });

    it('sets correct totalBuyIns and totalPrizePool', () => {
      const league = makeLeague();
      const result = makeTournamentResult();
      const gd = createGameDayFromResult(result, league);

      expect(gd.totalPrizePool).toBe(30);
      expect(gd.leagueId).toBe('league1');
      expect(gd.tournamentResultId).toBe('result1');
    });

    it('assigns auto-incrementing label', () => {
      const league = makeLeague();
      const result1 = makeTournamentResult({ id: 'r1' });
      const result2 = makeTournamentResult({ id: 'r2' });
      createGameDayFromResult(result1, league);
      const gd2 = createGameDayFromResult(result2, league);
      expect(gd2.label).toBe('Spieltag 2');
    });

    it('assigns zero points for places beyond point system', () => {
      const league = makeLeague({
        pointSystem: { entries: [{ place: 1, points: 10 }] },
      });
      const result = makeTournamentResult();
      const gd = createGameDayFromResult(result, league);
      expect(gd.participants[0].points).toBe(10);
      expect(gd.participants[1].points).toBe(0);
      expect(gd.participants[2].points).toBe(0);
    });

    it('uses rebuyCost from result instead of buyIn for rebuy cost calculation (M07)', () => {
      const league = makeLeague();
      const result = makeTournamentResult({
        buyIn: 10,
        rebuyEnabled: true,
        rebuyCost: 5,   // rebuy costs less than buy-in
        addOnEnabled: true,
        addOnCost: 3,   // add-on costs less than buy-in
        players: [
          { name: 'Alice', place: 1, payout: 30, rebuys: 2, addOn: true, knockouts: 0, bountyEarned: 0, netBalance: 0 },
          { name: 'Bob', place: 2, payout: 0, rebuys: 1, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 0 },
        ],
      });
      const gd = createGameDayFromResult(result, league);
      // Alice: buyIn=10 + 2*5=10 + addOn=3 = 23 total cost, net = 30 + 0 - 23 = 7
      expect(gd.participants[0].netBalance).toBe(7);
      // Bob: buyIn=10 + 1*5=5 + 0 = 15 total cost, net = 0 + 0 - 15 = -15
      expect(gd.participants[1].netBalance).toBe(-15);
    });

    it('falls back to buyIn when rebuyCost is undefined (backward compat, M07)', () => {
      const league = makeLeague();
      // Old tournament result without rebuyCost field
      const result = makeTournamentResult({
        buyIn: 10,
        rebuyEnabled: true,
        // rebuyCost: undefined (old format)
        players: [
          { name: 'Alice', place: 1, payout: 20, rebuys: 1, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 0 },
        ],
      });
      const gd = createGameDayFromResult(result, league);
      // Alice: buyIn=10 + 1*10=10 = 20 total cost (uses buyIn as fallback), net = 20 - 20 = 0
      expect(gd.participants[0].netBalance).toBe(0);
    });

    it('propagates currency from TournamentResult to GameDay', () => {
      const result: TournamentResult = {
        id: 'tr1', name: 'Test', date: new Date().toISOString(),
        playerCount: 2, buyIn: 10, prizePool: 20, bountyEnabled: false, bountyAmount: 0,
        rebuyEnabled: false, totalRebuys: 0, addOnEnabled: false, totalAddOns: 0,
        elapsedSeconds: 3600, levelsPlayed: 5, currency: 'USD',
        players: [
          { name: 'A', place: 1, payout: 15, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0 },
          { name: 'B', place: 2, payout: 5, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0 },
        ],
      };
      const league: League = {
        id: 'l1', name: 'Test League', createdAt: new Date().toISOString(),
        pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 7 }] },
      };
      const gd = createGameDayFromResult(result, league);
      expect(gd.currency).toBe('USD');
    });

    it('defaults GameDay currency to undefined when result has no currency', () => {
      const result: TournamentResult = {
        id: 'tr2', name: 'Test', date: new Date().toISOString(),
        playerCount: 2, buyIn: 10, prizePool: 20, bountyEnabled: false, bountyAmount: 0,
        rebuyEnabled: false, totalRebuys: 0, addOnEnabled: false, totalAddOns: 0,
        elapsedSeconds: 3600, levelsPlayed: 5,
        players: [
          { name: 'A', place: 1, payout: 15, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0 },
          { name: 'B', place: 2, payout: 5, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0 },
        ],
      };
      const league: League = {
        id: 'l1', name: 'Test League', createdAt: new Date().toISOString(),
        pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 7 }] },
      };
      const gd = createGameDayFromResult(result, league);
      expect(gd.currency).toBeUndefined();
    });
  });


  // --- computeExtendedStandings ---

  describe('computeExtendedStandings', () => {
    it('aggregates points, costs, and balance across game days', () => {
      const league = makeLeague();
      const gd1 = makeGameDay({ id: 'gd1', date: '2025-01-15' });
      const gd2 = makeGameDay({
        id: 'gd2',
        date: '2025-01-22',
        participants: [
          { name: 'Alice', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 10, netBalance: 0 },
          { name: 'Bob', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ],
      });

      const standings = computeExtendedStandings(league, [gd1, gd2]);
      const alice = standings.find((s) => s.name === 'Alice')!;
      const bob = standings.find((s) => s.name === 'Bob')!;

      expect(alice.points).toBe(17); // 10 + 7
      expect(alice.tournaments).toBe(2);
      expect(alice.wins).toBe(1);
      expect(bob.points).toBe(17); // 7 + 10
      expect(bob.tournaments).toBe(2);
    });

    it('applies corrections to standings', () => {
      const league = makeLeague({
        corrections: [
          { id: 'c1', playerName: 'Alice', points: 3, reason: 'Bonus', date: '2025-01-20' },
          { id: 'c2', playerName: 'Bob', points: -2, reason: 'Penalty', date: '2025-01-20' },
        ],
      });
      const gd = makeGameDay();
      const standings = computeExtendedStandings(league, [gd]);

      const alice = standings.find((s) => s.name === 'Alice')!;
      const bob = standings.find((s) => s.name === 'Bob')!;
      expect(alice.points).toBe(13); // 10 + 3
      expect(alice.corrections).toBe(3);
      expect(bob.points).toBe(5); // 7 - 2
      expect(bob.corrections).toBe(-2);
    });

    it('calculates participation rate correctly', () => {
      const league = makeLeague();
      const gd1 = makeGameDay({ id: 'gd1' }); // Alice, Bob, Charlie
      const gd2 = makeGameDay({
        id: 'gd2',
        participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ],
      });

      const standings = computeExtendedStandings(league, [gd1, gd2]);
      const alice = standings.find((s) => s.name === 'Alice')!;
      const bob = standings.find((s) => s.name === 'Bob')!;

      expect(alice.participationRate).toBe(1); // 2/2
      expect(bob.participationRate).toBe(0.5); // 1/2
    });

    it('sorts by points DESC then avgPlace ASC', () => {
      const league = makeLeague();
      const gd = makeGameDay();
      const standings = computeExtendedStandings(league, [gd]);

      expect(standings[0].name).toBe('Alice'); // 10 pts
      expect(standings[1].name).toBe('Bob');   // 7 pts
      expect(standings[2].name).toBe('Charlie'); // 5 pts
    });

    it('assigns correct ranks', () => {
      const league = makeLeague();
      const gd = makeGameDay();
      const standings = computeExtendedStandings(league, [gd]);

      expect(standings[0].rank).toBe(1);
      expect(standings[1].rank).toBe(2);
      expect(standings[2].rank).toBe(3);
    });

    it('excludes guests when option is set', () => {
      const league = makeLeague();
      const gd = makeGameDay({
        participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Guest', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 10, netBalance: 0, isGuest: true },
        ],
      });

      const withGuests = computeExtendedStandings(league, [gd]);
      const withoutGuests = computeExtendedStandings(league, [gd], { excludeGuests: true });

      expect(withGuests).toHaveLength(2);
      expect(withoutGuests).toHaveLength(1);
      expect(withoutGuests[0].name).toBe('Alice');
    });
  });


  // --- applyTiebreaker ---

  describe('applyTiebreaker', () => {
    it('breaks ties using avgPlace', () => {
      const standings: ExtendedLeagueStanding[] = [
        { name: 'A', points: 10, tournaments: 2, wins: 0, cashes: 1, avgPlace: 3.0, bestPlace: 2, totalCost: 20, totalPayout: 15, netBalance: -5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
        { name: 'B', points: 10, tournaments: 2, wins: 0, cashes: 1, avgPlace: 2.0, bestPlace: 1, totalCost: 20, totalPayout: 15, netBalance: -5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
      ];
      applyTiebreaker(standings, [], { criteria: ['avgPlace'] });
      expect(standings[0].name).toBe('B'); // lower avg = better
      expect(standings[1].name).toBe('A');
    });

    it('breaks ties using wins', () => {
      const standings: ExtendedLeagueStanding[] = [
        { name: 'A', points: 10, tournaments: 2, wins: 0, cashes: 1, avgPlace: 2.0, bestPlace: 2, totalCost: 20, totalPayout: 15, netBalance: -5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
        { name: 'B', points: 10, tournaments: 2, wins: 2, cashes: 2, avgPlace: 2.0, bestPlace: 1, totalCost: 20, totalPayout: 25, netBalance: 5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
      ];
      applyTiebreaker(standings, [], { criteria: ['wins'] });
      expect(standings[0].name).toBe('B'); // more wins = better
    });

    it('applies multiple criteria in order', () => {
      const standings: ExtendedLeagueStanding[] = [
        { name: 'A', points: 10, tournaments: 2, wins: 1, cashes: 1, avgPlace: 2.0, bestPlace: 1, totalCost: 20, totalPayout: 15, netBalance: -5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
        { name: 'B', points: 10, tournaments: 2, wins: 1, cashes: 2, avgPlace: 1.5, bestPlace: 1, totalCost: 20, totalPayout: 25, netBalance: 5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
      ];
      // wins tie (both 1), so fall through to avgPlace
      applyTiebreaker(standings, [], { criteria: ['wins', 'avgPlace'] });
      expect(standings[0].name).toBe('B'); // B has lower avgPlace
    });

    it('handles unsorted input correctly via pre-sort (M14)', () => {
      // Intentionally unsorted: B has more points but appears after A
      const standings: ExtendedLeagueStanding[] = [
        { name: 'A', points: 5, tournaments: 2, wins: 0, cashes: 1, avgPlace: 3.0, bestPlace: 3, totalCost: 20, totalPayout: 5, netBalance: -15, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
        { name: 'B', points: 10, tournaments: 2, wins: 1, cashes: 2, avgPlace: 1.5, bestPlace: 1, totalCost: 20, totalPayout: 25, netBalance: 5, participationRate: 1, knockouts: 0, corrections: 0, rank: 0 },
      ];
      const result = applyTiebreaker(standings, [], { criteria: ['avgPlace'] });
      // B should come first (10 points > 5 points), even though A was passed first
      expect(result[0].name).toBe('B');
      expect(result[1].name).toBe('A');
    });
  });


  // --- computeLeagueFinances ---

  describe('computeLeagueFinances', () => {
    it('computes cumulative cash balance correctly', () => {
      const gd1 = makeGameDay({ id: 'gd1', date: '2025-01-15', totalBuyIns: 40, totalPrizePool: 30, cashBalance: 10 });
      const gd2 = makeGameDay({ id: 'gd2', date: '2025-01-22', totalBuyIns: 50, totalPrizePool: 50, cashBalance: 0 });
      const gd3 = makeGameDay({ id: 'gd3', date: '2025-01-29', totalBuyIns: 40, totalPrizePool: 45, cashBalance: -5 });

      const finances = computeLeagueFinances([gd1, gd2, gd3]);

      expect(finances.totalBuyIns).toBe(130);
      expect(finances.totalPayouts).toBe(125);
      expect(finances.totalCashBalance).toBe(5);
      expect(finances.perGameDay).toHaveLength(3);
      expect(finances.perGameDay[0].cumulative).toBe(10);
      expect(finances.perGameDay[1].cumulative).toBe(10);
      expect(finances.perGameDay[2].cumulative).toBe(5);
    });

    it('returns zero values for empty game days', () => {
      const finances = computeLeagueFinances([]);
      expect(finances.totalBuyIns).toBe(0);
      expect(finances.totalPayouts).toBe(0);
      expect(finances.totalCashBalance).toBe(0);
      expect(finances.perGameDay).toHaveLength(0);
    });

    it('sorts game days by date for cumulative', () => {
      const gd1 = makeGameDay({ id: 'gd1', date: '2025-01-22', cashBalance: 5 });
      const gd2 = makeGameDay({ id: 'gd2', date: '2025-01-15', cashBalance: 10 });
      // gd2 is earlier but passed second — should be sorted first
      const finances = computeLeagueFinances([gd1, gd2]);
      expect(finances.perGameDay[0].date).toBe('2025-01-15');
      expect(finances.perGameDay[1].date).toBe('2025-01-22');
    });
  });


  // --- Season Helpers ---

  describe('Season Helpers', () => {
    it('getActiveSeason returns active season', () => {
      const league = makeLeague({
        seasons: [
          { id: 's1', name: 'Season 1', startDate: '2024-01-01', endDate: '2024-12-31' },
          { id: 's2', name: 'Season 2', startDate: '2025-01-01' },
        ],
        activeSeasonId: 's2',
      });
      const season = getActiveSeason(league);
      expect(season?.name).toBe('Season 2');
    });

    it('getActiveSeason returns undefined when no active season', () => {
      const league = makeLeague();
      expect(getActiveSeason(league)).toBeUndefined();
    });

    it('getGameDaysInSeason filters by seasonId', () => {
      const gds: GameDay[] = [
        makeGameDay({ id: 'gd1', seasonId: 's1' }),
        makeGameDay({ id: 'gd2', seasonId: 's2' }),
        makeGameDay({ id: 'gd3', seasonId: 's1' }),
      ];
      expect(getGameDaysInSeason(gds, 's1')).toHaveLength(2);
      expect(getGameDaysInSeason(gds, 's2')).toHaveLength(1);
    });

    it('createSeason generates valid season', () => {
      const season = createSeason('Saison 2025/26');
      expect(season.name).toBe('Saison 2025/26');
      expect(season.id).toMatch(/^season_/);
      expect(season.startDate).toBeTruthy();
      expect(season.endDate).toBeUndefined();
    });
  });


  // --- normalizePlayerName ---

  describe('normalizePlayerName', () => {
    it('normalizes to lowercase and trims', () => {
      expect(normalizePlayerName('  Alice  ')).toBe('alice');
      expect(normalizePlayerName('BOB')).toBe('bob');
    });
  });


  // --- Export Helpers ---

  describe('League Export Helpers', () => {
    it('formatLeagueStandingsAsText produces readable text', () => {
      const league = makeLeague();
      const standings: ExtendedLeagueStanding[] = [
        { name: 'Alice', points: 20, tournaments: 2, wins: 2, cashes: 2, avgPlace: 1.0, bestPlace: 1, totalCost: 20, totalPayout: 40, netBalance: 20, participationRate: 1, knockouts: 3, corrections: 0, rank: 1 },
        { name: 'Bob', points: 14, tournaments: 2, wins: 0, cashes: 1, avgPlace: 2.5, bestPlace: 2, totalCost: 20, totalPayout: 10, netBalance: -10, participationRate: 1, knockouts: 0, corrections: 0, rank: 2 },
      ];
      const text = formatLeagueStandingsAsText(league, standings);
      expect(text).toContain('Test League');
      expect(text).toContain('Alice');
      expect(text).toContain('20 Pts');
    });

    it('formatLeagueStandingsAsCSV includes all columns', () => {
      const standings: ExtendedLeagueStanding[] = [
        { name: 'Alice', points: 20, tournaments: 2, wins: 2, cashes: 2, avgPlace: 1.0, bestPlace: 1, totalCost: 20, totalPayout: 40, netBalance: 20, participationRate: 1, knockouts: 3, corrections: 0, rank: 1 },
      ];
      const csv = formatLeagueStandingsAsCSV(standings);
      expect(csv).toContain('Rank,Name,Points');
      expect(csv).toContain('1,"Alice",20');
    });
  });


  // --- QR Encoding ---

  describe('League QR Encoding', () => {
    it('round-trips encode/decode', () => {
      const league = makeLeague();
      const standings: ExtendedLeagueStanding[] = [
        { name: 'Alice', points: 20, tournaments: 2, wins: 2, cashes: 2, avgPlace: 1.0, bestPlace: 1, totalCost: 20, totalPayout: 40, netBalance: 20, participationRate: 1, knockouts: 3, corrections: 0, rank: 1 },
      ];
      const hash = encodeLeagueStandingsForQR(league, standings);
      expect(hash).toMatch(/^#ls=/);
      const decoded = decodeLeagueStandingsFromQR(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.leagueName).toBe('Test League');
      expect(decoded!.standings[0].name).toBe('Alice');
      expect(decoded!.standings[0].points).toBe(20);
    });

    it('returns null for invalid hash', () => {
      expect(decodeLeagueStandingsFromQR('#invalid')).toBeNull();
      expect(decodeLeagueStandingsFromQR('#ls=')).toBeNull();
    });
  });


  // --- Player Stats ---

  describe('computeLeaguePlayerStats', () => {
    it('computes points history and streaks', () => {
      const gameDays: GameDay[] = [
        makeGameDay({ id: 'gd1', date: '2025-01-15', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 10, netBalance: 0 },
        ]}),
        makeGameDay({ id: 'gd2', date: '2025-01-22', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
      ];

      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.pointsHistory).toHaveLength(2);
      expect(stats.pointsHistory[0].cumulative).toBe(10);
      expect(stats.pointsHistory[1].cumulative).toBe(20);
      expect(stats.streaks.currentWin).toBe(2);
      expect(stats.streaks.bestWin).toBe(2);
      expect(stats.formLast5).toEqual(['W', 'W']);
    });

    it('computes head-to-head correctly', () => {
      const gameDays: GameDay[] = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
          { name: 'Bob', place: 2, points: 7, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 10, netBalance: 0 },
        ]}),
      ];
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.headToHead['bob']).toEqual({ wins: 1, losses: 0 });
    });

    it('computes place distribution', () => {
      const gameDays: GameDay[] = [
        makeGameDay({ id: 'gd1', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
        makeGameDay({ id: 'gd2', participants: [
          { name: 'Alice', place: 3, points: 5, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10 },
        ]}),
        makeGameDay({ id: 'gd3', participants: [
          { name: 'Alice', place: 1, points: 10, buyIn: 10, rebuys: 0, addOnCost: 0, payout: 20, netBalance: 10 },
        ]}),
      ];
      const stats = computeLeaguePlayerStats('Alice', gameDays);
      expect(stats.placeDistribution[1]).toBe(2);
      expect(stats.placeDistribution[3]).toBe(1);
    });
  });
});
