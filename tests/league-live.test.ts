import type { League, GameDay, Player, TournamentConfig } from '../src/domain/types';
import {
  buildLiveGameDay,
  computeLiveLeagueStandings,
  loadLeagueScopeGameDays,
  saveGameDay,
  defaultConfig,
  LIVE_GAME_DAY_ID,
} from '../src/domain/logic';
import { initStorage, resetStorage } from '../src/domain/storage';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLeague(overrides?: Partial<League>): League {
  return {
    id: 'league-live',
    name: 'Jahresliga',
    pointSystem: {
      entries: [
        { place: 1, points: 10 },
        { place: 2, points: 7 },
        { place: 3, points: 5 },
        { place: 4, points: 4 },
        { place: 5, points: 3 },
        { place: 6, points: 2 },
        { place: 7, points: 1 },
      ],
    },
    createdAt: '2027-01-01T00:00:00Z',
    ...overrides,
  };
}

function makePlayer(name: string, overrides?: Partial<Player>): Player {
  return {
    id: `p-${name}`,
    name,
    rebuys: 0,
    addOn: false,
    status: 'active',
    placement: null,
    eliminatedBy: null,
    knockouts: 0,
    ...overrides,
  };
}

const NAMES = ['Anna', 'Ben', 'Cem', 'Dora', 'Eli', 'Finn', 'Gina', 'Hugo'];

function makeConfig(players: Player[], overrides?: Partial<TournamentConfig>): TournamentConfig {
  return { ...defaultConfig(), leagueId: 'league-live', players, ...overrides };
}

/** Eliminate players in the given order (first = first out), like the app does. */
function eliminate(players: Player[], ...names: string[]): Player[] {
  let result = players;
  for (const name of names) {
    const active = result.filter((p) => p.status === 'active').length;
    result = result.map((p) =>
      p.name === name ? { ...p, status: 'eliminated' as const, placement: active } : p,
    );
  }
  return result;
}

function gameDay(id: string, places: [string, number][], seasonId?: string): GameDay {
  const points: Record<number, number> = { 1: 10, 2: 7, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1 };
  return {
    id,
    leagueId: 'league-live',
    seasonId,
    date: '2027-01-15T20:00:00Z',
    tournamentResultId: `result-${id}`,
    participants: places.map(([name, place]) => ({
      name, place, points: points[place] ?? 0,
      buyIn: 10, rebuys: 0, addOnCost: 0, payout: 0, netBalance: -10,
    })),
    totalPrizePool: 0,
    totalBuyIns: 0,
    cashBalance: 0,
  };
}

const eightPlayers = () => NAMES.map((n) => makePlayer(n));

// ---------------------------------------------------------------------------
// buildLiveGameDay
// ---------------------------------------------------------------------------

