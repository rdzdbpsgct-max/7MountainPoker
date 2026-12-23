import { describe, it, expect } from 'vitest';
import {
  defaultPlayers,
  isRebuyActive,
  defaultRebuyConfig,
  defaultAddOnConfig,
  computeTotalRebuys,
  computeTotalAddOns,
  computeNextPlacement,
  computeAverageStack,
  movePlayer,
  shufflePlayers,
  computeAverageStackInBB,
  isBubble,
  isInTheMoney,
  advanceDealer,
  initializePlayerStacks,
  findChipLeader,
  computeAverageStackFromPlayers,
  addRebuyToStack,
  addAddOnToStack,
  canPlayerRebuy,
  isLateRegistrationOpen,
  reEnterPlayer,
  canReEntry,
} from '../src/domain/logic';
import type { Level, RebuyConfig, Player } from '../src/domain/types';
import { makePlayer } from './domain-fixtures';

// ---------------------------------------------------------------------------
// defaultPlayers
// ---------------------------------------------------------------------------
describe('defaultPlayers', () => {
  it('creates correct number of players', () => {
    const players = defaultPlayers(5);
    expect(players).toHaveLength(5);
  });

  it('assigns sequential names', () => {
    const players = defaultPlayers(3);
    expect(players[0].name).toBe('Spieler 1');
    expect(players[1].name).toBe('Spieler 2');
    expect(players[2].name).toBe('Spieler 3');
  });

  it('each player has a unique id', () => {
    const players = defaultPlayers(4);
    const ids = new Set(players.map(p => p.id));
    expect(ids.size).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// isRebuyActive
// ---------------------------------------------------------------------------
describe('isRebuyActive', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
    { id: '3', type: 'break', durationSeconds: 300, label: 'Break' },
    { id: '4', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
    { id: '5', type: 'level', durationSeconds: 600, smallBlind: 200, bigBlind: 400 },
  ];

  it('returns false when rebuy is disabled', () => {
    const rebuy: RebuyConfig = { enabled: false, limitType: 'levels', levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 };
    expect(isRebuyActive(rebuy, 0, levels, 0)).toBe(false);
  });

  it('returns true during level-based rebuy period', () => {
    const rebuy: RebuyConfig = { enabled: true, limitType: 'levels', levelLimit: 2, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 };
    expect(isRebuyActive(rebuy, 0, levels, 0)).toBe(true);
    expect(isRebuyActive(rebuy, 1, levels, 0)).toBe(true);
  });

  it('returns false after level-based rebuy period ends', () => {
    const rebuy: RebuyConfig = { enabled: true, limitType: 'levels', levelLimit: 2, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 };
    expect(isRebuyActive(rebuy, 3, levels, 0)).toBe(false);
  });

  it('returns true during time-based rebuy period', () => {
    const rebuy: RebuyConfig = { enabled: true, limitType: 'time', levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 };
    expect(isRebuyActive(rebuy, 0, levels, 1800)).toBe(true);
  });

  it('returns false after time-based rebuy period ends', () => {
    const rebuy: RebuyConfig = { enabled: true, limitType: 'time', levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 };
    expect(isRebuyActive(rebuy, 0, levels, 3600)).toBe(false);
    expect(isRebuyActive(rebuy, 0, levels, 4000)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// isLateRegistrationOpen
// ---------------------------------------------------------------------------

describe('isLateRegistrationOpen', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
    { id: '3', type: 'break', durationSeconds: 300, label: 'Break' },
    { id: '4', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
  ];
  const baseConfig = {
    name: '', levels, anteEnabled: false, anteMode: 'standard' as const,
    players: [], dealerIndex: 0, payout: { mode: 'percent' as const, entries: [] },
    rebuy: { enabled: false, limitType: 'levels' as const, levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 },
    addOn: { enabled: false, cost: 10, chips: 20000 },
    bounty: { enabled: false, amount: 0 },
    chips: { enabled: false, colorUpEnabled: false, denominations: [], colorUpSchedule: [] },
    buyIn: 10, startingChips: 20000,
  };

  it('returns false when late registration is not configured', () => {
    expect(isLateRegistrationOpen(baseConfig, 0, levels)).toBe(false);
  });

  it('returns true during the late registration period', () => {
    const config = { ...baseConfig, lateRegistration: { enabled: true, levelLimit: 2 } };
    expect(isLateRegistrationOpen(config, 0, levels)).toBe(true); // play level 1
    expect(isLateRegistrationOpen(config, 1, levels)).toBe(true); // play level 2
  });

  it('returns false after the late registration period', () => {
    const config = { ...baseConfig, lateRegistration: { enabled: true, levelLimit: 2 } };
    expect(isLateRegistrationOpen(config, 3, levels)).toBe(false); // play level 3
  });
});

// ---------------------------------------------------------------------------
// canPlayerRebuy
// ---------------------------------------------------------------------------

describe('canPlayerRebuy', () => {
  const player: Player = { id: 'p1', name: 'Alice', rebuys: 2, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 };
  const rebuy: RebuyConfig = { enabled: true, limitType: 'levels', levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 };

  it('returns true when maxRebuysPerPlayer is undefined (unlimited)', () => {
    expect(canPlayerRebuy(player, rebuy)).toBe(true);
  });

  it('returns true when player has fewer rebuys than the cap', () => {
    expect(canPlayerRebuy(player, { ...rebuy, maxRebuysPerPlayer: 3 })).toBe(true);
  });

  it('returns false when player has reached the cap', () => {
    expect(canPlayerRebuy(player, { ...rebuy, maxRebuysPerPlayer: 2 })).toBe(false);
    expect(canPlayerRebuy(player, { ...rebuy, maxRebuysPerPlayer: 1 })).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// computeTotalRebuys
// ---------------------------------------------------------------------------
describe('computeTotalRebuys', () => {
  it('sums rebuys across all players', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 2 }),
      makePlayer({ id: '2', name: 'B', rebuys: 1 }),
      makePlayer({ id: '3', name: 'C', rebuys: 0 }),
    ];
    expect(computeTotalRebuys(players)).toBe(3);
  });

  it('returns 0 for empty player list', () => {
    expect(computeTotalRebuys([])).toBe(0);
  });

  it('returns 0 when no player has rebuys', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    expect(computeTotalRebuys(players)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// computeNextPlacement
// ---------------------------------------------------------------------------
describe('computeNextPlacement', () => {
  it('returns total active player count as next placement', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    // 3 active players -> next elimination gets placement 3
    expect(computeNextPlacement(players)).toBe(3);
  });

  it('adjusts after eliminations', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 3 }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    // 2 active players -> next elimination gets placement 2
    expect(computeNextPlacement(players)).toBe(2);
  });

  it('returns 1 when one player remains', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 3 }),
      makePlayer({ id: '3', name: 'C', status: 'eliminated', placement: 2 }),
    ];
    expect(computeNextPlacement(players)).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// defaultAddOnConfig
// ---------------------------------------------------------------------------
describe('defaultAddOnConfig', () => {
  it('returns disabled add-on with default cost and chips', () => {
    const config = defaultAddOnConfig();
    expect(config.enabled).toBe(false);
    expect(config.cost).toBe(10);
    expect(config.chips).toBe(20000);
  });

  it('uses provided buyIn and startingChips', () => {
    const config = defaultAddOnConfig(20, 50000);
    expect(config.cost).toBe(20);
    expect(config.chips).toBe(50000);
  });
});

// ---------------------------------------------------------------------------
// computeTotalAddOns
// ---------------------------------------------------------------------------
describe('computeTotalAddOns', () => {
  it('returns 0 when no players have add-ons', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    expect(computeTotalAddOns(players)).toBe(0);
  });

  it('counts players with add-ons', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', addOn: true }),
      makePlayer({ id: '2', name: 'B', addOn: false }),
      makePlayer({ id: '3', name: 'C', addOn: true }),
    ];
    expect(computeTotalAddOns(players)).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// computeAverageStack
// ---------------------------------------------------------------------------
describe('computeAverageStack', () => {
  it('computes basic average with no rebuys or add-ons', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    // 2 × 20000 / 2 active = 20000
    expect(computeAverageStack(players, 20000, 20000, 20000)).toBe(20000);
  });

  it('increases average when players are eliminated', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 3 }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    // 3 × 20000 / 2 active = 30000
    expect(computeAverageStack(players, 20000, 20000, 20000)).toBe(30000);
  });

  it('includes rebuy chips in total', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 1 }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    // (2 × 20000 + 1 × 20000) / 2 = 30000
    expect(computeAverageStack(players, 20000, 20000, 20000)).toBe(30000);
  });

  it('includes add-on chips in total', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', addOn: true }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    // (2 × 20000 + 1 × 10000) / 2 = 25000
    expect(computeAverageStack(players, 20000, 20000, 10000)).toBe(25000);
  });

  it('combines rebuys, add-ons, and eliminations', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 1, addOn: true }),
      makePlayer({ id: '2', name: 'B', status: 'eliminated', placement: 3, addOn: true }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    // total chips: 3 × 20000 + 1 × 20000 rebuy + 2 × 10000 add-on = 60000 + 20000 + 20000 = 100000
    // active players: 2
    // avg = 50000
    expect(computeAverageStack(players, 20000, 20000, 10000)).toBe(50000);
  });

  it('returns 0 when no active players', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', status: 'eliminated', placement: 2 }),
    ];
    expect(computeAverageStack(players, 20000, 20000, 20000)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// defaultPlayers includes addOn field
// ---------------------------------------------------------------------------
describe('defaultPlayers addOn field', () => {
  it('creates players with addOn set to false', () => {
    const players = defaultPlayers(3);
    players.forEach((p) => {
      expect(p.addOn).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// movePlayer
// ---------------------------------------------------------------------------
describe('movePlayer', () => {
  const players = [
    makePlayer({ id: '1', name: 'Alice' }),
    makePlayer({ id: '2', name: 'Bob' }),
    makePlayer({ id: '3', name: 'Carol' }),
  ];

  it('moves player up (swaps with previous)', () => {
    const result = movePlayer(players, 1, -1);
    expect(result[0].name).toBe('Bob');
    expect(result[1].name).toBe('Alice');
    expect(result[2].name).toBe('Carol');
  });

  it('moves player down (swaps with next)', () => {
    const result = movePlayer(players, 0, 1);
    expect(result[0].name).toBe('Bob');
    expect(result[1].name).toBe('Alice');
    expect(result[2].name).toBe('Carol');
  });

  it('returns same array when moving first player up', () => {
    const result = movePlayer(players, 0, -1);
    expect(result).toBe(players);
  });

  it('returns same array when moving last player down', () => {
    const result = movePlayer(players, 2, 1);
    expect(result).toBe(players);
  });

  it('returns new array (immutability) on valid move', () => {
    const result = movePlayer(players, 1, -1);
    expect(result).not.toBe(players);
    expect(players[0].name).toBe('Alice');
  });
});

// ---------------------------------------------------------------------------
// shufflePlayers
// ---------------------------------------------------------------------------
describe('shufflePlayers', () => {
  it('returns array of same length', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    const { players: shuffled } = shufflePlayers(players);
    expect(shuffled).toHaveLength(3);
  });

  it('contains all original players', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    const { players: shuffled } = shufflePlayers(players);
    const ids = shuffled.map((p) => p.id).sort();
    expect(ids).toEqual(['1', '2', '3']);
  });

  it('returns new array (immutability)', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    const { players: shuffled } = shufflePlayers(players);
    expect(shuffled).not.toBe(players);
  });

  it('returns dealerIndex within valid range', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
      makePlayer({ id: '3', name: 'C' }),
    ];
    for (let i = 0; i < 20; i++) {
      const { dealerIndex } = shufflePlayers(players);
      expect(dealerIndex).toBeGreaterThanOrEqual(0);
      expect(dealerIndex).toBeLessThan(players.length);
    }
  });

  it('handles single player', () => {
    const players = [makePlayer({ id: '1', name: 'A' })];
    const { players: shuffled, dealerIndex } = shufflePlayers(players);
    expect(shuffled).toHaveLength(1);
    expect(dealerIndex).toBe(0);
  });
});

// ─── computeAverageStackInBB ──────────────────────────────────────

describe('computeAverageStackInBB', () => {
  it('returns average stack divided by big blind, rounded to 1 decimal', () => {
    expect(computeAverageStackInBB(10000, 300)).toBe(33.3);
  });

  it('rounds to one decimal place', () => {
    // 10000 / 700 = 14.2857... → 14.3
    expect(computeAverageStackInBB(10000, 700)).toBe(14.3);
  });
});

// ─── isBubble ─────────────────────────────────────────────────────

describe('isBubble', () => {
  it('returns false when already in the money', () => {
    expect(isBubble(3, 3)).toBe(false);
  });

  it('returns false when paid places is 0', () => {
    expect(isBubble(4, 0)).toBe(false);
  });

  it('returns false when only 1 player', () => {
    expect(isBubble(1, 3)).toBe(false);
  });
});

// ─── isInTheMoney ─────────────────────────────────────────────────

describe('isInTheMoney', () => {
  it('returns false when only 1 player', () => {
    expect(isInTheMoney(1, 3)).toBe(false);
  });
});

describe('advanceDealer', () => {
  const makePlayers = (statuses: ('active' | 'eliminated')[]): Player[] =>
    statuses.map((status, i) => ({
      id: `p${i}`,
      name: `Player ${i + 1}`,
      rebuys: 0,
      addOn: false,
      status,
      placement: status === 'eliminated' ? i + 1 : null,
      eliminatedBy: null,
      knockouts: 0,
    }));

  it('advances to next active player', () => {
    const players = makePlayers(['active', 'active', 'active']);
    expect(advanceDealer(players, 0)).toBe(1);
    expect(advanceDealer(players, 1)).toBe(2);
    expect(advanceDealer(players, 2)).toBe(0);
  });

  it('skips eliminated players', () => {
    const players = makePlayers(['active', 'eliminated', 'active']);
    expect(advanceDealer(players, 0)).toBe(2);
    expect(advanceDealer(players, 2)).toBe(0);
  });

  it('wraps around correctly', () => {
    const players = makePlayers(['eliminated', 'eliminated', 'active', 'active']);
    expect(advanceDealer(players, 3)).toBe(2);
    expect(advanceDealer(players, 2)).toBe(3);
  });

  it('returns currentDealerIndex when all eliminated', () => {
    const players = makePlayers(['eliminated', 'eliminated']);
    expect(advanceDealer(players, 0)).toBe(0);
  });

  it('returns 0 for empty array', () => {
    expect(advanceDealer([], 0)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Per-player stack tracking
// ---------------------------------------------------------------------------

describe('initializePlayerStacks', () => {
  it('sets starting chips for active players', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    const result = initializePlayerStacks(players, 20000, 0, 0);
    expect(result[0].chips).toBe(20000);
    expect(result[1].chips).toBe(20000);
  });

  it('accounts for rebuys and add-ons', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', rebuys: 2, addOn: true }),
    ];
    const result = initializePlayerStacks(players, 20000, 20000, 15000);
    expect(result[0].chips).toBe(20000 + 2 * 20000 + 15000);
  });

  it('sets 0 for eliminated players', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', status: 'eliminated' }),
    ];
    const result = initializePlayerStacks(players, 20000, 0, 0);
    expect(result[0].chips).toBe(0);
  });
});

describe('findChipLeader', () => {
  it('returns player with most chips', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', chips: 30000 }),
      makePlayer({ id: '2', name: 'B', chips: 50000 }),
      makePlayer({ id: '3', name: 'C', chips: 20000 }),
    ];
    expect(findChipLeader(players)).toBe('2');
  });

  it('returns null when no stacks tracked', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
      makePlayer({ id: '2', name: 'B' }),
    ];
    expect(findChipLeader(players)).toBeNull();
  });

  it('ignores eliminated players', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', chips: 10000 }),
      makePlayer({ id: '2', name: 'B', chips: 50000, status: 'eliminated' }),
    ];
    expect(findChipLeader(players)).toBe('1');
  });
});

