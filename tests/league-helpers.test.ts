import type { ChipDenomination, GameDay, GameDayParticipant, League, Player, Table } from '../src/domain/types';
import {
  applyPlayerNameList,
  buildGameDayParticipants,
  buildTournamentResult,
  computeBurnInOffset,
  computeExtendedStandings,
  computePlayerBadges,
  computeRivalries,
  computeStartingStackSplit,
  defaultConfig,
  hasSponsorSlide,
  mergeToFinalTable,
  parsePlayerNameList,
  sanitizeBranding,
} from '../src/domain/logic';
import { decodeResult7mpx, encodeResult7mpx } from '../src/domain/interchange';

const points = { entries: [1, 2, 3, 4, 5].map((place) => ({ place, points: 6 - place })) };

function league(overrides?: Partial<League>): League {
  return { id: 'l1', name: 'Jahresliga', pointSystem: points, createdAt: '2026-01-01T00:00:00Z', ...overrides };
}

function participant(name: string, place: number, extra?: Partial<GameDayParticipant>): GameDayParticipant {
  return {
    name, place, points: 6 - place, buyIn: 20, rebuys: 0, addOnCost: 0,
    payout: place === 1 ? 60 : place === 2 ? 40 : 0, netBalance: 0, ...extra,
  };
}

function gameDay(id: string, date: string, ps: GameDayParticipant[]): GameDay {
  return { id, leagueId: 'l1', date, participants: ps, totalPrizePool: 100, totalBuyIns: 100, cashBalance: 0 };
}

describe('league drop results & qualification', () => {
  // Anna: 1st, 5th, 1st → 5 + 1 + 5; Ben: 2nd, 1st, 2nd → 4 + 5 + 4
  const days = [
    gameDay('g1', '2026-01-10', [participant('Anna', 1), participant('Ben', 2), participant('Cem', 3), participant('Dana', 4), participant('Eli', 5)]),
    gameDay('g2', '2026-02-10', [participant('Ben', 1), participant('Cem', 2), participant('Dana', 3), participant('Eli', 4), participant('Anna', 5)]),
    gameDay('g3', '2026-03-10', [participant('Anna', 1), participant('Ben', 2), participant('Cem', 3), participant('Dana', 4), participant('Eli', 5)]),
  ];

  it('counts only the best N results and reports dropped points', () => {
    const all = computeExtendedStandings(league(), days);
    expect(all.find((s) => s.name === 'Anna')!.points).toBe(11);
    const best2 = computeExtendedStandings(league({ countBestResults: 2 }), days);
    const anna = best2.find((s) => s.name === 'Anna')!;
    const ben = best2.find((s) => s.name === 'Ben')!;
    expect(anna.points).toBe(10);
    expect(anna.droppedPoints).toBe(1);
    expect(ben.points).toBe(9);
    expect(best2[0]!.name).toBe('Anna');
  });

  it('adds corrections after dropping results', () => {
    const s = computeExtendedStandings(
      league({ countBestResults: 2, corrections: [{ id: 'c1', playerName: 'Anna', points: -3, reason: 'late', date: '2026-03-11' }] }),
      days,
    );
    expect(s.find((x) => x.name === 'Anna')!.points).toBe(7);
  });

  it('marks the qualification spots and skips players below minimum participation', () => {
    const extra = gameDay('g4', '2026-04-10', [participant('Finn', 1), participant('Anna', 2)]);
    const s = computeExtendedStandings(league({ qualificationSpots: 2, minParticipation: 2 }), [...days, extra]);
    const qualified = s.filter((x) => x.qualified).map((x) => x.name);
    expect(qualified).toHaveLength(2);
    expect(qualified).not.toContain('Finn');
  });
});