describe('buildLiveGameDay', () => {
  it('returns null for fewer than 2 players', () => {
    expect(buildLiveGameDay(makeConfig([makePlayer('Anna')]), makeLeague())).toBeNull();
  });

  it('gives every player the guaranteed last place at tournament start', () => {
    const gd = buildLiveGameDay(makeConfig(eightPlayers()), makeLeague())!;
    expect(gd.id).toBe(LIVE_GAME_DAY_ID);
    expect(gd.participants).toHaveLength(8);
    expect(gd.participants.every((p) => p.place === 8 && p.points === 0)).toBe(true);
  });

  it('first elimination of 8: eliminated gets place 8, the 7 remaining are guaranteed place 7', () => {
    const players = eliminate(eightPlayers(), 'Hugo');
    const gd = buildLiveGameDay(makeConfig(players), makeLeague())!;
    const hugo = gd.participants.find((p) => p.name === 'Hugo')!;
    expect(hugo.place).toBe(8);
    expect(hugo.points).toBe(0);
    const others = gd.participants.filter((p) => p.name !== 'Hugo');
    expect(others).toHaveLength(7);
    expect(others.every((p) => p.place === 7 && p.points === 1)).toBe(true);
  });

  it('second elimination: 7th place is final, remaining 6 are guaranteed place 6', () => {
    const players = eliminate(eightPlayers(), 'Hugo', 'Gina');
    const gd = buildLiveGameDay(makeConfig(players), makeLeague())!;
    expect(gd.participants.find((p) => p.name === 'Gina')).toMatchObject({ place: 7, points: 1 });
    expect(gd.participants.find((p) => p.name === 'Anna')).toMatchObject({ place: 6, points: 2 });
  });

  it('heads-up winner: last player standing gets place 1', () => {
    const players = eliminate(eightPlayers(), 'Hugo', 'Gina', 'Finn', 'Eli', 'Dora', 'Cem', 'Ben');
    const gd = buildLiveGameDay(makeConfig(players), makeLeague())!;
    expect(gd.participants.find((p) => p.name === 'Anna')).toMatchObject({ place: 1, points: 10 });
    expect(gd.participants.find((p) => p.name === 'Ben')).toMatchObject({ place: 2, points: 7 });
  });

  it('active players in the money get the guaranteed minimum payout', () => {
    // 8 × 10 = 80 prize pool, payout 50/30/20 → 3rd = 16
    const players = eliminate(eightPlayers(), 'Hugo', 'Gina', 'Finn', 'Eli', 'Dora');
    const gd = buildLiveGameDay(makeConfig(players), makeLeague())!;
    const anna = gd.participants.find((p) => p.name === 'Anna')!;
    expect(anna.place).toBe(3);
    expect(anna.payout).toBe(16);
    expect(anna.netBalance).toBe(6);
    expect(gd.participants.find((p) => p.name === 'Hugo')!.payout).toBe(0);
  });

  it('does not grant the fixed self-bounty while more than one player is in', () => {
    const players = eliminate(eightPlayers(), 'Hugo');
    const config = makeConfig(players, { bounty: { enabled: true, amount: 5, type: 'fixed' } });
    const gd = buildLiveGameDay(config, makeLeague())!;
    const anna = gd.participants.find((p) => p.name === 'Anna')!;
    // cost 10 buy-in + 5 bounty fee, no payout yet, no knockouts → -15 (no +5 self bounty)
    expect(anna.netBalance).toBe(-15);
  });

  it('treats a re-entered player as active', () => {
    let players = eliminate(eightPlayers(), 'Hugo');
    players = [...players, makePlayer('Hugo', { id: 'p-Hugo-2', originalPlayerId: 'p-Hugo', reEntryCount: 1 })];
    const gd = buildLiveGameDay(makeConfig(players), makeLeague())!;
    const hugoEntries = gd.participants.filter((p) => p.name === 'Hugo');
    expect(hugoEntries).toHaveLength(1);
    expect(hugoEntries[0]!.place).toBe(8);
  });

  it('assigns the active season', () => {
    const league = makeLeague({ seasons: [{ id: 's27', name: '2027', startDate: '2027-01-01' }], activeSeasonId: 's27' });
    const gd = buildLiveGameDay(makeConfig(eightPlayers()), league)!;
    expect(gd.seasonId).toBe('s27');
  });
});

// ---------------------------------------------------------------------------
// computeLiveLeagueStandings
// ---------------------------------------------------------------------------