describe('computeAverageStackFromPlayers', () => {
  it('computes average from tracked stacks', () => {
    const players = [
      makePlayer({ id: '1', name: 'A', chips: 30000 }),
      makePlayer({ id: '2', name: 'B', chips: 50000 }),
      makePlayer({ id: '3', name: 'C', chips: 20000 }),
    ];
    expect(computeAverageStackFromPlayers(players)).toBe(Math.round(100000 / 3));
  });

  it('returns null when no stacks tracked', () => {
    const players = [
      makePlayer({ id: '1', name: 'A' }),
    ];
    expect(computeAverageStackFromPlayers(players)).toBeNull();
  });

  it('computes average only from players with tracked stacks (not all active)', () => {
    // 3 active players, but only 2 have stacks → divide by 2, not 3
    const players = [
      makePlayer({ id: '1', name: 'A', chips: 30000 }),
      makePlayer({ id: '2', name: 'B', chips: 50000 }),
      makePlayer({ id: '3', name: 'C' }), // no chips tracked
    ];
    expect(computeAverageStackFromPlayers(players)).toBe(Math.round(80000 / 2));
  });
});

describe('addRebuyToStack', () => {
  it('adds rebuy chips to existing stack', () => {
    const player = makePlayer({ id: '1', name: 'A', chips: 15000 });
    const result = addRebuyToStack(player, 20000);
    expect(result.chips).toBe(35000);
  });

  it('returns unchanged player when chips undefined', () => {
    const player = makePlayer({ id: '1', name: 'A' });
    const result = addRebuyToStack(player, 20000);
    expect(result.chips).toBeUndefined();
  });
});