describe('achievements', () => {
  it('finds nemesis and favourite victim from eliminatedBy', () => {
    const days = [
      gameDay('g1', '2026-01-10', [participant('Anna', 1), participant('Ben', 2, { eliminatedBy: 'Anna' }), participant('Cem', 3, { eliminatedBy: 'Anna' })]),
      gameDay('g2', '2026-02-10', [participant('Cem', 1), participant('Ben', 2, { eliminatedBy: 'Anna' }), participant('Anna', 3, { eliminatedBy: 'Cem' })]),
    ];
    const ben = computeRivalries('Ben', days);
    expect(ben.nemesis).toEqual({ name: 'Anna', count: 2 });
    const anna = computeRivalries('anna', days);
    expect(anna.favoriteVictim).toEqual({ name: 'Ben', count: 2 });
    expect(anna.nemesis).toBeUndefined(); // only once
  });

  it('awards streak, podium, iron-man and bubble badges', () => {
    const field = (winner: string, second: string, third: string, fourth: string) => [
      participant(winner, 1), participant(second, 2), participant(third, 3), participant(fourth, 4),
    ];
    const days = [
      gameDay('g1', '2026-01-10', field('Anna', 'Ben', 'Cem', 'Dana')),
      gameDay('g2', '2026-02-10', field('Anna', 'Cem', 'Ben', 'Dana')),
      gameDay('g3', '2026-03-10', field('Ben', 'Anna', 'Dana', 'Cem')),
      gameDay('g4', '2026-04-10', field('Anna', 'Ben', 'Dana', 'Cem')),
    ];
    const anna = computePlayerBadges('Anna', days).map((b) => b.id);
    expect(anna).toEqual(expect.arrayContaining(['multiWinner', 'winStreak', 'cashStreak', 'podium', 'ironMan']));
    // Cem: 3rd (bubble, 2 paid), 2nd, 4th, 4th → bubble once only
    expect(computePlayerBadges('Cem', days).map((b) => b.id)).not.toContain('bubble');
    // Dana finished 3rd twice right behind the paid places
    expect(computePlayerBadges('Dana', days).map((b) => b.id)).toContain('bubble');
  });

  it('records who eliminated whom in results, game days and 7MPX', () => {
    const config = defaultConfig();
    config.players = [
      { id: 'a', name: 'Anna', status: 'active', rebuys: 0, addOn: false, placement: null, eliminatedBy: null, knockouts: 1 },
      { id: 'b', name: 'Ben', status: 'eliminated', rebuys: 0, addOn: false, placement: 2, eliminatedBy: 'a', knockouts: 0 },
    ];
    const result = buildTournamentResult(config, 0);
    expect(result.players.find((p) => p.name === 'Ben')!.eliminatedBy).toBe('Anna');
    expect(result.players.find((p) => p.name === 'Anna')!.eliminatedBy).toBeUndefined();
    const parts = buildGameDayParticipants(result, league());
    expect(parts.find((p) => p.name === 'Ben')!.eliminatedBy).toBe('Anna');
    const decoded = decodeResult7mpx(encodeResult7mpx(result));
    expect(decoded!.players.find((p) => p.name === 'Ben')!.eliminatedBy).toBe('Anna');
  });
});

