import { describe, it, expect } from 'vitest';
import {
  roundToChipMultiple,
  generateBlindStructure,
  checkBlindChipCompatibility,
  computeColorUps,
} from '../src/domain/logic';
import {
  applyChipPreset,
  chipPresets,
  getRemovedDenomIds,
  getNextColorUpLevel,
  generateColorUpSuggestion,
  scheduleToColorUpMap,
  CHIP_COLORS,
} from '../src/domain/chips';
import type { Level, ChipDenomination } from '../src/domain/types';

// ---------------------------------------------------------------------------
// roundToChipMultiple
// ---------------------------------------------------------------------------
describe('roundToChipMultiple', () => {
  it('returns 0 for zero or negative value', () => {
    expect(roundToChipMultiple(0, 25)).toBe(0);
    expect(roundToChipMultiple(-10, 25)).toBe(0);
  });

  it('rounds to nearest multiple of chip denomination', () => {
    expect(roundToChipMultiple(30, 25)).toBe(25);
    expect(roundToChipMultiple(40, 25)).toBe(50);
    expect(roundToChipMultiple(75, 50)).toBe(100);
    expect(roundToChipMultiple(60, 50)).toBe(50);
    expect(roundToChipMultiple(100, 100)).toBe(100);
  });

  it('never returns less than the smallest chip', () => {
    expect(roundToChipMultiple(1, 25)).toBe(25);
    expect(roundToChipMultiple(10, 50)).toBe(50);
  });
});

// ---------------------------------------------------------------------------
// checkBlindChipCompatibility
// ---------------------------------------------------------------------------
describe('checkBlindChipCompatibility', () => {
  const denoms25 = [
    { id: '1', value: 25, color: '#fff', label: 'White' },
    { id: '2', value: 100, color: '#f00', label: 'Red' },
  ];
  const denoms50 = [
    { id: '1', value: 50, color: '#fff', label: 'White' },
    { id: '2', value: 100, color: '#f00', label: 'Red' },
  ];

  it('returns empty when all blinds are multiples of smallest chip', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100, ante: 0 },
    ];
    expect(checkBlindChipCompatibility(levels, denoms25)).toEqual([]);
  });

  it('detects incompatible blind values', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: '2', type: 'level', durationSeconds: 600, smallBlind: 75, bigBlind: 150, ante: 0 },
    ];
    // With 50 as smallest chip, 25, 75, 150 are not multiples of 50
    const conflicts = checkBlindChipCompatibility(levels, denoms50);
    expect(conflicts).toContain(25);
    expect(conflicts).toContain(75);
  });

  it('returns empty for empty denominations', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 33, bigBlind: 77, ante: 0 },
    ];
    expect(checkBlindChipCompatibility(levels, [])).toEqual([]);
  });

  it('ignores breaks', () => {
    const levels: Level[] = [
      { id: '1', type: 'break', durationSeconds: 300, label: 'Pause' },
    ];
    expect(checkBlindChipCompatibility(levels, denoms25)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// generateBlindStructure with smallestChip
// ---------------------------------------------------------------------------
describe('generateBlindStructure with chip constraint', () => {
  it('all blind values are multiples of smallestChip when provided', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false, smallestChip: 25 });
    const playLevels = levels.filter((l) => l.type === 'level');
    for (const level of playLevels) {
      expect(level.smallBlind! % 25).toBe(0);
      expect(level.bigBlind! % 25).toBe(0);
    }
  });

  it('all blind values are multiples of 50 when smallestChip=50', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false, smallestChip: 50 });
    const playLevels = levels.filter((l) => l.type === 'level');
    for (const level of playLevels) {
      expect(level.smallBlind! % 50).toBe(0);
      expect(level.bigBlind! % 50).toBe(0);
    }
  });

  it('ante values are multiples of smallestChip when enabled', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: true, smallestChip: 25 });
    const playLevels = levels.filter((l) => l.type === 'level');
    const withAnte = playLevels.filter((l) => (l.ante ?? 0) > 0);
    for (const level of withAnte) {
      expect(level.ante! % 25).toBe(0);
    }
  });

  it('first level starts at 25/50 for 20k with smallestChip=25', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false, smallestChip: 25 });
    const first = levels.filter((l) => l.type === 'level')[0];
    expect(first.smallBlind).toBe(25);
    expect(first.bigBlind).toBe(50);
  });

  it('first level starts at 50/100 for 20k with smallestChip=50', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false, smallestChip: 50 });
    const first = levels.filter((l) => l.type === 'level')[0];
    expect(first.smallBlind).toBe(50);
    expect(first.bigBlind).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// computeColorUps
