import { describe, it, expect } from 'vitest';
import {
  importConfigJSON,
  getLevelLabel,
  getBlindsText,
  stripAnteFromLevels,
  computeDefaultAnte,
  applyDefaultAntes,
  roundToNice,
  generateBlindStructure,
  estimateDuration,
  estimatePlayedLevels,
  estimateAllDurations,
  computeBlindStructureSummary,
  generateBlindsByEndTime,
  formatBlindStructureAsCSV,
} from '../src/domain/logic';
import type { Level } from '../src/domain/types';

// ---------------------------------------------------------------------------
// Label helpers
// ---------------------------------------------------------------------------
describe('getLevelLabel', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'break', durationSeconds: 300, label: 'Break' },
    { id: '3', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
  ];

  it('labels play levels correctly', () => {
    expect(getLevelLabel(levels[0], 0, levels)).toBe('Level 1');
    expect(getLevelLabel(levels[2], 2, levels)).toBe('Level 2');
  });

  it('labels breaks', () => {
    expect(getLevelLabel(levels[1], 1, levels)).toBe('Pause');
  });
});

describe('getBlindsText', () => {
  it('formats blinds without ante', () => {
    const level: Level = { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 };
    expect(getBlindsText(level)).toBe('25 / 50');
  });

  it('formats blinds with ante', () => {
    const level: Level = { id: '1', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200, ante: 25 };
    expect(getBlindsText(level)).toBe('100 / 200 - Ante 25');
  });

  it('returns empty for break', () => {
    const level: Level = { id: '1', type: 'break', durationSeconds: 300 };
    expect(getBlindsText(level)).toBe('');
  });
});

// ---------------------------------------------------------------------------
// stripAnteFromLevels
// ---------------------------------------------------------------------------
describe('stripAnteFromLevels', () => {
  it('strips ante from all levels, sets to 0', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 10 },
      { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100, ante: 25 },
    ];
    const stripped = stripAnteFromLevels(levels);
    expect(stripped[0].ante).toBe(0);
    expect(stripped[1].ante).toBe(0);
  });

  it('does not modify break levels', () => {
    const levels: Level[] = [
      { id: '1', type: 'break', durationSeconds: 300, label: 'Break' },
    ];
    const stripped = stripAnteFromLevels(levels);
    expect(stripped[0]).toEqual(levels[0]);
  });

  it('returns new array (immutability)', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 10 },
    ];
    const stripped = stripAnteFromLevels(levels);
    expect(stripped).not.toBe(levels);
    expect(stripped[0]).not.toBe(levels[0]);
    expect(levels[0].ante).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// computeDefaultAnte
// ---------------------------------------------------------------------------
describe('computeDefaultAnte', () => {
  it('returns 0 for zero or negative big blind', () => {
    expect(computeDefaultAnte(0)).toBe(0);
    expect(computeDefaultAnte(-100)).toBe(0);
  });

  it('computes ~12.5% of big blind, rounded to nice values', () => {
    // 50 * 0.125 = 6.25 → round=6, ≤10 → round(6/5)*5 = 5
    expect(computeDefaultAnte(50)).toBe(5);
    // 100 * 0.125 = 12.5 → round=13, ≤50 → round(13/5)*5 = 15
    expect(computeDefaultAnte(100)).toBe(15);
    // 150 * 0.125 = 18.75 → round=19, ≤50 → round(19/5)*5 = 20
    expect(computeDefaultAnte(150)).toBe(20);
  });

  it('rounds to nice values for medium blinds', () => {
    expect(computeDefaultAnte(200)).toBe(25);   // 200 * 0.125 = 25
    expect(computeDefaultAnte(400)).toBe(50);   // 400 * 0.125 = 50
    expect(computeDefaultAnte(600)).toBe(75);   // 600 * 0.125 = 75
    expect(computeDefaultAnte(800)).toBe(100);  // 800 * 0.125 = 100
  });

  it('rounds to nice values for large blinds', () => {
    // 1000 * 0.125 = 125 → round=125, ≤500 → round(125/50)*50 = 150
    expect(computeDefaultAnte(1000)).toBe(150);
    expect(computeDefaultAnte(2000)).toBe(250);  // 2000 * 0.125 = 250
    expect(computeDefaultAnte(4000)).toBe(500);  // 4000 * 0.125 = 500
  });
});