describe('display branding', () => {
  it('sanitizes texts and rejects unsafe logos', () => {
    expect(sanitizeBranding(undefined)).toBeUndefined();
    expect(sanitizeBranding({ clubName: '   ' })).toBeUndefined();
    const b = sanitizeBranding({ clubName: '  Club   7  ', logoDataUrl: 'javascript:alert(1)', extra: 1 });
    expect(b).toEqual({ clubName: 'Club 7' });
    const ok = sanitizeBranding({ logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=' });
    expect(ok?.logoDataUrl).toContain('data:image/png');
    expect(sanitizeBranding({ logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' })).toBeUndefined();
    expect(sanitizeBranding({ clubName: 'x'.repeat(200) })!.clubName).toHaveLength(60);
  });

  it('adds a sponsor slide only with logo or sponsor text', () => {
    expect(hasSponsorSlide({ clubName: 'Club' })).toBe(false);
    expect(hasSponsorSlide({ sponsorText: 'Danke!' })).toBe(true);
  });

  it('cycles the burn-in offset within a few pixels', () => {
    const offsets = Array.from({ length: 10 }, (_, i) => computeBurnInOffset(i * 120_000));
    expect(new Set(offsets.map((o) => `${o.x},${o.y}`)).size).toBeGreaterThan(4);
    expect(offsets.every((o) => Math.abs(o.x) <= 3 && Math.abs(o.y) <= 3)).toBe(true);
  });
});

describe('setup helpers', () => {
  it('parses pasted name lists', () => {
    const text = '1. Anna\n2) Ben\n- Cem, Dana; anna\n\n• Eli\t✅ Finn';
    expect(parsePlayerNameList(text)).toEqual(['Anna', 'Ben', 'Cem', 'Dana', 'Eli', 'Finn']);
    expect(parsePlayerNameList(Array.from({ length: 30 }, (_, i) => `P${i}`).join('\n'))).toHaveLength(20);
  });

  it('applies a name list keeping existing ids', () => {
    const players: Player[] = [
      { id: 'x1', name: 'Spieler 1', status: 'active', rebuys: 0, addOn: false, placement: null, eliminatedBy: null, knockouts: 0 },
      { id: 'x2', name: 'Spieler 2', status: 'active', rebuys: 0, addOn: false, placement: null, eliminatedBy: null, knockouts: 0 },
    ];
    const next = applyPlayerNameList(players, ['Anna', 'Ben', 'Cem']);
    expect(next.map((p) => p.name)).toEqual(['Anna', 'Ben', 'Cem']);
    expect(next[0]!.id).toBe('x1');
    expect(next[2]!.id).not.toBe('x2');
    expect(applyPlayerNameList(players, ['Solo'])).toBe(players);
  });

  it('splits a starting stack into chips', () => {
    const denoms: ChipDenomination[] = [25, 100, 500, 1000, 5000].map((value, i) => ({ id: `d${i}`, value, color: '#000', label: String(value) }));
    for (const stack of [10_000, 20_000, 30_000]) {
      const split = computeStartingStackSplit(stack, denoms)!;
      expect(split.reduce((sum, e) => sum + e.value * e.count, 0)).toBe(stack);
      expect(split[0]!.value).toBe(25);
      expect(split[0]!.count).toBeGreaterThanOrEqual(4);
    }
    // 5000 chip is more than half of 8000 and is not used
    expect(computeStartingStackSplit(8_000, denoms)!.some((e) => e.value === 5000)).toBe(false);
    // 1,010 cannot be made from 25-chips
    expect(computeStartingStackSplit(1_010, denoms)).toBeNull();
  });

  it('redraws seats at the final table when asked', () => {
    const mk = (id: string, ids: string[]): Table => ({
      id, name: id, maxSeats: 9, status: 'active', dealerSeat: null,
      seats: Array.from({ length: 9 }, (_, i) => ({ seatNumber: i + 1, playerId: ids[i] ?? null })),
    });
    const players: Player[] = ['p1', 'p2', 'p3', 'p4'].map((id) => ({
      id, name: id, status: 'active', rebuys: 0, addOn: false, placement: null, eliminatedBy: null, knockouts: 0,
    }));
    const tables = [mk('t1', ['p1', 'p2']), mk('t2', ['p3', 'p4'])];
    const plain = mergeToFinalTable(tables, players);
    expect(plain.tables[0]!.seats.slice(0, 4).map((s) => s.playerId)).toEqual(['p1', 'p2', 'p3', 'p4']);
    // random() = 0 reverses-rotates the order deterministically
    const redrawn = mergeToFinalTable(tables, players, { redraw: true, random: () => 0 });
    const order = redrawn.tables[0]!.seats.slice(0, 4).map((s) => s.playerId);
    expect(order).not.toEqual(['p1', 'p2', 'p3', 'p4']);
    expect([...order].sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
    // Players already at the final table get a move when their seat changes
    expect(redrawn.moves.some((m) => m.fromTableId === 't1')).toBe(true);
  });
});