// ---------------------------------------------------------------------------
describe('computeColorUps', () => {
  // 5-color default: 25, 50, 100, 500, 1000
  const chips5 = [
    { id: '1', value: 25, color: '#fff', label: 'White' },
    { id: '2', value: 50, color: '#f00', label: 'Red' },
    { id: '3', value: 100, color: '#00f', label: 'Blue' },
    { id: '4', value: 500, color: '#0f0', label: 'Green' },
    { id: '5', value: 1000, color: '#000', label: 'Black' },
  ];

  // 6-color: adds 5000
  const chips6 = [
    ...chips5,
    { id: '6', value: 5000, color: '#a0f', label: 'Purple' },
  ];

  it('1000 chip must NOT be removed when blinds include 3000/6000', () => {
    // Structure that includes 3000/6000 blinds
    const levels: Level[] = [
      { id: 'l1', type: 'level', durationSeconds: 720, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: 'l2', type: 'level', durationSeconds: 720, smallBlind: 50, bigBlind: 100, ante: 0 },
      { id: 'l3', type: 'level', durationSeconds: 720, smallBlind: 100, bigBlind: 200, ante: 0 },
      { id: 'l4', type: 'level', durationSeconds: 720, smallBlind: 200, bigBlind: 400, ante: 0 },
      { id: 'b1', type: 'break', durationSeconds: 600, label: 'Pause' },
      { id: 'l5', type: 'level', durationSeconds: 720, smallBlind: 300, bigBlind: 600, ante: 0 },
      { id: 'l6', type: 'level', durationSeconds: 720, smallBlind: 500, bigBlind: 1000, ante: 0 },
      { id: 'l7', type: 'level', durationSeconds: 720, smallBlind: 1000, bigBlind: 2000, ante: 0 },
      { id: 'l8', type: 'level', durationSeconds: 720, smallBlind: 1500, bigBlind: 3000, ante: 0 },
      { id: 'b2', type: 'break', durationSeconds: 600, label: 'Pause' },
      { id: 'l9', type: 'level', durationSeconds: 720, smallBlind: 3000, bigBlind: 6000, ante: 0 },
    ];
    const colorUps = computeColorUps(levels, chips5);

    // Collect all removed chip IDs across all events
    const removedIds = new Set<string>();
    for (const denoms of colorUps.values()) {
      for (const d of denoms) removedIds.add(d.id);
    }

    // 1000 chip (id '5') must NOT be removed — it's the highest denomination
    expect(removedIds.has('5')).toBe(false);
  });

  it('1000 chip is NOT removed at 3000/6000 with 6-color set', () => {
    const levels: Level[] = [
      { id: 'l1', type: 'level', durationSeconds: 720, smallBlind: 500, bigBlind: 1000, ante: 0 },
      { id: 'l2', type: 'level', durationSeconds: 720, smallBlind: 1000, bigBlind: 2000, ante: 0 },
      { id: 'l3', type: 'level', durationSeconds: 720, smallBlind: 1500, bigBlind: 3000, ante: 0 },
      { id: 'b1', type: 'break', durationSeconds: 600, label: 'Pause' },
      { id: 'l4', type: 'level', durationSeconds: 720, smallBlind: 3000, bigBlind: 6000, ante: 0 },
    ];
    const colorUps = computeColorUps(levels, chips6);

    const removedIds = new Set<string>();
    for (const denoms of colorUps.values()) {
      for (const d of denoms) removedIds.add(d.id);
    }

    // 1000 chip NOT removed: 3000 and 6000 are not multiples of 5000
    expect(removedIds.has('5')).toBe(false);
  });

  it('1000 chip IS removed when only 5000/10000 blinds remain (6-color)', () => {
    const levels: Level[] = [
      { id: 'l1', type: 'level', durationSeconds: 720, smallBlind: 500, bigBlind: 1000, ante: 0 },
      { id: 'l2', type: 'level', durationSeconds: 720, smallBlind: 1000, bigBlind: 2000, ante: 0 },
      { id: 'b1', type: 'break', durationSeconds: 600, label: 'Pause' },
      { id: 'l3', type: 'level', durationSeconds: 720, smallBlind: 5000, bigBlind: 10000, ante: 0 },
      { id: 'l4', type: 'level', durationSeconds: 720, smallBlind: 10000, bigBlind: 20000, ante: 0 },
    ];
    const colorUps = computeColorUps(levels, chips6);

    const removedIds = new Set<string>();
    for (const denoms of colorUps.values()) {
      for (const d of denoms) removedIds.add(d.id);
    }

    // 1000 IS removed once all future values are multiples of 5000
    expect(removedIds.has('5')).toBe(true);
  });

  it('25 chip is removed when all future blinds are multiples of 50', () => {
    const levels: Level[] = [
      { id: 'l1', type: 'level', durationSeconds: 720, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: 'l2', type: 'level', durationSeconds: 720, smallBlind: 50, bigBlind: 100, ante: 0 },
      { id: 'b1', type: 'break', durationSeconds: 600, label: 'Pause' },
      { id: 'l3', type: 'level', durationSeconds: 720, smallBlind: 100, bigBlind: 200, ante: 0 },
      { id: 'l4', type: 'level', durationSeconds: 720, smallBlind: 200, bigBlind: 400, ante: 0 },
    ];
    const colorUps = computeColorUps(levels, chips5);

    const removedIds = new Set<string>();
    for (const denoms of colorUps.values()) {
      for (const d of denoms) removedIds.add(d.id);
    }

    // 25 chip (id '1') should be removed
    expect(removedIds.has('1')).toBe(true);
  });

  it('highest denomination is never removed', () => {
    const levels: Level[] = [
      { id: 'l1', type: 'level', durationSeconds: 720, smallBlind: 500, bigBlind: 1000, ante: 0 },
      { id: 'l2', type: 'level', durationSeconds: 720, smallBlind: 1000, bigBlind: 2000, ante: 0 },
    ];
    const colorUps = computeColorUps(levels, chips5);

    const removedIds = new Set<string>();
    for (const denoms of colorUps.values()) {
      for (const d of denoms) removedIds.add(d.id);
    }

    // 1000 (highest) must never be removed
    expect(removedIds.has('5')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Chip Functions — previously untested exports
// ---------------------------------------------------------------------------

describe('applyChipPreset', () => {
  it('creates a ChipConfig from a 4-color preset', () => {
    const config = applyChipPreset(chipPresets[0]);
    expect(config.enabled).toBe(true);
    expect(config.colorUpEnabled).toBe(true);
    expect(config.denominations).toHaveLength(4);
    expect(config.colorUpSchedule).toEqual([]);
    // Each denomination should have a unique generated ID
    const ids = new Set(config.denominations.map((d) => d.id));
    expect(ids.size).toBe(4);
  });

  it('creates a ChipConfig from a 5-color preset', () => {
    const config = applyChipPreset(chipPresets[1]);
    expect(config.denominations).toHaveLength(5);
    expect(config.denominations[0].value).toBe(25);
    expect(config.denominations[4].value).toBe(1000);
  });

  it('creates a ChipConfig from a 6-color preset', () => {
    const config = applyChipPreset(chipPresets[2]);
    expect(config.denominations).toHaveLength(6);
    expect(config.denominations[5].value).toBe(5000);
  });
});

describe('CHIP_COLORS constant', () => {
  it('has 20 color entries', () => {
    expect(CHIP_COLORS).toHaveLength(20);
  });

  it('every entry has hex, de, en fields', () => {
    for (const color of CHIP_COLORS) {
      expect(color.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(color.de.length).toBeGreaterThan(0);
      expect(color.en.length).toBeGreaterThan(0);
    }
  });

  it('has no duplicate hex values', () => {
    const hexSet = new Set(CHIP_COLORS.map((c) => c.hex));
    expect(hexSet.size).toBe(CHIP_COLORS.length);
  });
});

describe('getRemovedDenomIds', () => {
  const makeDenom = (id: string, value: number): ChipDenomination => ({
    id, value, color: '#fff', label: 'Test',
  });

  it('returns empty set when no color-ups before current level', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(10, [makeDenom('a', 25)]);
    const removed = getRemovedDenomIds(map, 5);
    expect(removed.size).toBe(0);
  });

  it('returns denoms removed at or before current level', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(3, [makeDenom('a', 25)]);
    map.set(7, [makeDenom('b', 50)]);
    const removed = getRemovedDenomIds(map, 5);
    expect(removed.has('a')).toBe(true);
    expect(removed.has('b')).toBe(false);
  });

  it('includes denoms removed exactly at current level', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(5, [makeDenom('x', 100)]);
    const removed = getRemovedDenomIds(map, 5);
    expect(removed.has('x')).toBe(true);
  });

  it('accumulates denoms from multiple earlier levels', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(1, [makeDenom('a', 25)]);
    map.set(3, [makeDenom('b', 50)]);
    map.set(5, [makeDenom('c', 100)]);
    const removed = getRemovedDenomIds(map, 10);
    expect(removed.size).toBe(3);
  });
});

describe('getNextColorUpLevel', () => {
  const makeDenom = (id: string, value: number): ChipDenomination => ({
    id, value, color: '#fff', label: 'Test',
  });

  it('returns null when map is empty', () => {
    const map = new Map<number, ChipDenomination[]>();
    expect(getNextColorUpLevel(map, 0)).toBeNull();
  });

  it('returns the next color-up level after current', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(3, [makeDenom('a', 25)]);
    map.set(7, [makeDenom('b', 50)]);
    expect(getNextColorUpLevel(map, 0)).toBe(3);
    expect(getNextColorUpLevel(map, 3)).toBe(7);
    expect(getNextColorUpLevel(map, 7)).toBeNull();
  });

  it('returns null when all color-ups are in the past', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(2, [makeDenom('a', 25)]);
    expect(getNextColorUpLevel(map, 5)).toBeNull();
  });
});

