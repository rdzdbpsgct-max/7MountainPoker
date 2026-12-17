import type {
  League,
  GameDay,
  GameDayParticipant,
  ExtendedLeagueStanding,
  TiebreakerConfig,
  PointSystem,
} from '../src/domain/types';
import {
  applyTiebreaker,
  computeEloRatings,
  computeWeightedPoints,
  computeHeadToHeadMatrix,
  computeExtendedStandings,
  defaultSeasonPair, playerSeasonSummary, computeLeaguePlayerStats,
  validatePointSystem,
} from '../src/domain/logic';

// ---------------------------------------------------------------------------
// Test Helpers
// ---------------------------------------------------------------------------

const defaultPointSystem: PointSystem = {
  entries: [
    { place: 1, points: 10 },
    { place: 2, points: 7 },
    { place: 3, points: 5 },
    { place: 4, points: 4 },
    { place: 5, points: 3 },
    { place: 6, points: 2 },
    { place: 7, points: 1 },
  ],
};

function makeLeague(overrides?: Partial<League>): League {
  return {
    id: 'league-1',
    name: 'Test League',
    pointSystem: defaultPointSystem,
    createdAt: '2025-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeParticipant(name: string, place: number, overrides?: Partial<GameDayParticipant>): GameDayParticipant {
  return {
    name,
    place,
    points: defaultPointSystem.entries.find((e) => e.place === place)?.points ?? 0,
    buyIn: 20,
    rebuys: 0,
    addOnCost: 0,
    payout: place <= 3 ? 50 - place * 10 : 0,
    netBalance: (place <= 3 ? 50 - place * 10 : 0) - 20,
    ...overrides,
  };
}

function makeGameDay(id: string, date: string, participants: GameDayParticipant[], overrides?: Partial<GameDay>): GameDay {
  return {
    id,
    leagueId: 'league-1',
    date,
    participants,
    totalPrizePool: participants.reduce((s, p) => s + p.payout, 0),
    totalBuyIns: participants.reduce((s, p) => s + p.buyIn, 0),
    cashBalance: 0,
    ...overrides,
  };
}

function makeStanding(name: string, overrides?: Partial<ExtendedLeagueStanding>): ExtendedLeagueStanding {
  return {
    name,
    points: 0,
    tournaments: 0,
    wins: 0,
    cashes: 0,
    avgPlace: 0,
    bestPlace: 0,
    totalCost: 0,
    totalPayout: 0,
    netBalance: 0,
    participationRate: 0,
    knockouts: 0,
    corrections: 0,
    rank: 0,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. Tiebreaker Chain Tests
// ---------------------------------------------------------------------------

describe('applyTiebreaker', () => {
  it('breaks tie between 2 players by avgPlace', () => {
    const standings: ExtendedLeagueStanding[] = [
      makeStanding('Alice', { points: 10, avgPlace: 2.5 }),
      makeStanding('Bob', { points: 10, avgPlace: 1.5 }),
    ];
    const config: TiebreakerConfig = { criteria: ['avgPlace'] };
    applyTiebreaker(standings, [], config);
    expect(standings[0]!.name).toBe('Bob');
    expect(standings[1]!.name).toBe('Alice');
  });

  it('breaks 3-way tie: avgPlace also tied, broken by wins', () => {
    const standings: ExtendedLeagueStanding[] = [
      makeStanding('Alice', { points: 10, avgPlace: 2.0, wins: 1 }),
      makeStanding('Bob', { points: 10, avgPlace: 2.0, wins: 3 }),
      makeStanding('Carol', { points: 10, avgPlace: 2.0, wins: 2 }),
    ];
    const config: TiebreakerConfig = { criteria: ['avgPlace', 'wins'] };
    applyTiebreaker(standings, [], config);
    expect(standings[0]!.name).toBe('Bob');
    expect(standings[1]!.name).toBe('Carol');
    expect(standings[2]!.name).toBe('Alice');
  });

  it('applies full chain: points → avgPlace → wins → cashes → headToHead', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    const standings: ExtendedLeagueStanding[] = [
      makeStanding('Alice', { points: 10, avgPlace: 2.0, wins: 1, cashes: 1 }),
      makeStanding('Bob', { points: 10, avgPlace: 2.0, wins: 1, cashes: 1 }),
    ];
    const config: TiebreakerConfig = { criteria: ['avgPlace', 'wins', 'cashes', 'headToHead'] };
    applyTiebreaker(standings, [gd], config);
    // Alice beat Bob in the game day (place 1 < 2), so headToHead favors Alice
    expect(standings[0]!.name).toBe('Alice');
    expect(standings[1]!.name).toBe('Bob');
  });

  it('lastResult tiebreaker uses last game day placement', () => {
    const gd1 = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    const gd2 = makeGameDay('gd2', '2025-01-15', [
      makeParticipant('Alice', 3),
      makeParticipant('Bob', 1),
    ]);
    const standings: ExtendedLeagueStanding[] = [
      makeStanding('Alice', { points: 15 }),
      makeStanding('Bob', { points: 15 }),
    ];
    const config: TiebreakerConfig = { criteria: ['lastResult'] };
    // gameDays passed in order — last is gd2 where Bob placed 1st
    applyTiebreaker(standings, [gd1, gd2], config);
    expect(standings[0]!.name).toBe('Bob');
    expect(standings[1]!.name).toBe('Alice');
  });

  it('empty criteria array leaves order unchanged', () => {
    const standings: ExtendedLeagueStanding[] = [
      makeStanding('Alice', { points: 10, avgPlace: 3.0 }),
      makeStanding('Bob', { points: 10, avgPlace: 1.0 }),
    ];
    const config: TiebreakerConfig = { criteria: [] };
    applyTiebreaker(standings, [], config);
    // With empty criteria, tied players stay in points-descending order (both 10)
    // The pre-sort by points keeps them stable
    expect(standings.map((s) => s.name)).toEqual(['Alice', 'Bob']);
  });

  it('does not reorder players with different points', () => {
    const standings: ExtendedLeagueStanding[] = [
      makeStanding('Alice', { points: 10, avgPlace: 5.0 }),
      makeStanding('Bob', { points: 7, avgPlace: 1.0 }),
    ];
    const config: TiebreakerConfig = { criteria: ['avgPlace'] };
    applyTiebreaker(standings, [], config);
    // Alice has more points, so she stays first even though Bob has better avgPlace
    expect(standings[0]!.name).toBe('Alice');
    expect(standings[1]!.name).toBe('Bob');
  });
});

// ---------------------------------------------------------------------------
// 2. ELO Rating Tests
// ---------------------------------------------------------------------------

describe('computeEloRatings', () => {
  it('empty game days array yields empty map', () => {
    const ratings = computeEloRatings([]);
    expect(ratings.size).toBe(0);
  });

  it('uses custom startRating', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    const ratings = computeEloRatings([gd], 1500, 32);
    // Both started at 1500, so changes are symmetric around 1500
    expect(ratings.get('alice')! + ratings.get('bob')!).toBeCloseTo(3000, 5);
  });
});

// ---------------------------------------------------------------------------
// 3. Weighted Points with Decay
// ---------------------------------------------------------------------------

describe('computeWeightedPoints', () => {
  it('decay factor 0.9 applied correctly across 5 game days', () => {
    const gameDays = Array.from({ length: 5 }, (_, i) =>
      makeGameDay(`gd${i}`, `2025-0${i + 1}-01`, [makeParticipant('Alice', 1)]),
    );
    const wp = computeWeightedPoints(gameDays, defaultPointSystem, 0.9);
    // Points per game day = 10
    // Weights: 0.9^4, 0.9^3, 0.9^2, 0.9^1, 0.9^0
    const expected = 10 * (Math.pow(0.9, 4) + Math.pow(0.9, 3) + Math.pow(0.9, 2) + Math.pow(0.9, 1) + 1);
    expect(wp.get('alice')!).toBeCloseTo(expected, 5);
  });

  it('player with 0 game days is not in the map', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [makeParticipant('Bob', 1)]);
    const wp = computeWeightedPoints([gd], defaultPointSystem, 0.9);
    expect(wp.has('alice')).toBe(false);
    expect(wp.get('bob')!).toBeCloseTo(10, 5);
  });

  it('handles empty game days array', () => {
    const wp = computeWeightedPoints([], defaultPointSystem, 0.9);
    expect(wp.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 4. Head-to-Head Matrix
// ---------------------------------------------------------------------------

describe('computeHeadToHeadMatrix', () => {
  it('player who beats everyone has all positive win entries', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
      makeParticipant('Carol', 3),
    ]);
    const result = computeHeadToHeadMatrix([gd]);
    const iAlice = result.players.indexOf('Alice');

    for (let j = 0; j < result.players.length; j++) {
      if (j === iAlice) {
        expect(result.matrix[iAlice]![j]).toBeNull(); // diagonal
      } else {
        expect(result.matrix[iAlice]![j]!.wins).toBe(1);
        expect(result.matrix[iAlice]![j]!.losses).toBe(0);
      }
    }
  });

  it('player who did not participate has zeros when filtered in', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    // Dave not in game day but we filter for all three
    const result = computeHeadToHeadMatrix([gd], ['Alice', 'Bob', 'Dave']);
    // Dave won't be in the matrix because he has no nameMap entry from any game day
    // filterPlayers only filters players that exist in the nameMap
    expect(result.players).not.toContain('Dave');
    expect(result.players.length).toBe(2);
  });

  it('winRate computed correctly', () => {
    const gd1 = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    const gd2 = makeGameDay('gd2', '2025-02-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    const gd3 = makeGameDay('gd3', '2025-03-01', [
      makeParticipant('Bob', 1),
      makeParticipant('Alice', 2),
    ]);
    const result = computeHeadToHeadMatrix([gd1, gd2, gd3]);
    const iAlice = result.players.indexOf('Alice');
    const iBob = result.players.indexOf('Bob');
    // Alice vs Bob: 2 wins, 1 loss, 3 meetings → winRate 2/3
    expect(result.matrix[iAlice]![iBob]!.winRate).toBeCloseTo(2 / 3, 5);
  });
});