// ---------------------------------------------------------------------------
// applyDefaultAntes
// ---------------------------------------------------------------------------
describe('applyDefaultAntes', () => {
  it('applies ante values to all play levels', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: '2', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200, ante: 0 },
    ];
    const result = applyDefaultAntes(levels);
    expect(result[0].ante).toBe(5);   // 50 * 0.125 = 6.25 → rounded to 5
    expect(result[1].ante).toBe(25);  // 200 * 0.125 = 25
  });

  it('does not modify break levels', () => {
    const levels: Level[] = [
      { id: '1', type: 'break', durationSeconds: 300, label: 'Pause' },
    ];
    const result = applyDefaultAntes(levels);
    expect(result[0]).toEqual(levels[0]);
  });

  it('returns new array (immutability)', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 },
    ];
    const result = applyDefaultAntes(levels);
    expect(result).not.toBe(levels);
    expect(result[0]).not.toBe(levels[0]);
    expect(levels[0].ante).toBe(0);
  });

  it('handles mixed levels and breaks', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: '2', type: 'break', durationSeconds: 300, label: 'Pause' },
      { id: '3', type: 'level', durationSeconds: 600, smallBlind: 200, bigBlind: 400, ante: 0 },
    ];
    const result = applyDefaultAntes(levels);
    expect(result[0].ante).toBe(5);   // 50 * 0.125 → rounded to 5
    expect(result[1].type).toBe('break');
    expect(result[1].ante).toBeUndefined();
    expect(result[2].ante).toBe(50);  // 400 * 0.125 = 50
  });
});

// ---------------------------------------------------------------------------
// Big Blind Ante
// ---------------------------------------------------------------------------
describe('Big Blind Ante', () => {
  it('computeDefaultAnte returns bigBlind in BBA mode', () => {
    expect(computeDefaultAnte(200, 'bigBlindAnte')).toBe(200);
    expect(computeDefaultAnte(1000, 'bigBlindAnte')).toBe(1000);
    expect(computeDefaultAnte(0, 'bigBlindAnte')).toBe(0);
  });

  it('computeDefaultAnte returns ~12.5% in standard mode', () => {
    expect(computeDefaultAnte(200, 'standard')).toBe(25);
    expect(computeDefaultAnte(200)).toBe(25); // default is standard
  });

  it('applyDefaultAntes uses BBA mode', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200, ante: 0 },
      { id: '2', type: 'break', durationSeconds: 300, label: 'Pause' },
      { id: '3', type: 'level', durationSeconds: 600, smallBlind: 200, bigBlind: 400, ante: 0 },
    ];
    const result = applyDefaultAntes(levels, 'bigBlindAnte');
    expect(result[0].ante).toBe(200);  // equals bigBlind
    expect(result[1].ante).toBeUndefined(); // break unchanged
    expect(result[2].ante).toBe(400);  // equals bigBlind
  });

  it('importConfigJSON defaults anteMode to standard for old configs', () => {
    const oldConfig = { name: 'Old', levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 }], players: [] };
    const json = JSON.stringify(oldConfig);
    const result = importConfigJSON(json);
    expect(result).not.toBeNull();
    expect(result!.anteMode).toBe('standard');
  });
});

// ---------------------------------------------------------------------------
// roundToNice
// ---------------------------------------------------------------------------
describe('roundToNice', () => {
  it('returns 0 for zero or negative values', () => {
    expect(roundToNice(0)).toBe(0);
    expect(roundToNice(-5)).toBe(0);
  });

  it('rounds small values (1–10) to nearest integer, min 1', () => {
    expect(roundToNice(1)).toBe(1);
    expect(roundToNice(3)).toBe(3);
    expect(roundToNice(7.4)).toBe(7);
    expect(roundToNice(10)).toBe(10);
    expect(roundToNice(0.3)).toBe(1);
  });

  it('rounds to 5s for values 11–50', () => {
    expect(roundToNice(12)).toBe(10);
    expect(roundToNice(13)).toBe(15);
    expect(roundToNice(27)).toBe(25);
    expect(roundToNice(48)).toBe(50);
  });

  it('rounds to 25s for values 51–200', () => {
    expect(roundToNice(60)).toBe(50);
    expect(roundToNice(75)).toBe(75);
    expect(roundToNice(110)).toBe(100);
    expect(roundToNice(190)).toBe(200);
  });

  it('rounds to 50s for values 201–1000', () => {
    expect(roundToNice(225)).toBe(250);
    expect(roundToNice(500)).toBe(500);
    expect(roundToNice(975)).toBe(1000);
  });

  it('rounds to 100s for values 1001–5000', () => {
    expect(roundToNice(1050)).toBe(1100);
    expect(roundToNice(2500)).toBe(2500);
    expect(roundToNice(4999)).toBe(5000);
  });

  it('rounds to 500s for values above 5000', () => {
    expect(roundToNice(5100)).toBe(5000);
    expect(roundToNice(7500)).toBe(7500);
    expect(roundToNice(12300)).toBe(12500);
  });
});