describe('generateColorUpSuggestion', () => {
  it('returns empty array for single denomination', () => {
    const denoms: ChipDenomination[] = [{ id: 'a', value: 100, color: '#fff', label: 'W' }];
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
    ];
    expect(generateColorUpSuggestion(levels, denoms)).toEqual([]);
  });

  it('returns color-up entries sorted by levelIndex', () => {
    const denoms: ChipDenomination[] = [
      { id: 'w', value: 25, color: '#fff', label: 'White' },
      { id: 'r', value: 100, color: '#f00', label: 'Red' },
      { id: 'b', value: 500, color: '#000', label: 'Black' },
    ];
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
      { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
      { id: 'br', type: 'break', durationSeconds: 300 },
      { id: '3', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
      { id: 'br2', type: 'break', durationSeconds: 300 },
      { id: '4', type: 'level', durationSeconds: 600, smallBlind: 500, bigBlind: 1000 },
    ];
    const suggestions = generateColorUpSuggestion(levels, denoms);
    // Should suggest removing white chips at some point
    expect(suggestions.length).toBeGreaterThanOrEqual(1);
    // Should be sorted by levelIndex
    for (let i = 1; i < suggestions.length; i++) {
      expect(suggestions[i].levelIndex).toBeGreaterThanOrEqual(suggestions[i - 1].levelIndex);
    }
  });
});