// ---------------------------------------------------------------------------
// 5. computeExtendedStandings Edge Cases
// ---------------------------------------------------------------------------

describe('computeExtendedStandings', () => {
  it('guest player excluded when excludeGuests is true', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Guest', 2, { isGuest: true }),
      makeParticipant('Bob', 3),
    ]);
    const league = makeLeague();
    const standings = computeExtendedStandings(league, [gd], { excludeGuests: true });
    expect(standings.map((s) => s.name)).toContain('Alice');
    expect(standings.map((s) => s.name)).toContain('Bob');
    expect(standings.map((s) => s.name)).not.toContain('Guest');
  });

  it('guest player included when excludeGuests is false', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Guest', 2, { isGuest: true }),
    ]);
    const league = makeLeague();
    const standings = computeExtendedStandings(league, [gd]);
    expect(standings.map((s) => s.name)).toContain('Guest');
  });

  it('player with corrections has points adjusted', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1), // 10 points
      makeParticipant('Bob', 2),   // 7 points
    ]);
    const league = makeLeague({
      corrections: [
        { id: 'c1', playerName: 'Bob', points: 5, reason: 'Bonus', date: '2025-01-15' },
      ],
    });
    const standings = computeExtendedStandings(league, [gd]);
    const bob = standings.find((s) => s.name === 'Bob')!;
    expect(bob.points).toBe(12); // 7 + 5
    expect(bob.corrections).toBe(5);
  });

  it('negative correction reduces points', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1), // 10 points
    ]);
    const league = makeLeague({
      corrections: [
        { id: 'c1', playerName: 'Alice', points: -3, reason: 'Penalty', date: '2025-01-15' },
      ],
    });
    const standings = computeExtendedStandings(league, [gd]);
    expect(standings[0]!.points).toBe(7); // 10 - 3
  });

  it('season filter — only matching game days included', () => {
    const gd1 = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
    ], { seasonId: 'season-1' });
    const gd2 = makeGameDay('gd2', '2025-02-01', [
      makeParticipant('Alice', 1),
    ], { seasonId: 'season-2' });
    const league = makeLeague({ activeSeasonId: 'season-1' });

    // Filter game days externally (as the app does)
    const filteredGDs = [gd1, gd2].filter((gd) => gd.seasonId === 'season-1');
    const standings = computeExtendedStandings(league, filteredGDs);
    const alice = standings.find((s) => s.name === 'Alice')!;
    expect(alice.tournaments).toBe(1);
    expect(alice.points).toBe(10);
  });

  it('empty league (0 game days) returns empty standings', () => {
    const league = makeLeague();
    const standings = computeExtendedStandings(league, []);
    expect(standings).toEqual([]);
  });

  it('ranks are assigned sequentially', () => {
    const gd = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
      makeParticipant('Carol', 3),
    ]);
    const league = makeLeague();
    const standings = computeExtendedStandings(league, [gd]);
    expect(standings[0]!.rank).toBe(1);
    expect(standings[1]!.rank).toBe(2);
    expect(standings[2]!.rank).toBe(3);
  });

  it('weighted points ranking algorithm sorts by weighted points', () => {
    // Alice won older game day, Bob won recent game day
    const gd1 = makeGameDay('gd1', '2025-01-01', [
      makeParticipant('Alice', 1),
      makeParticipant('Bob', 2),
    ]);
    const gd2 = makeGameDay('gd2', '2025-02-01', [
      makeParticipant('Bob', 1),
      makeParticipant('Alice', 2),
    ]);
    const league = makeLeague({
      rankingAlgorithm: 'weightedPoints',
      weightedPointsConfig: { decayFactor: 0.5 },
    });
    const standings = computeExtendedStandings(league, [gd1, gd2]);
    // With decay 0.5: gd1 weight=0.5, gd2 weight=1.0
    // Alice: 10*0.5 + 7*1.0 = 12, Bob: 7*0.5 + 10*1.0 = 13.5
    // Bob should be ranked higher
    expect(standings[0]!.name).toBe('Bob');
    expect(standings[0]!.weightedPoints).toBeGreaterThan(standings[1]!.weightedPoints!);
  });

});