// ---------------------------------------------------------------------------
// generateBlindStructure
// ---------------------------------------------------------------------------
describe('generateBlindStructure', () => {
  it('generates levels with ascending blinds', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    for (let i = 1; i < playLevels.length; i++) {
      expect(playLevels[i].bigBlind!).toBeGreaterThan(playLevels[i - 1].bigBlind!);
    }
  });

  it('SB < BB in every play level', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'fast', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    for (const level of playLevels) {
      expect(level.smallBlind!).toBeLessThan(level.bigBlind!);
    }
  });

  it('inserts breaks every 4 play levels', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    let playCount = 0;
    for (const level of levels) {
      if (level.type === 'level') playCount++;
      if (level.type === 'break') {
        // Break should appear after every 4th play level
        expect(playCount % 4).toBe(0);
      }
    }
  });

  it('includes ante when enabled', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: true });
    const playLevels = levels.filter((l) => l.type === 'level');
    // At least some levels should have ante > 0
    const withAnte = playLevels.filter((l) => (l.ante ?? 0) > 0);
    expect(withAnte.length).toBeGreaterThan(0);
  });

  it('no ante when disabled', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    playLevels.forEach((l) => {
      expect(l.ante).toBe(0);
    });
  });

  it('has no duplicate BB values', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const bbs = levels.filter((l) => l.type === 'level').map((l) => l.bigBlind!);
    const unique = [...new Set(bbs)];
    expect(bbs).toEqual(unique);
  });

  it('works with different starting chips (5000)', () => {
    const levels = generateBlindStructure({ startingChips: 5000, speed: 'normal', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    expect(playLevels.length).toBeGreaterThanOrEqual(5);
    expect(playLevels[0].bigBlind!).toBeGreaterThan(0);
  });

  it('works with large starting chips (50000)', () => {
    const levels = generateBlindStructure({ startingChips: 50000, speed: 'normal', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    expect(playLevels.length).toBeGreaterThanOrEqual(5);
    expect(playLevels[0].bigBlind!).toBeGreaterThan(0);
  });

  it('uses correct level duration per speed', () => {
    const fast = generateBlindStructure({ startingChips: 20000, speed: 'fast', anteEnabled: false });
    const normal = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const slow = generateBlindStructure({ startingChips: 20000, speed: 'slow', anteEnabled: false });

    expect(fast.filter((l) => l.type === 'level')[0].durationSeconds).toBe(360);
    expect(normal.filter((l) => l.type === 'level')[0].durationSeconds).toBe(720);
    expect(slow.filter((l) => l.type === 'level')[0].durationSeconds).toBe(1200);
  });

  it('starts at 25/50 for 20k starting chips', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const first = levels.filter((l) => l.type === 'level')[0];
    expect(first.smallBlind).toBe(25);
    expect(first.bigBlind).toBe(50);
  });

  it('different speeds produce different blind progressions (not just duration)', () => {
    const fast = generateBlindStructure({ startingChips: 20000, speed: 'fast', anteEnabled: false });
    const slow = generateBlindStructure({ startingChips: 20000, speed: 'slow', anteEnabled: false });
    const fastBBs = fast.filter((l) => l.type === 'level').map((l) => l.bigBlind!);
    const slowBBs = slow.filter((l) => l.type === 'level').map((l) => l.bigBlind!);
    // Slow should have more play levels than fast (more intermediate steps)
    expect(slowBBs.length).toBeGreaterThan(fastBBs.length);
    // Both start at 50
    expect(fastBBs[0]).toBe(50);
    expect(slowBBs[0]).toBe(50);
  });

  it('normal speed: level 5 is 200/400 for 20k chips', () => {
    const levels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    expect(playLevels[4].smallBlind).toBe(200);
    expect(playLevels[4].bigBlind).toBe(400);
  });

  it('always generates at least 1 play level even with extreme rounding (M12)', () => {
    // Very small starting chips where rounding could collapse all BBs
    const levels = generateBlindStructure({ startingChips: 1, speed: 'fast', anteEnabled: false });
    const playLevels = levels.filter((l) => l.type === 'level');
    expect(playLevels.length).toBeGreaterThanOrEqual(1);
    expect(playLevels[0].smallBlind).toBeDefined();
    expect(playLevels[0].bigBlind).toBeDefined();
    expect(playLevels[0].bigBlind!).toBeGreaterThan(playLevels[0].smallBlind!);
  });
});

// ---------------------------------------------------------------------------
// estimateDuration
// ---------------------------------------------------------------------------
describe('estimateDuration', () => {
  it('sums all level durations', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 },
      { id: '2', type: 'break', durationSeconds: 300, label: 'Pause' },
      { id: '3', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100, ante: 0 },
    ];
    expect(estimateDuration(levels)).toBe(1500);
  });

  it('returns 0 for empty levels', () => {
    expect(estimateDuration([])).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// estimatePlayedLevels
// ---------------------------------------------------------------------------
describe('estimatePlayedLevels', () => {
  it('returns fewer levels with fewer players', () => {
    const allLevels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const for4 = estimatePlayedLevels(allLevels, 4, 20000);
    const for8 = estimatePlayedLevels(allLevels, 8, 20000);
    expect(for4.length).toBeLessThanOrEqual(for8.length);
  });

  it('returns all levels when player count < 2', () => {
    const allLevels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const result = estimatePlayedLevels(allLevels, 1, 20000);
    expect(result.length).toBe(allLevels.length);
  });

  it('cuts off at appropriate blind level for given player count', () => {
    const allLevels = generateBlindStructure({ startingChips: 20000, speed: 'normal', anteEnabled: false });
    const played = estimatePlayedLevels(allLevels, 6, 20000);
    // Total chips = 120k, endBB ≈ 4800 → should stop around BB 5000-6000
    const lastPlay = [...played].reverse().find((l) => l.type === 'level');
    expect(lastPlay).toBeDefined();
    expect(lastPlay!.bigBlind!).toBeLessThanOrEqual(20000);
  });
});

// ---------------------------------------------------------------------------
// estimateAllDurations
// ---------------------------------------------------------------------------
describe('estimateAllDurations', () => {
  it('returns 3 estimates', () => {
    const estimates = estimateAllDurations(20000, false, 6);
    expect(estimates).toHaveLength(3);
  });

  it('returns estimates in order: fast < normal < slow', () => {
    const estimates = estimateAllDurations(20000, false, 6);
    expect(estimates[0].speed).toBe('fast');
    expect(estimates[1].speed).toBe('normal');
    expect(estimates[2].speed).toBe('slow');
    expect(estimates[0].totalSeconds).toBeLessThan(estimates[1].totalSeconds);
    expect(estimates[1].totalSeconds).toBeLessThan(estimates[2].totalSeconds);
  });

  it('each estimate has non-empty levels', () => {
    const estimates = estimateAllDurations(20000, false, 6);
    estimates.forEach((e) => {
      expect(e.levels.length).toBeGreaterThan(0);
      expect(e.totalSeconds).toBeGreaterThan(0);
    });
  });

  it('more players produce longer estimates', () => {
    const est4 = estimateAllDurations(20000, false, 4);
    const est8 = estimateAllDurations(20000, false, 8);
    // Normal speed: 8 players should take longer than 4
    const normal4 = est4.find((e) => e.speed === 'normal')!;
    const normal8 = est8.find((e) => e.speed === 'normal')!;
    expect(normal8.totalSeconds).toBeGreaterThanOrEqual(normal4.totalSeconds);
  });
});

describe('computeBlindStructureSummary', () => {
  it('counts levels, breaks, and average minutes', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20 },
      { id: '2', type: 'level', durationSeconds: 900, smallBlind: 20, bigBlind: 40 },
      { id: '3', type: 'break', durationSeconds: 300, label: 'Pause' },
      { id: '4', type: 'level', durationSeconds: 600, smallBlind: 30, bigBlind: 60 },
    ];
    const result = computeBlindStructureSummary(levels);
    expect(result.levelCount).toBe(3);
    expect(result.breakCount).toBe(1);
    expect(result.avgMinutes).toBe(12); // (600+900+600)/3/60 = 11.67 → 12
  });

  it('handles no breaks', () => {
    const levels: Level[] = [
      { id: '1', type: 'level', durationSeconds: 900, smallBlind: 10, bigBlind: 20 },
      { id: '2', type: 'level', durationSeconds: 900, smallBlind: 20, bigBlind: 40 },
    ];
    const result = computeBlindStructureSummary(levels);
    expect(result.levelCount).toBe(2);
    expect(result.breakCount).toBe(0);
    expect(result.avgMinutes).toBe(15);
  });

});

