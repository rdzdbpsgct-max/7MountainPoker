import { describe, it, expect, beforeEach } from 'vitest';
import {
  validateConfig,
  importConfigJSON,
  exportConfigJSON,
  defaultPlayers,
  validatePayoutConfig,
  defaultPayoutConfig,
  defaultRebuyConfig,
  defaultAddOnConfig,
  defaultBountyConfig,
  defaultChipConfig,
  buildTournamentResult,
  parseConfigObject,
  isWizardCompleted,
  markWizardCompleted,
  WIZARD_KEY,
  getBuiltInPresets,
  PAYOUT_TEMPLATES,
  defaultPayoutForPlayerCount,
  defaultConfig,
  cloneConfigFromResult,
} from '../src/domain/logic';
import type { TournamentConfig, PayoutConfig, Player } from '../src/domain/types';
import { makeConfig, makePlayer } from './domain-fixtures';

// ---------------------------------------------------------------------------
// validateConfig
// ---------------------------------------------------------------------------
describe('validateConfig', () => {
  it('returns no errors for valid config', () => {
    const config = makeConfig({
      name: 'Test',
      levels: [
        { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
        { id: '2', type: 'break', durationSeconds: 300, label: 'Break' },
      ],
    });
    expect(validateConfig(config)).toEqual([]);
  });

  it('catches duration <= 0', () => {
    const config = makeConfig({
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 0, smallBlind: 25, bigBlind: 50 }],
    });
    const errors = validateConfig(config);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].message).toContain('Dauer');
  });

  it('catches BB <= SB', () => {
    const config = makeConfig({
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 50 }],
    });
    const errors = validateConfig(config);
    expect(errors.some(e => e.message.includes('BB'))).toBe(true);
  });

  it('catches missing SB/BB', () => {
    const config = makeConfig({
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600 }],
    });
    const errors = validateConfig(config);
    expect(errors.some(e => e.message.includes('SB'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Import / Export
// ---------------------------------------------------------------------------
describe('import/export', () => {
  it('round-trips a config', () => {
    const config: TournamentConfig = {
      name: 'Test',
      levels: [
        { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
      ],
      anteEnabled: true,
      anteMode: 'standard',
      players: [makePlayer({ id: 'p1', name: 'Alice' })],
      dealerIndex: 0,
      payout: defaultPayoutConfig(),
      rebuy: defaultRebuyConfig(),
      addOn: defaultAddOnConfig(),
      bounty: defaultBountyConfig(),
      chips: defaultChipConfig(),
      buyIn: 10,
      currency: 'EUR' as const,
      startingChips: 20000,
    };
    const json = exportConfigJSON(config);
    const imported = importConfigJSON(json);
    // parseConfigObject may add optional fields (tables: undefined) — check relevant fields
    expect(imported?.currency).toBe(config.currency);
    expect(imported?.buyIn).toBe(config.buyIn);
    expect(imported?.levels).toEqual(config.levels);
    // parseConfigObject extracts explicit fields (prototype pollution defense) —
    // check that all original fields are preserved
    expect(imported?.players).toHaveLength(config.players.length);
    expect(imported?.players[0]).toMatchObject(config.players[0]!);
  });

  it('returns null for JSON missing required fields', () => {
    expect(importConfigJSON('{"foo": 1}')).toBeNull();
  });

  it('fills in default anteEnabled when missing', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.anteEnabled).toBe(false);
  });

  it('fills in default players when missing', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.players).toEqual([]);
  });

  it('fills in default payout when missing', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.payout).toEqual(defaultPayoutConfig());
  });

  it('fills in default rebuy when missing', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.rebuy).toEqual(defaultRebuyConfig());
  });

  it('preserves new fields when present', () => {
    const config: TournamentConfig = {
      name: 'Full',
      levels: [],
      anteEnabled: false,
      players: [makePlayer({ id: 'x', name: 'Bob', rebuys: 2 })],
      payout: { mode: 'euro', entries: [{ place: 1, value: 100 }] },
      rebuy: { enabled: true, limitType: 'time', levelLimit: 4, timeLimit: 7200, rebuyCost: 25, rebuyChips: 15000 },
      bounty: { enabled: true, amount: 10 },
      buyIn: 25,
      startingChips: 15000,
    };
    const imported = importConfigJSON(exportConfigJSON(config));
    expect(imported?.anteEnabled).toBe(false);
    expect(imported?.players[0].rebuys).toBe(2);
    expect(imported?.players[0].status).toBe('active');
    expect(imported?.payout.mode).toBe('euro');
    expect(imported?.rebuy.enabled).toBe(true);
    expect(imported?.rebuy.rebuyCost).toBe(25);
    expect(imported?.rebuy.rebuyChips).toBe(15000);
    expect(imported?.bounty.enabled).toBe(true);
    expect(imported?.bounty.amount).toBe(10);
    expect(imported?.buyIn).toBe(25);
    expect(imported?.startingChips).toBe(15000);
  });
});