describe('addAddOnToStack', () => {
  it('adds add-on chips to existing stack', () => {
    const player = makePlayer({ id: '1', name: 'A', chips: 25000 });
    const result = addAddOnToStack(player, 20000);
    expect(result.chips).toBe(45000);
  });
});

// ============================================================================
// Re-Entry
// ============================================================================

describe('canReEntry', () => {
  const baseRebuy = defaultRebuyConfig(10, 20000);

  it('returns false when re-entry is not enabled', () => {
    const player: Player = { id: '1', name: 'A', rebuys: 0, addOn: false, status: 'eliminated', placement: 5, eliminatedBy: null, knockouts: 0 };
    expect(canReEntry(player, { ...baseRebuy, reEntryEnabled: false })).toBe(false);
  });

  it('returns false for active players', () => {
    const player: Player = { id: '1', name: 'A', rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 };
    expect(canReEntry(player, { ...baseRebuy, reEntryEnabled: true })).toBe(false);
  });

  it('returns true for eliminated players when enabled', () => {
    const player: Player = { id: '1', name: 'A', rebuys: 0, addOn: false, status: 'eliminated', placement: 5, eliminatedBy: null, knockouts: 0 };
    expect(canReEntry(player, { ...baseRebuy, reEntryEnabled: true })).toBe(true);
  });

  it('respects maxReEntries limit', () => {
    const player: Player = { id: '1', name: 'A', rebuys: 0, addOn: false, status: 'eliminated', placement: 5, eliminatedBy: null, knockouts: 0, reEntryCount: 2 };
    expect(canReEntry(player, { ...baseRebuy, reEntryEnabled: true, maxReEntries: 2 })).toBe(false);
    expect(canReEntry(player, { ...baseRebuy, reEntryEnabled: true, maxReEntries: 3 })).toBe(true);
  });
});