describe('computeLiveLeagueStandings', () => {
  const previous = [
    gameDay('gd1', [['Ben', 1], ['Anna', 2], ['Hugo', 3], ['Cem', 4]]),
  ];

  it('marks the table as live and adds today\'s points', () => {
    const players = eliminate(eightPlayers(), 'Hugo');
    const { standings, isLive } = computeLiveLeagueStandings(makeLeague(), previous, makeConfig(players));
    expect(isLive).toBe(true);
    const ben = standings.find((s) => s.name === 'Ben')!;
    expect(ben.points).toBe(10 + 1);
    expect(ben.liveStatus).toBe('active');
    expect(ben.livePoints).toBe(1);
    expect(ben.tournaments).toBe(2);
    const hugo = standings.find((s) => s.name === 'Hugo')!;
    expect(hugo.liveStatus).toBe('eliminated');
    expect(hugo.livePlace).toBe(8);
    expect(hugo.livePoints).toBe(0);
  });

  it('updates ranks on each elimination and reports rank changes', () => {
    // Before: Ben 10, Anna 7, Hugo 5, Cem 4
    // Anna wins today's tournament heads-up against Cem
    const players = eliminate(eightPlayers(), 'Hugo', 'Gina', 'Finn', 'Eli', 'Dora', 'Ben', 'Cem');
    const { standings } = computeLiveLeagueStandings(makeLeague(), previous, makeConfig(players));
    // Anna 7+10=17, Ben 10+3=13, Cem 4+7=11, Hugo 5+0=5
    expect(standings.slice(0, 4).map((s) => s.name)).toEqual(['Anna', 'Ben', 'Cem', 'Hugo']);
    expect(standings.find((s) => s.name === 'Anna')!.rankChange).toBe(1);
    expect(standings.find((s) => s.name === 'Ben')!.rankChange).toBe(-1);
    expect(standings.find((s) => s.name === 'Cem')!.rankChange).toBe(1);
    expect(standings.find((s) => s.name === 'Hugo')!.rankChange).toBe(-1);
  });

  it('marks players without previous game days as new (rankChange undefined)', () => {
    const { standings } = computeLiveLeagueStandings(makeLeague(), previous, makeConfig(eightPlayers()));
    expect(standings.find((s) => s.name === 'Gina')!.rankChange).toBeUndefined();
  });

  it('works for the very first tournament of a league', () => {
    const players = eliminate(eightPlayers(), 'Hugo');
    const { standings, isLive } = computeLiveLeagueStandings(makeLeague(), [], makeConfig(players));
    expect(isLive).toBe(true);
    expect(standings).toHaveLength(8);
    expect(standings[standings.length - 1]!.name).toBe('Hugo');
  });

  it('does not double count once the finished tournament was saved', () => {
    const saved = gameDay('gd2', [['Anna', 1], ['Ben', 2]]);
    const finished = eliminate(eightPlayers(), 'Hugo', 'Gina', 'Finn', 'Eli', 'Dora', 'Cem', 'Ben');
    const { standings, isLive } = computeLiveLeagueStandings(
      makeLeague(), [...previous, saved], makeConfig(finished), 'result-gd2',
    );
    expect(isLive).toBe(false);
    expect(standings.find((s) => s.name === 'Anna')!.points).toBe(7 + 10);
    expect(standings.find((s) => s.name === 'Anna')!.liveStatus).toBeUndefined();
  });

  it('keeps the live table while the finished result is not saved yet', () => {
    const finished = eliminate(eightPlayers(), 'Hugo', 'Gina', 'Finn', 'Eli', 'Dora', 'Cem', 'Ben');
    const { isLive } = computeLiveLeagueStandings(makeLeague(), previous, makeConfig(finished), 'result-unsaved');
    expect(isLive).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// loadLeagueScopeGameDays
// ---------------------------------------------------------------------------

describe('loadLeagueScopeGameDays', () => {
  beforeEach(async () => {
    await initStorage();
  });
  afterEach(async () => {
    await resetStorage();
  });

  it('returns only the active season\'s game days', () => {
    saveGameDay(gameDay('old', [['Anna', 1]], 's26'));
    saveGameDay(gameDay('new', [['Ben', 1]], 's27'));
    const league = makeLeague({
      seasons: [
        { id: 's26', name: '2026', startDate: '2026-01-01', endDate: '2026-12-31' },
        { id: 's27', name: '2027', startDate: '2027-01-01' },
      ],
      activeSeasonId: 's27',
    });
    expect(loadLeagueScopeGameDays(league).map((gd) => gd.id)).toEqual(['new']);
  });

  it('returns all game days when no season is active', () => {
    saveGameDay(gameDay('a', [['Anna', 1]], 's26'));
    saveGameDay(gameDay('b', [['Ben', 1]]));
    expect(loadLeagueScopeGameDays(makeLeague()).map((gd) => gd.id).sort()).toEqual(['a', 'b']);
  });
});
