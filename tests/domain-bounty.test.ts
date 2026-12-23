import { describe, it, expect, vi } from 'vitest';
import { defaultBountyConfig, drawMysteryBounty, parseConfigObject } from '../src/domain/logic';

// ---------------------------------------------------------------------------
// defaultBountyConfig
// ---------------------------------------------------------------------------
describe('defaultBountyConfig', () => {
  it('returns disabled bounty with default amount', () => {
    const config = defaultBountyConfig();
    expect(config.enabled).toBe(false);
    expect(config.amount).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// Mystery Bounty
// ---------------------------------------------------------------------------
describe('drawMysteryBounty', () => {
  it('returns correct amount and remaining pool', () => {
    // Use a fixed seed by mocking Math.random
    vi.spyOn(Math, 'random').mockReturnValue(0.0); // will pick index 0
    const result = drawMysteryBounty([5, 10, 20]);
    expect(result.amount).toBe(5);
    expect(result.remainingPool).toEqual([10, 20]);
    vi.restoreAllMocks();
  });

  it('handles empty pool', () => {
    const result = drawMysteryBounty([]);
    expect(result.amount).toBe(0);
    expect(result.remainingPool).toEqual([]);
  });

  it('removes exactly one element from pool', () => {
    const pool = [1, 2, 3, 4, 5];
    const result = drawMysteryBounty(pool);
    expect(result.remainingPool).toHaveLength(4);
    expect(pool).toHaveLength(5); // original unchanged
  });
});

describe('defaultBountyConfig', () => {
  it('includes type field defaulting to fixed', () => {
    const config = defaultBountyConfig();
    expect(config.type).toBe('fixed');
    expect(config.enabled).toBe(false);
    expect(config.amount).toBe(5);
  });
});

describe('parseConfigObject — bounty backward compatibility', () => {
  it('defaults bounty type to fixed for old configs', () => {
    const raw = {
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      bounty: { enabled: true, amount: 10 },
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config).not.toBeNull();
    expect(config!.bounty.type).toBe('fixed');
    expect(config!.bounty.mysteryPool).toBeUndefined();
  });

  it('preserves mystery bounty type and pool', () => {
    const raw = {
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      bounty: { enabled: true, amount: 5, type: 'mystery', mysteryPool: [1, 2, 5, 10] },
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config).not.toBeNull();
    expect(config!.bounty.type).toBe('mystery');
    expect(config!.bounty.mysteryPool).toEqual([1, 2, 5, 10]);
  });

  it('parses leagueId from config', () => {
    const raw = {
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      leagueId: 'league_123',
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config).not.toBeNull();
    expect(config!.leagueId).toBe('league_123');
  });
});

// ---------------------------------------------------------------------------
// Mystery Bounty Edge Cases
// ---------------------------------------------------------------------------

describe('drawMysteryBounty edge cases', () => {
  it('returns amount: 0 for empty pool', () => {
    const result = drawMysteryBounty([]);
    expect(result.amount).toBe(0);
    expect(result.remainingPool).toEqual([]);
  });

  it('draws the only value from a single-item pool', () => {
    const result = drawMysteryBounty([500]);
    expect(result.amount).toBe(500);
    expect(result.remainingPool).toEqual([]);
  });

  it('reduces pool by exactly one item', () => {
    const pool = [100, 200, 300, 400, 500];
    const result = drawMysteryBounty(pool);
    expect(result.remainingPool).toHaveLength(4);
    expect(pool.reduce((a, b) => a + b, 0)).toBe(
      result.amount + result.remainingPool.reduce((a, b) => a + b, 0)
    );
  });

  it('draws from a pool with duplicate values', () => {
    const pool = [100, 100, 100];
    const result = drawMysteryBounty(pool);
    expect(result.amount).toBe(100);
    expect(result.remainingPool).toHaveLength(2);
  });

  it('successive draws exhaust the pool completely', () => {
    let pool = [50, 100, 200];
    const drawn: number[] = [];
    while (pool.length > 0) {
      const result = drawMysteryBounty(pool);
      drawn.push(result.amount);
      pool = result.remainingPool;
    }
    expect(drawn).toHaveLength(3);
    expect(drawn.sort((a, b) => a - b)).toEqual([50, 100, 200]);
    // Final draw from empty pool
    const final = drawMysteryBounty(pool);
    expect(final.amount).toBe(0);
  });

  it('does not mutate the original pool array', () => {
    const pool = [100, 200, 300];
    const copy = [...pool];
    drawMysteryBounty(pool);
    expect(pool).toEqual(copy);
  });
});