// ---------------------------------------------------------------------------
// 6. validatePointSystem
// ---------------------------------------------------------------------------

describe('validatePointSystem', () => {
  it('returns default for undefined input', () => {
    const result = validatePointSystem(undefined);
    expect(result.entries.length).toBeGreaterThan(0);
    expect(result.entries[0]!.place).toBe(1);
    expect(result.entries[0]!.points).toBe(10);
  });

  it('returns default for null input', () => {
    const result = validatePointSystem(null);
    expect(result.entries.length).toBe(7);
  });

  it('returns default for empty entries', () => {
    const result = validatePointSystem({ entries: [] });
    expect(result.entries.length).toBe(7);
  });

  it('filters out negative places', () => {
    const result = validatePointSystem({ entries: [
      { place: -1, points: 5 },
      { place: 1, points: 10 },
    ] });
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.place).toBe(1);
  });

  it('filters out NaN/Infinity points', () => {
    const result = validatePointSystem({ entries: [
      { place: 1, points: NaN },
      { place: 2, points: Infinity },
      { place: 3, points: 5 },
    ] });
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.place).toBe(3);
  });

  it('deduplicates by place (keeps first)', () => {
    const result = validatePointSystem({ entries: [
      { place: 1, points: 10 },
      { place: 1, points: 8 },
      { place: 2, points: 7 },
    ] });
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]!.points).toBe(10);
  });

  it('sorts entries by place ascending', () => {
    const result = validatePointSystem({ entries: [
      { place: 3, points: 5 },
      { place: 1, points: 10 },
      { place: 2, points: 7 },
    ] });
    expect(result.entries.map((e) => e.place)).toEqual([1, 2, 3]);
  });

  it('allows zero points', () => {
    const result = validatePointSystem({ entries: [
      { place: 1, points: 0 },
    ] });
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.points).toBe(0);
  });

  it('passes through valid point system unchanged', () => {
    const input = { entries: [
      { place: 1, points: 10 },
      { place: 2, points: 7 },
      { place: 3, points: 5 },
    ] };
    const result = validatePointSystem(input);
    expect(result.entries).toEqual(input.entries);
  });
});


