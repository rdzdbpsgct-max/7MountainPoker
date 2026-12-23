import { describe, it, expect } from 'vitest';
import { computePlayerStats, computeHistoricalDurationEstimate, computePlayerTrends } from '../src/domain/logic';
import type { TournamentResult } from '../src/domain/types';

// ---------------------------------------------------------------------------
// Player Statistics
// ---------------------------------------------------------------------------
describe('computePlayerStats', () => {
  it('aggregates across multiple tournaments', () => {
    const history = [
      {
        id: '1', name: 'T1', date: '2026-01-01', playerCount: 3, buyIn: 10, prizePool: 30,
        players: [
          { name: 'Alice', place: 1, payout: 21, rebuys: 0, addOn: false, knockouts: 2, bountyEarned: 0, netBalance: 11 },
          { name: 'Bob', place: 2, payout: 9, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -1 },
          { name: 'Carol', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
        bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
        addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 1500, levelsPlayed: 3,
      },
      {
        id: '2', name: 'T2', date: '2026-01-08', playerCount: 3, buyIn: 10, prizePool: 30,
        players: [
          { name: 'Bob', place: 1, payout: 21, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 11 },
          { name: 'Alice', place: 2, payout: 9, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: -1 },
          { name: 'Carol', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
        bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
        addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 1200, levelsPlayed: 2,
      },
    ];
    const stats = computePlayerStats(history);
    expect(stats).toHaveLength(3);
    // Alice: net 11 + -1 = 10, should be first
    const alice = stats.find((s) => s.name === 'Alice')!;
    expect(alice.tournaments).toBe(2);
    expect(alice.wins).toBe(1);
    expect(alice.cashes).toBe(2);
    expect(alice.netBalance).toBe(10);
    expect(alice.avgPlace).toBe(1.5);
    expect(alice.bestPlace).toBe(1);
    expect(alice.knockouts).toBe(3);
    // Bob: net -1 + 11 = 10
    const bob = stats.find((s) => s.name === 'Bob')!;
    expect(bob.wins).toBe(1);
    expect(bob.netBalance).toBe(10);
    // Carol: always 3rd
    const carol = stats.find((s) => s.name === 'Carol')!;
    expect(carol.tournaments).toBe(2);
    expect(carol.wins).toBe(0);
    expect(carol.cashes).toBe(0);
    expect(carol.netBalance).toBe(-20);
    expect(carol.avgPlace).toBe(3);
  });

  it('normalizes player names (case-insensitive)', () => {
    const history = [
      {
        id: '1', name: 'T1', date: '2026-01-01', playerCount: 2, buyIn: 10, prizePool: 20,
        players: [
          { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
          { name: 'bob', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
        bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
        addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 600, levelsPlayed: 1,
      },
      {
        id: '2', name: 'T2', date: '2026-01-08', playerCount: 2, buyIn: 10, prizePool: 20,
        players: [
          { name: 'Bob', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
          { name: 'ALICE', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
        ],
        bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
        addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 600, levelsPlayed: 1,
      },
    ];
    const stats = computePlayerStats(history);
    // Should be 2 players, not 4
    expect(stats).toHaveLength(2);
  });

  it('returns empty array for empty history', () => {
    expect(computePlayerStats([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Player Trends
// ---------------------------------------------------------------------------
describe('computePlayerTrends', () => {
  const makeResult = (id: string, date: string, buyIn: number, players: { name: string; place: number; payout: number; rebuys: number; addOn: boolean; knockouts: number; bountyEarned: number; netBalance: number }[]) => ({
    id, name: 'T', date, playerCount: players.length, buyIn, prizePool: buyIn * players.length,
    players, bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
    addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 600, levelsPlayed: 1,
  });

  it('computes cumulative profit across tournaments', () => {
    const history = [
      makeResult('1', '2026-01-01', 10, [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
        { name: 'Bob', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
      ]),
      makeResult('2', '2026-01-08', 10, [
        { name: 'Bob', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
        { name: 'Alice', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
      ]),
    ];
    const trends = computePlayerTrends(history, 'Alice');
    expect(trends).toHaveLength(2);
    // T1: payout 20, cost 10 → profit 10
    expect(trends[0].profit).toBe(10);
    expect(trends[0].cumulativeProfit).toBe(10);
    expect(trends[0].cashed).toBe(true);
    // T2: payout 0, cost 10 → profit -10
    expect(trends[1].profit).toBe(-10);
    expect(trends[1].cumulativeProfit).toBe(0);
    expect(trends[1].cashed).toBe(false);
  });

  it('returns empty array for unknown player', () => {
    const trends = computePlayerTrends([], 'Nobody');
    expect(trends).toEqual([]);
  });

  it('calculates ROI correctly', () => {
    const history = [
      makeResult('1', '2026-01-01', 50, [
        { name: 'Alice', place: 1, payout: 100, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 50 },
      ]),
    ];
    const trends = computePlayerTrends(history, 'Alice');
    expect(trends).toHaveLength(1);
    // cost = 50, profit = 50, ROI = 100%
    expect(trends[0].roi).toBe(100);
  });

  it('handles rebuys in cost calculation', () => {
    const history = [
      makeResult('1', '2026-01-01', 10, [
        { name: 'Alice', place: 1, payout: 40, rebuys: 2, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
      ]),
    ];
    const trends = computePlayerTrends(history, 'Alice');
    // cost = 10 (buy-in) + 2*10 (rebuys) = 30, profit = 40 - 30 = 10
    expect(trends[0].profit).toBe(10);
    expect(trends[0].roi).toBe(33); // Math.round(10/30 * 100) = 33
  });

  it('is case-insensitive on player name', () => {
    const history = [
      makeResult('1', '2026-01-01', 10, [
        { name: 'ALICE', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
      ]),
    ];
    const trends = computePlayerTrends(history, 'alice');
    expect(trends).toHaveLength(1);
  });

  it('sorts by date ascending', () => {
    const history = [
      makeResult('2', '2026-03-01', 10, [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
      ]),
      makeResult('1', '2026-01-01', 10, [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
      ]),
    ];
    const trends = computePlayerTrends(history, 'Alice');
    expect(trends[0].date).toBe('2026-01-01');
    expect(trends[1].date).toBe('2026-03-01');
  });
});

// ─── computeHistoricalDurationEstimate ──────────────────────────────────────

describe('computeHistoricalDurationEstimate', () => {
  function makeResult(playerCount: number, elapsedSeconds: number): TournamentResult {
    return {
      id: `t-${Math.random()}`,
      name: 'Test',
      date: new Date().toISOString(),
      playerCount,
      buyIn: 10,
      prizePool: playerCount * 10,
      players: [],
      bountyEnabled: false,
      bountyAmount: 0,
      rebuyEnabled: false,
      totalRebuys: 0,
      addOnEnabled: false,
      totalAddOns: 0,
      elapsedSeconds,
      levelsPlayed: 10,
    };
  }

  it('returns null for fewer than 3 matching tournaments', () => {
    const history = [makeResult(10, 7200), makeResult(10, 7800)];
    expect(computeHistoricalDurationEstimate(10, history)).toBeNull();
  });

  it('returns null for empty history', () => {
    expect(computeHistoricalDurationEstimate(10, [])).toBeNull();
  });

  it('returns null for playerCount <= 0', () => {
    const history = [makeResult(10, 7200), makeResult(10, 7800), makeResult(10, 8400)];
    expect(computeHistoricalDurationEstimate(0, history)).toBeNull();
  });

  it('ignores tournaments with elapsedSeconds === 0', () => {
    const history = [
      makeResult(10, 0),
      makeResult(10, 0),
      makeResult(10, 0),
      makeResult(10, 7200),
      makeResult(10, 7800),
    ];
    // Only 2 valid tournaments → null
    expect(computeHistoricalDurationEstimate(10, history)).toBeNull();
  });

  it('ignores tournaments with playerCount === 0', () => {
    const history = [
      makeResult(0, 7200),
      makeResult(0, 7800),
      makeResult(0, 8400),
      makeResult(10, 7200),
    ];
    // Only 1 valid similar tournament → null
    expect(computeHistoricalDurationEstimate(10, history)).toBeNull();
  });

  it('filters by ±30% player count range', () => {
    // Current: 10 players → range 7–13
    const history = [
      makeResult(5, 3600),   // too small (5 < 7)
      makeResult(15, 10800), // too large (15 > 13)
      makeResult(10, 7200),
      makeResult(10, 7200),
      makeResult(10, 7200),
    ];
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result).not.toBeNull();
    expect(result!.sampleSize).toBe(3); // only the 3 with playerCount=10
  });

  it('includes tournaments at exact boundary of ±30%', () => {
    // Current: 10 → lowerBound=7, upperBound=13
    const history = [
      makeResult(7, 5040),   // exactly at lower bound (7 >= 7)
      makeResult(13, 9360),  // exactly at upper bound (13 <= 13)
      makeResult(10, 7200),
    ];
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result).not.toBeNull();
    expect(result!.sampleSize).toBe(3);
  });

  it('computes median correctly for odd sample size', () => {
    // 3 tournaments, 10 players each
    // perPlayer: 600, 720, 840 → median = 720
    const history = [
      makeResult(10, 6000),  // 600/player
      makeResult(10, 7200),  // 720/player
      makeResult(10, 8400),  // 840/player
    ];
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result).not.toBeNull();
    expect(result!.estimateSeconds).toBe(7200); // 720 * 10
  });

  it('computes median correctly for even sample size', () => {
    // 4 tournaments, 10 players each
    // perPlayer: 600, 700, 800, 900 → median = (700+800)/2 = 750
    const history = [
      makeResult(10, 6000),
      makeResult(10, 7000),
      makeResult(10, 8000),
      makeResult(10, 9000),
    ];
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result).not.toBeNull();
    expect(result!.estimateSeconds).toBe(7500); // 750 * 10
  });

  it('returns low confidence for 3-4 matches', () => {
    const history = [
      makeResult(10, 7200),
      makeResult(10, 7200),
      makeResult(10, 7200),
    ];
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result!.confidence).toBe('low');
    expect(result!.sampleSize).toBe(3);
  });

  it('returns medium confidence for 5-7 matches', () => {
    const history = Array.from({ length: 5 }, () => makeResult(10, 7200));
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result!.confidence).toBe('medium');
    expect(result!.sampleSize).toBe(5);
  });

  it('returns high confidence for >= 8 matches', () => {
    const history = Array.from({ length: 8 }, () => makeResult(10, 7200));
    const result = computeHistoricalDurationEstimate(10, history);
    expect(result!.confidence).toBe('high');
    expect(result!.sampleSize).toBe(8);
  });

  it('scales estimate by current player count', () => {
    // History: 10-player tournaments, 720s/player median
    // Current: 8 players → 720 * 8 = 5760
    const history = [
      makeResult(10, 7200),
      makeResult(10, 7200),
      makeResult(10, 7200),
    ];
    const result = computeHistoricalDurationEstimate(8, history);
    expect(result).not.toBeNull();
    expect(result!.estimateSeconds).toBe(5760); // 720 * 8
  });
});