describe('scheduleToColorUpMap', () => {
  it('converts a schedule array to a Map', () => {
    const denoms: ChipDenomination[] = [
      { id: 'w', value: 25, color: '#fff', label: 'White' },
      { id: 'r', value: 100, color: '#f00', label: 'Red' },
    ];
    const schedule = [
      { levelIndex: 3, denomId: 'w' },
      { levelIndex: 7, denomId: 'r' },
    ];
    const map = scheduleToColorUpMap(schedule, denoms);
    expect(map.size).toBe(2);
    expect(map.get(3)![0].value).toBe(25);
    expect(map.get(7)![0].value).toBe(100);
  });

  it('filters out entries with non-existent denomination IDs', () => {
    const denoms: ChipDenomination[] = [
      { id: 'w', value: 25, color: '#fff', label: 'White' },
    ];
    const schedule = [
      { levelIndex: 3, denomId: 'w' },
      { levelIndex: 5, denomId: 'nonexistent' },
    ];
    const map = scheduleToColorUpMap(schedule, denoms);
    expect(map.size).toBe(1);
    expect(map.has(5)).toBe(false);
  });

  it('groups multiple denoms at the same level', () => {
    const denoms: ChipDenomination[] = [
      { id: 'w', value: 25, color: '#fff', label: 'White' },
      { id: 'r', value: 50, color: '#f00', label: 'Red' },
    ];
    const schedule = [
      { levelIndex: 5, denomId: 'w' },
      { levelIndex: 5, denomId: 'r' },
    ];
    const map = scheduleToColorUpMap(schedule, denoms);
    expect(map.size).toBe(1);
    expect(map.get(5)!).toHaveLength(2);
  });
});