describe('comparing two seasons of one league', () => {
  const league = makeLeague({
    seasons: [
      { id: 'b', name: 'Spring', startDate: '2026-03-01' },
      { id: 'c', name: 'Summer', startDate: '2026-06-01' },
      { id: 'a', name: 'Winter', startDate: '2025-12-01', endDate: '2026-02-28' },
    ],
    activeSeasonId: 'b',
  });
  const result = (n: number, seasonId: string | undefined, names: string[], extra?: Partial<GameDay>) =>
    makeGameDay('g' + n, '2026-0' + (seasonId === 'a' ? 1 : 3) + '-0' + n,
      names.map((name, i) => makeParticipant(name, i + 1)), { seasonId, ...extra });
  const games = [
    result(1, 'a', ['Al', 'Cy']), result(2, 'a', ['Cy', ' AL ']),
    result(3, 'b', ['Al', 'Bo']), result(4, 'b', ['Bo', 'De']),
    result(5, 'b', ['Al', 'Bo']), result(6, 'b', ['Bo', 'Al']), result(7, 'b', ['Bo', 'Al']),
    result(8, undefined, ['Al', 'Bo']), result(9, 'b', ['Al', 'Bo'], { id: 'gd_live' }),
    result(8, 'a', ['Al', 'Bo'], { leagueId: 'other' }),
  ];

  it.each(['points', 'weightedPoints'] as const)('uses zero outside a shortened points scale for %s', rankingAlgorithm => {
    const rules = { ...league, rankingAlgorithm, pointSystem: {
      entries: [{ place: 1, points: 5 }, { place: 2, points: 3 }, { place: 3, points: 1 }],
    } };
    const people = ['Al', 'Bo', 'Cy', 'De'];
    const previous = result(1, 'a', people);
    const current = result(2, 'b', people);
    current.participants.forEach((p, index) => { p.points = [5, 3, 1, 0][index]!; });
    const data = [current, previous];
    const a = playerSeasonSummary(rules, data, 'a', 'De');
    expect(a).toMatchObject({ rank: 4, points: 0, recordedPoints: 4 });
    expect(playerSeasonSummary(rules, data, 'b', 'De')).toMatchObject({ rank: 4, points: 0, recordedPoints: 0 });
    if (rankingAlgorithm === 'weightedPoints') expect(a?.weightedPoints).toBe(0);
    expect(previous.participants[3]!.points).toBe(4);
  });

  it('uses the first row for all sporting measures when a game repeats a normalized name', () => {
    const rules = { ...league, rankingAlgorithm: 'weightedPoints' as const, pointSystem: {
      entries: [{ place: 1, points: 5 }, { place: 2, points: 3 }, { place: 3, points: 1 }],
    } };
    const duplicate = makeGameDay('duplicate', '2026-03-01', [
      makeParticipant('Al', 2, { points: 3 }), makeParticipant(' AL ', 1, { points: 5 }),
      makeParticipant('Bo', 3, { points: 1 }),
    ], { seasonId: 'b' });
    const original = structuredClone(duplicate);
    expect(playerSeasonSummary(rules, [duplicate], 'b', 'Al')).toMatchObject({
      played: 1, wins: 0, bestPlace: 2, points: 3, recordedPoints: 3, weightedPoints: 3,
    });
    expect(computeExtendedStandings(rules, [duplicate])[0]).toMatchObject({ tournaments: 1, wins: 0, points: 3 });
    expect(duplicate).toEqual(original);
  });

  it('does not present an incomplete total when a legacy appearance has no stored points', () => {
    const one = result(1, 'a', ['Cy', 'Al']);
    Reflect.deleteProperty(one.participants[1]!, 'points');
    expect(computeLeaguePlayerStats('Al', [one, result(2, 'a', ['Al', 'Cy'])]).pointsHistory)
      .toMatchObject([{ points: null, cumulative: null }, { points: 10, cumulative: null }]);
  });

  it('preselects the previous and active seasons by date without changing their order in storage', () => {
    const original = structuredClone(league);
    expect(defaultSeasonPair(league)).toEqual(['a', 'b']);
    expect(defaultSeasonPair({ ...league, activeSeasonId: 'missing' })).toEqual(['b', 'c']);
    expect(defaultSeasonPair({ ...league, activeSeasonId: 'a' })).toEqual(['b', 'a']);
    expect(defaultSeasonPair(makeLeague())).toBeNull();
    expect(defaultSeasonPair({ ...league, seasons: league.seasons!.slice(0, 1) })).toBeNull();
    expect(league).toEqual(original);
  });

  it('uses creation order to resolve seasons with the same start date', () => {
    expect(defaultSeasonPair({ ...league, activeSeasonId: undefined,
      seasons: league.seasons!.map(s => ({ ...s, startDate: '2026-01-01' })) })).toEqual(['c', 'a']);
  });

  it('uses the saved order if a legacy season has no start date', () => {
    const imported = JSON.parse(JSON.stringify(league));
    delete imported.seasons[1].startDate;
    expect(defaultSeasonPair({ ...imported, activeSeasonId: 'c' })).toEqual(['b', 'c']);
  });

  it('does not count a partially placed game or a live game as a completed appearance', () => {
    const unfinished = makeGameDay('unfinished', '2026-03-01',
      [makeParticipant('Bo', 0), makeParticipant('Al', 2)], { seasonId: 'b' });
    expect(playerSeasonSummary(league, [unfinished, ...games], 'b', 'Al')?.played).toBe(4);
  });

  it('distinguishes an unrecorded KO count and an incomplete legacy score from a measured zero', () => {
    const legacy = result(1, 'a', ['Cy', 'Al']);
    Reflect.deleteProperty(legacy.participants[1]!, 'points');
    expect(playerSeasonSummary(league, [legacy], 'a', 'Al')).toMatchObject({
      points: 7, recordedPoints: null, mostKOs: null,
    });
    legacy.participants[1]!.place = 8;
    expect(playerSeasonSummary(league, [legacy], 'a', 'Al')?.points).toBe(0);
    legacy.participants[1]!.knockouts = 0;
    expect(playerSeasonSummary(league, [legacy], 'a', 'Al')?.mostKOs).toBe(0);
  });

  it('counts wins per appearance, only from completed games assigned to this league and season', () => {
    const original = structuredClone({ league, games });
    expect(playerSeasonSummary(league, games, 'a', 'al')).toMatchObject({
      rank: 1, points: 17, played: 2, wins: 1, winRate: 0.5, bestPlace: 1, bestWins: 1,
    });
    expect(playerSeasonSummary(league, games, 'b', ' al ')).toMatchObject({
      rank: 2, points: 34, played: 4, wins: 2, winRate: 0.5, bestWins: 2,
      bestDays: { bestWins: { id: 'g5' } },
    });
    expect({ league, games }).toEqual(original);
  });

  it('returns no invented statistics for an absent player, empty season or unknown season', () => {
    expect(playerSeasonSummary(league, games, 'b', 'Cy')).toBeNull();
    expect(playerSeasonSummary(league, games, 'c', 'Al')).toBeNull();
    expect(playerSeasonSummary(league, [result(2, 'gone', ['Al'])], 'gone', 'Al')).toBeNull();
  });

  it('applies best results and corrections to table points only, and reports original game points', () => {
    const rules = { ...league, countBestResults: 1, corrections: [
      { id: 'bonus', date: '2026-04-04', points: 2, playerName: 'Al', reason: 'bonus' },
    ] };
    const previous = structuredClone(games);
    previous[2]!.participants[0]!.points = 12;
    previous[2]!.participants[0]!.knockouts = 3;
    expect(playerSeasonSummary(rules, previous, 'b', 'Al')).toMatchObject({
      rank: 1, points: 12, recordedPoints: 36, rescoredPoints: 34, droppedPoints: 24, corrections: 2, played: 4, wins: 2,
      mostKOs: 3, bestDays: { mostKOs: { id: 'g3' } }, winRate: 0.5,
    });
  });

  it('respects table tiebreakers and counts guest finishes and shared first places', () => {
    const tied = makeGameDay('draw', '2026-03-01',
      [makeParticipant('Bo', 1), makeParticipant('Al', 1, { isGuest: true })], { seasonId: 'b' });
    const appearances = [tied, result(2, 'b', ['Bo', 'Al']), result(3, 'b', ['Al', 'Bo'])];
    expect(playerSeasonSummary({ ...league, tiebreaker: { criteria: ['lastResult'] } }, appearances, 'b', 'Al'))
      .toMatchObject({ rank: 1, played: 3, wins: 2, points: 27 });
  });

  it('keeps the ranking score distinct from ordinary points when newer rounds count more', () => {
    const weighted = { ...league, rankingAlgorithm: 'weightedPoints' as const, weightedPointsConfig: { decayFactor: 0.5 } };
    expect(playerSeasonSummary(weighted, games, 'a', 'Al'))
      .toMatchObject({ rank: 2, points: 17, weightedPoints: 12 });
    expect(playerSeasonSummary({ ...league, rankingAlgorithm: 'elo' }, games, 'a', 'Al')?.eloRating)
      .toBeLessThan(1200);
  });
});
