import { describe, it, expect } from 'vitest';
import { defaultPayoutConfig, computePrizePool, computeRebuyPot, computePayouts } from '../src/domain/logic';
import type { PayoutConfig, Player } from '../src/domain/types';
import { makePlayer } from './domain-fixtures';

// ---------------------------------------------------------------------------
// computePrizePool
// ---------------------------------------------------------------------------
describe('computePrizePool', () => {
  it('calculates pool from players and buyIn', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    expect(computePrizePool(players, 10)).toBe(30);
  });

  it('includes rebuys in pool calculation', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 2 }),
      makePlayer({ id: '2', name: 'B', rebuys: 1 }),
    ];
    // (2 players + 3 rebuys) * 10 = 50
    expect(computePrizePool(players, 10)).toBe(50);
  });

  it('returns 0 for empty player list', () => {
    expect(computePrizePool([], 10)).toBe(0);
  });

  it('returns 0 when buyIn is 0', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 1 }),
    ];
    expect(computePrizePool(players, 0)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// computePayouts
// ---------------------------------------------------------------------------
describe('computePayouts', () => {
  it('calculates percent-based payouts', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 2, value: 30 },
        { place: 3, value: 20 },
      ],
    };
    const result = computePayouts(payout, 100);
    expect(result).toEqual([
      { place: 1, amount: 50 },
      { place: 2, amount: 30 },
      { place: 3, amount: 20 },
    ]);
  });

  it('rounds cent values correctly for percent mode', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 33.33 },
      ],
    };
    // 33.33% of 100 = 33.33
    const result = computePayouts(payout, 100);
    expect(result[0].amount).toBe(33.33);
  });

  it('returns euro values directly in euro mode', () => {
    const payout: PayoutConfig = {
      mode: 'euro',
      entries: [
        { place: 1, value: 75 },
        { place: 2, value: 25 },
      ],
    };
    const result = computePayouts(payout, 200);
    expect(result).toEqual([
      { place: 1, amount: 75 },
      { place: 2, amount: 25 },
    ]);
  });

  it('handles empty entries', () => {
    const payout: PayoutConfig = { mode: 'percent', entries: [] };
    expect(computePayouts(payout, 100)).toEqual([]);
  });

  it('clamps negative prize pool to zero (M09)', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [{ place: 1, value: 100 }],
    };
    const result = computePayouts(payout, -50);
    expect(result[0].amount).toBe(0);
  });

  it('payout sum matches prizePool within $0.01 for 3-way percent split', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 2, value: 30 },
        { place: 3, value: 20 },
      ],
    };
    // Test with various prize pool values including difficult ones
    for (const pool of [100, 333, 777, 1000, 37, 99.99]) {
      const result = computePayouts(payout, pool);
      const sum = result.reduce((s, r) => s + r.amount, 0);
      expect(Math.abs(sum - pool)).toBeLessThanOrEqual(0.01);
    }
  });

  it('normalizes 33/33/34 percent split to match prizePool exactly', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 34 },
        { place: 2, value: 33 },
        { place: 3, value: 33 },
      ],
    };
    const result = computePayouts(payout, 100);
    const sum = result.reduce((s, r) => s + r.amount, 0);
    expect(sum).toBe(100); // remainder goes to 1st place
  });

  it('euro mode clamps overpayout to prizePool', () => {
    const payout: PayoutConfig = {
      mode: 'euro',
      entries: [
        { place: 1, value: 80 },
        { place: 2, value: 40 },
      ],
    };
    const result = computePayouts(payout, 100);
    const sum = result.reduce((s, r) => s + r.amount, 0);
    expect(sum).toBeLessThanOrEqual(100);
  });
});

// ---------------------------------------------------------------------------
// computePrizePool with add-ons
// ---------------------------------------------------------------------------
describe('computePrizePool with add-ons', () => {
  it('includes add-on costs in prize pool', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', addOn: true }),
      makePlayer({ id: '2', name: 'B', addOn: true }),
      makePlayer({ id: '3', name: 'C', addOn: false }),
    ];
    // 3 × 10 buy-in + 0 rebuys + 2 × 15 add-on = 30 + 30 = 60
    expect(computePrizePool(players, 10, 10, 15)).toBe(60);
  });

  it('combines rebuys and add-ons', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 2, addOn: true }),
      makePlayer({ id: '2', name: 'B', rebuys: 0, addOn: false }),
    ];
    // 2 × 10 buy-in + 2 × 10 rebuy + 1 × 10 add-on = 20 + 20 + 10 = 50
    expect(computePrizePool(players, 10, 10, 10)).toBe(50);
  });
});