// ============================================================================
// Blind Structure by End Time
// ============================================================================

describe('generateBlindsByEndTime', () => {
  it('generates a structure for a 2-hour tournament', () => {
    const levels = generateBlindsByEndTime({
      startingChips: 20000,
      targetMinutes: 120,
      playerCount: 8,
      anteEnabled: false,
    });
    expect(levels.length).toBeGreaterThan(0);
    const playLevels = levels.filter(l => l.type === 'level');
    expect(playLevels.length).toBeGreaterThan(3);
    // All play levels should have consistent duration
    const durations = new Set(playLevels.map(l => l.durationSeconds));
    expect(durations.size).toBe(1);
  });

  it('generates a structure for a 4-hour tournament with longer levels', () => {
    const short = generateBlindsByEndTime({
      startingChips: 20000,
      targetMinutes: 120,
      playerCount: 8,
      anteEnabled: false,
    });
    const long = generateBlindsByEndTime({
      startingChips: 20000,
      targetMinutes: 240,
      playerCount: 8,
      anteEnabled: false,
    });
    const shortDuration = short.filter(l => l.type === 'level')[0]?.durationSeconds ?? 0;
    const longDuration = long.filter(l => l.type === 'level')[0]?.durationSeconds ?? 0;
    // Longer tournament should have longer levels
    expect(longDuration).toBeGreaterThan(shortDuration);
  });

  it('falls back to normal structure for invalid inputs', () => {
    const levels = generateBlindsByEndTime({
      startingChips: 20000,
      targetMinutes: -1,
      playerCount: 1,
      anteEnabled: false,
    });
    expect(levels.length).toBeGreaterThan(0);
  });
});