describe('reEnterPlayer', () => {
  it('creates a new active player and updates original', () => {
    const players: Player[] = [
      { id: '1', name: 'Alice', rebuys: 0, addOn: false, status: 'eliminated', placement: 3, eliminatedBy: null, knockouts: 0 },
      { id: '2', name: 'Bob', rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 },
    ];
    const result = reEnterPlayer(players, '1');
    expect(result).toHaveLength(3);

    // Original player updated with reEntryCount
    const original = result.find(p => p.id === '1');
    expect(original?.reEntryCount).toBe(1);
    expect(original?.status).toBe('eliminated');

    // New player is active with correct metadata
    const newPlayer = result[2];
    expect(newPlayer.name).toBe('Alice');
    expect(newPlayer.status).toBe('active');
    expect(newPlayer.reEntryCount).toBe(1);
    expect(newPlayer.originalPlayerId).toBe('1');
    expect(newPlayer.rebuys).toBe(0);
    expect(newPlayer.id).not.toBe('1');
  });

  it('returns same array if player not found or not eliminated', () => {
    const players: Player[] = [
      { id: '1', name: 'Alice', rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 },
    ];
    expect(reEnterPlayer(players, '1')).toBe(players);
    expect(reEnterPlayer(players, 'nonexistent')).toBe(players);
  });
});