// ---------------------------------------------------------------------------
// validatePayoutConfig
// ---------------------------------------------------------------------------
describe('validatePayoutConfig', () => {
  it('returns no errors for valid percent config summing to 100', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 2, value: 30 },
        { place: 3, value: 20 },
      ],
    };
    expect(validatePayoutConfig(payout)).toEqual([]);
  });

  it('catches percent not summing to 100', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 2, value: 30 },
      ],
    };
    const errors = validatePayoutConfig(payout);
    expect(errors.some(e => e.includes('100%'))).toBe(true);
  });

  it('catches empty entries', () => {
    const payout: PayoutConfig = { mode: 'percent', entries: [] };
    const errors = validatePayoutConfig(payout);
    expect(errors.some(e => e.includes('Mindestens'))).toBe(true);
  });

  it('catches negative values', () => {
    const payout: PayoutConfig = {
      mode: 'euro',
      entries: [{ place: 1, value: -10 }],
    };
    const errors = validatePayoutConfig(payout);
    expect(errors.some(e => e.includes('negativ'))).toBe(true);
  });

  it('accepts valid euro config', () => {
    const payout: PayoutConfig = {
      mode: 'euro',
      entries: [
        { place: 1, value: 100 },
        { place: 2, value: 50 },
      ],
    };
    expect(validatePayoutConfig(payout)).toEqual([]);
  });

  it('catches duplicate places (M11)', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 1, value: 30 },
        { place: 2, value: 20 },
      ],
    };
    const errors = validatePayoutConfig(payout);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some(e => e.includes('1'))).toBe(true);
  });

  it('accepts sequential places without duplicate error (M11)', () => {
    const payout: PayoutConfig = {
      mode: 'percent',
      entries: [
        { place: 1, value: 50 },
        { place: 2, value: 30 },
        { place: 3, value: 20 },
      ],
    };
    const errors = validatePayoutConfig(payout);
    expect(errors).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Backward compatibility: buyIn default + player rebuys migration
// ---------------------------------------------------------------------------
describe('backward compatibility', () => {
  it('fills in default buyIn when missing from import', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.buyIn).toBe(10);
  });

  it('preserves explicit buyIn value from import', () => {
    const json = JSON.stringify({ name: 'Old', levels: [], buyIn: 25 });
    const imported = importConfigJSON(json);
    expect(imported?.buyIn).toBe(25);
  });

  it('migrates players without rebuys field', () => {
    const json = JSON.stringify({
      name: 'Old',
      levels: [],
      players: [{ id: 'p1', name: 'Alice' }],
    });
    const imported = importConfigJSON(json);
    expect(imported?.players[0].rebuys).toBe(0);
  });

  it('preserves existing rebuys values on import', () => {
    const json = JSON.stringify({
      name: 'Old',
      levels: [],
      players: [{ id: 'p1', name: 'Alice', rebuys: 3 }],
    });
    const imported = importConfigJSON(json);
    expect(imported?.players[0].rebuys).toBe(3);
  });

  it('fills in default bounty when missing from import', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.bounty).toEqual(defaultBountyConfig());
  });

  it('preserves bounty config on import', () => {
    const json = JSON.stringify({
      name: 'Old',
      levels: [],
      bounty: { enabled: true, amount: 10 },
    });
    const imported = importConfigJSON(json);
    expect(imported?.bounty.enabled).toBe(true);
    expect(imported?.bounty.amount).toBe(10);
  });

  it('migrates players with new elimination fields', () => {
    const json = JSON.stringify({
      name: 'Old',
      levels: [],
      players: [{ id: 'p1', name: 'Alice' }],
    });
    const imported = importConfigJSON(json);
    expect(imported?.players[0].status).toBe('active');
    expect(imported?.players[0].placement).toBeNull();
    expect(imported?.players[0].eliminatedBy).toBeNull();
    expect(imported?.players[0].knockouts).toBe(0);
  });

  it('preserves eliminated player state on import', () => {
    const json = JSON.stringify({
      name: 'Old',
      levels: [],
      players: [{
        id: 'p1', name: 'Alice', rebuys: 0,
        status: 'eliminated', placement: 3, eliminatedBy: 'p2', knockouts: 1,
      }],
    });
    const imported = importConfigJSON(json);
    expect(imported?.players[0].status).toBe('eliminated');
    expect(imported?.players[0].placement).toBe(3);
    expect(imported?.players[0].eliminatedBy).toBe('p2');
    expect(imported?.players[0].knockouts).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// import/export backward compatibility with addOn
// ---------------------------------------------------------------------------
describe('import/export addOn backward compatibility', () => {
  it('imports old config without addOn field, sets defaults', () => {
    const oldJson = JSON.stringify({
      name: 'Old Tournament',
      levels: [{ id: 'l1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 }],
      buyIn: 10,
      startingChips: 20000,
      players: [{ id: 'p1', name: 'Alice', rebuys: 0, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 }],
    });
    const imported = importConfigJSON(oldJson);
    expect(imported).not.toBeNull();
    expect(imported!.addOn.enabled).toBe(false);
    expect(imported!.addOn.cost).toBe(10);
    expect(imported!.addOn.chips).toBe(20000);
    expect(imported!.players[0].addOn).toBe(false);
  });

  it('preserves addOn config through export/import round-trip', () => {
    const config = makeConfig({
      name: 'AddOn Test',
      levels: [{ id: 'l1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 }],
      addOn: { enabled: true, cost: 15, chips: 30000 },
      players: [makePlayer({ id: 'p1', name: 'Alice', addOn: true })],
    });
    const json = exportConfigJSON(config);
    const imported = importConfigJSON(json);
    expect(imported).not.toBeNull();
    expect(imported!.addOn.enabled).toBe(true);
    expect(imported!.addOn.cost).toBe(15);
    expect(imported!.addOn.chips).toBe(30000);
    expect(imported!.players[0].addOn).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// dealerIndex backward compatibility
// ---------------------------------------------------------------------------
describe('dealerIndex backward compatibility', () => {
  it('fills in default dealerIndex when missing from import', () => {
    const json = JSON.stringify({ name: 'Old', levels: [] });
    const imported = importConfigJSON(json);
    expect(imported?.dealerIndex).toBe(0);
  });

  it('preserves dealerIndex through export/import round-trip', () => {
    const config = makeConfig({
      name: 'Dealer Test',
      levels: [],
      dealerIndex: 3,
    });
    const json = exportConfigJSON(config);
    const imported = importConfigJSON(json);
    expect(imported?.dealerIndex).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Setup Wizard persistence
// ---------------------------------------------------------------------------
describe('Setup Wizard', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('isWizardCompleted returns false when not set', () => {
    expect(isWizardCompleted()).toBe(false);
  });

  it('markWizardCompleted sets flag and isWizardCompleted returns true', () => {
    markWizardCompleted();
    expect(isWizardCompleted()).toBe(true);
    expect(localStorage.getItem(WIZARD_KEY)).toBe('true');
  });
});

// ============================================================================
// Tournament Presets
// ============================================================================

describe('getBuiltInPresets', () => {
  it('returns 3 presets with valid configs', () => {
    const presets = getBuiltInPresets();
    expect(presets).toHaveLength(3);
    for (const preset of presets) {
      expect(preset.id).toBeTruthy();
      expect(preset.nameKey).toBeTruthy();
      expect(preset.descKey).toBeTruthy();
      expect(preset.config.levels).toBeDefined();
      expect(Array.isArray(preset.config.levels)).toBe(true);
      expect(preset.config.levels!.length).toBeGreaterThan(0);
      expect(preset.config.buyIn).toBeGreaterThan(0);
      expect(preset.config.startingChips).toBeGreaterThan(0);
    }
  });

  it('preset configs do not contain per-tournament fields', () => {
    const presets = getBuiltInPresets();
    for (const preset of presets) {
      expect(preset.config.players).toBeUndefined();
      expect(preset.config.dealerIndex).toBeUndefined();
      expect(preset.config.tables).toBeUndefined();
      expect(preset.config.leagueId).toBeUndefined();
    }
  });

  it('applying preset preserves existing players', () => {
    const players: Player[] = [
      { id: 'p1', name: 'Alice', rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 },
      { id: 'p2', name: 'Bob', rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 },
    ];
    const baseConfig = makeConfig({ name: 'Test', levels: [], players, dealerIndex: 1 });
    const preset = getBuiltInPresets()[0];
    const applied = { ...baseConfig, ...preset.config, players: baseConfig.players, dealerIndex: baseConfig.dealerIndex, tables: baseConfig.tables, leagueId: baseConfig.leagueId };
    expect(applied.players).toEqual(players);
    expect(applied.dealerIndex).toBe(1);
    expect(applied.buyIn).toBe(preset.config.buyIn);
    expect(applied.startingChips).toBe(preset.config.startingChips);
  });
});

// ---------------------------------------------------------------------------
// Currency parsing
// ---------------------------------------------------------------------------

describe('parseConfigObject — currency', () => {
  it('should default currency to EUR when field is missing', () => {
    const raw = {
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 10,
      startingChips: 20000,
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config?.currency).toBe('EUR');
  });

  it('should preserve currency when present', () => {
    const raw = {
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      buyIn: 10,
      startingChips: 20000,
      currency: 'USD',
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config?.currency).toBe('USD');
  });

  it('should fallback to EUR for invalid currency', () => {
    const raw = {
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      currency: 'INVALID',
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config?.currency).toBe('EUR');
  });
});

// ---------------------------------------------------------------------------
// Payout Templates
// ---------------------------------------------------------------------------

describe('payoutTemplates', () => {
  it('PAYOUT_TEMPLATES should have at least 3 templates', () => {
    expect(PAYOUT_TEMPLATES.length).toBeGreaterThanOrEqual(3);
  });

  it('each template entries should sum to 100%', () => {
    for (const tpl of PAYOUT_TEMPLATES) {
      const sum = tpl.entries.reduce((s, e) => s + e.value, 0);
      expect(sum).toBe(100);
    }
  });

  it('each template should have unique id', () => {
    const ids = PAYOUT_TEMPLATES.map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('each template entries should have sequential places starting at 1', () => {
    for (const tpl of PAYOUT_TEMPLATES) {
      tpl.entries.forEach((e, i) => {
        expect(e.place).toBe(i + 1);
      });
    }
  });
});

// ---------------------------------------------------------------------------
// Quick-Start config generation
// ---------------------------------------------------------------------------

describe('Quick-Start config generation', () => {
  it('should create valid config from preset with player count', () => {
    const presets = getBuiltInPresets();
    const preset = presets[1]; // standard home game
    const playerCount = 8;
    const players = defaultPlayers(playerCount);
    const config = {
      ...defaultConfig(),
      ...preset.config,
      players,
      dealerIndex: 0,
      payout: defaultPayoutForPlayerCount(playerCount),
      currency: 'EUR' as const,
    };
    expect(config.players.length).toBe(8);
    expect(config.buyIn).toBe(preset.config.buyIn);
    expect(config.payout.entries.length).toBe(3);
    expect(config.levels.length).toBeGreaterThan(0);
    expect(config.currency).toBe('EUR');
  });

  it('defaultPayoutForPlayerCount returns correct places', () => {
    const payout2 = defaultPayoutForPlayerCount(2);
    expect(payout2.entries.length).toBe(1);
    expect(payout2.entries[0].place).toBe(1);

    const payout4 = defaultPayoutForPlayerCount(4);
    expect(payout4.entries.length).toBe(2);

    const payout10 = defaultPayoutForPlayerCount(10);
    expect(payout10.entries.length).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// cloneConfigFromResult
// ---------------------------------------------------------------------------

describe('cloneConfigFromResult', () => {
  const baseConfig = defaultConfig();

  it('returns null when no configSnapshot exists', () => {
    const result = buildTournamentResult(baseConfig, 3600, 10);
    // Simulate old result without snapshot
    const oldResult = { ...result, configSnapshot: undefined };
    expect(cloneConfigFromResult(oldResult)).toBeNull();
  });

  it('reconstructs players from result player names', () => {
    const result = buildTournamentResult(baseConfig, 3600, 10);
    const cloned = cloneConfigFromResult(result);
    expect(cloned).not.toBeNull();
    // Players should match result players by name
    expect(cloned!.players.map((p) => p.name)).toEqual(result.players.map((p) => p.name));
    // All players should be active with fresh state
    for (const p of cloned!.players) {
      expect(p.status).toBe('active');
      expect(p.rebuys).toBe(0);
      expect(p.addOn).toBe(false);
      expect(p.placement).toBeNull();
    }
  });

  it('generates fresh player IDs (not reusing old IDs)', () => {
    const result = buildTournamentResult(baseConfig, 3600, 10);
    const cloned = cloneConfigFromResult(result);
    expect(cloned).not.toBeNull();
    const ids = cloned!.players.map((p) => p.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it('clears leagueId and seriesId from cloned config', () => {
    const configWithLeague = { ...baseConfig, leagueId: 'league-1', seriesId: 'series-1' };
    const result = buildTournamentResult(configWithLeague, 3600, 10);
    const cloned = cloneConfigFromResult(result);
    expect(cloned).not.toBeNull();
    expect(cloned!.leagueId).toBeUndefined();
    expect(cloned!.seriesId).toBeUndefined();
  });

  it('preserves blind structure from original config', () => {
    const result = buildTournamentResult(baseConfig, 3600, 10);
    const cloned = cloneConfigFromResult(result);
    expect(cloned).not.toBeNull();
    expect(cloned!.levels).toEqual(baseConfig.levels);
    expect(cloned!.buyIn).toBe(baseConfig.buyIn);
  });
});