// ===========================================================================
// generateBlindStructure edge case
// ===========================================================================

describe('generateBlindStructure edge cases', () => {
  it('generates at least one level when startingChips is 0', () => {
    const levels = generateBlindStructure({ startingChips: 0, speed: 'normal', anteEnabled: false });
    expect(levels.length).toBeGreaterThanOrEqual(1);
    const playLevel = levels.find(l => l.type === 'level');
    expect(playLevel).toBeDefined();
    expect(playLevel!.bigBlind).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Blind Structure CSV
// ---------------------------------------------------------------------------

describe('Blind structure CSV', () => {
  it('exports play and break levels correctly', () => {
    const levels: Level[] = [
      { id: '1', smallBlind: 25, bigBlind: 50, ante: 0, durationSeconds: 900, type: 'level' },
      { id: '2', durationSeconds: 600, type: 'break' },
      { id: '3', smallBlind: 50, bigBlind: 100, ante: 10, durationSeconds: 900, type: 'level' },
    ];
    const csv = formatBlindStructureAsCSV(levels);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Level,Small Blind,Big Blind,Ante,Duration (min),Type');
    expect(csv).toContain('1,25,50,0,15,Play');
    expect(csv).toContain(',,,,10,Break');
    expect(csv).toContain('2,50,100,10,15,Play');
  });

  it('numbers only play levels', () => {
    const levels: Level[] = [
      { id: '1', smallBlind: 10, bigBlind: 20, durationSeconds: 600, type: 'level' },
      { id: '2', durationSeconds: 300, type: 'break' },
      { id: '3', smallBlind: 20, bigBlind: 40, durationSeconds: 600, type: 'level' },
      { id: '4', smallBlind: 30, bigBlind: 60, durationSeconds: 600, type: 'level' },
    ];
    const csv = formatBlindStructureAsCSV(levels);
    const lines = csv.split('\n');
    // header + 4 data rows + trailing empty after final \n
    expect(lines[1]).toContain('1,10,20,');
    expect(lines[2]).toContain(',,,,5,Break');
    expect(lines[3]).toContain('2,20,40,');
    expect(lines[4]).toContain('3,30,60,');
  });
});