// ---------------------------------------------------------------------------
// computePrizePool with separateRebuyPot
// ---------------------------------------------------------------------------
describe('computePrizePool with separateRebuyPot', () => {
  it('excludes rebuys from prize pool when separateRebuyPot is true', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 2 }),
      makePlayer({ id: '2', name: 'B', rebuys: 1 }),
    ];
    // Without separate pot: 2 × 10 + 3 × 10 = 50
    expect(computePrizePool(players, 10, 10, undefined, false)).toBe(50);
    // With separate pot: 2 × 10 = 20 (rebuys excluded)
    expect(computePrizePool(players, 10, 10, undefined, true)).toBe(20);
  });

  it('still includes add-ons when separateRebuyPot is true', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 1, addOn: true }),
      makePlayer({ id: '2', name: 'B', rebuys: 0, addOn: true }),
    ];
    // With separate pot: 2 × 10 buy-in + 0 rebuys + 2 × 15 add-on = 50
    expect(computePrizePool(players, 10, 10, 15, true)).toBe(50);
  });
});

// ---------------------------------------------------------------------------
// computeRebuyPot
// ---------------------------------------------------------------------------
describe('computeRebuyPot', () => {
  it('computes total rebuy pot', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 2 }),
      makePlayer({ id: '2', name: 'B', rebuys: 1 }),
      makePlayer({ id: '3', name: 'C', rebuys: 0 }),
    ];
    expect(computeRebuyPot(players, 10)).toBe(30);
  });

  it('returns 0 when no rebuys', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 0 }),
    ];
    expect(computeRebuyPot(players, 10)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Prizepool Complex Calculations
// ---------------------------------------------------------------------------
describe('Prizepool Complex Calculations', () => {
  function makePlayers(count: number, rebuys = 0, addOn = false): Player[] {
    return Array.from({ length: count }, (_, i) => ({
      id: `p${i + 1}`,
      name: `Player ${i + 1}`,
      status: 'active' as const,
      rebuys,
      addOn,
      knockouts: 0,
      seatIndex: i,
    }));
  }

  it('computes prizepool with buyIn + rebuy + addOn all active', () => {
    const players = makePlayers(6, 2, true); // 6 players, 2 rebuys each, all with addon
    const buyIn = 50;
    const rebuyCost = 30;
    const addOnCost = 25;
    // 6*50 (buy-ins) + 12*30 (rebuys) + 6*25 (add-ons) = 300 + 360 + 150 = 810
    const pool = computePrizePool(players, buyIn, rebuyCost, addOnCost);
    expect(pool).toBe(810);
  });

  it('computePayouts with 1 paid place gives winner everything', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [{ place: 1, value: 100 }],
    };
    const result = computePayouts(payout, 500);
    expect(result).toHaveLength(1);
    expect(result[0]!.place).toBe(1);
    expect(result[0]!.amount).toBe(500);
  });

  it('computePayouts percent sum matches prizepool (no rounding loss)', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 2, value: 30 },
        { place: 3, value: 20 },
      ],
    };
    const prizePool = 1000;
    const result = computePayouts(payout, prizePool);
    const sum = result.reduce((s, r) => s + r.amount, 0);
    expect(sum).toBe(prizePool);
  });

  it('computePayouts with fixed mode returns exact values regardless of pool', () => {
    const payout: PayoutConfig = {
      mode: 'fixed',
      entries: [
        { place: 1, value: 300 },
        { place: 2, value: 150 },
      ],
    };
    const result = computePayouts(payout, 9999); // pool ignored for fixed
    expect(result[0]!.amount).toBe(300);
    expect(result[1]!.amount).toBe(150);
  });

  it('computePayouts handles 0 prizepool gracefully', () => {
    const payout = defaultPayoutConfig();
    const result = computePayouts(payout, 0);
    expect(result.every(r => r.amount === 0)).toBe(true);
  });

  it('rebuy pot computed separately when separatePot is true', () => {
    const players = makePlayers(5, 2); // 5 players, 2 rebuys each = 10 rebuys total
    const rebuyCost = 15;
    const rebuyPot = computeRebuyPot(players, rebuyCost);
    expect(rebuyPot).toBe(150); // 10 * 15
  });
});
