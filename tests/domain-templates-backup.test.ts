import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  defaultPayoutConfig,
  defaultRebuyConfig,
  defaultAddOnConfig,
  defaultBountyConfig,
  defaultChipConfig,
  loadTemplates,
  saveTemplate,
  deleteTemplate,
  exportTemplateToJSON,
  parseTemplateFile,
  initStorage,
  resetStorage,
} from '../src/domain/logic';
import {
  exportTournamentResult,
  exportConfigBackup,
  createFullBackup,
  exportFullBackup,
  parseFullBackup,
  restoreFullBackup,
} from '../src/domain/cloudExport';
import type { TournamentConfig, Player } from '../src/domain/types';
import { makeConfig } from './domain-fixtures';

describe('Tournament Templates', () => {
  let storage: Record<string, string>;

  beforeEach(() => {
    storage = {};
    const mockStorage = {
      getItem: (key: string) => storage[key] ?? null,
      setItem: (key: string, value: string) => { storage[key] = value; },
      removeItem: (key: string) => { delete storage[key]; },
      clear: () => { storage = {}; },
      get length() { return Object.keys(storage).length; },
      key: (i: number) => Object.keys(storage)[i] ?? null,
    };
    vi.stubGlobal('localStorage', mockStorage);
  });

  it('returns empty array when no templates saved', () => {
    expect(loadTemplates()).toEqual([]);
  });

  it('saves and loads a template', () => {
    const players: Player[] = [
      { id: 'p1', name: 'Spieler 1', rebuys: 0, addOn: false, eliminated: false, eliminatedOrder: null, seat: 1, bountyCount: 0 },
      { id: 'p2', name: 'Spieler 2', rebuys: 0, addOn: false, eliminated: false, eliminatedOrder: null, seat: 2, bountyCount: 0 },
    ];
    const config: TournamentConfig = {
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20, ante: 0 }],
      startingChips: 10000,
      players,
      payoutConfig: defaultPayoutConfig(),
      rebuyConfig: defaultRebuyConfig(),
      addOnConfig: defaultAddOnConfig(),
      bountyConfig: defaultBountyConfig(),
      chipConfig: defaultChipConfig(),
    };

    const saved = saveTemplate('My Tournament', config);
    expect(saved.name).toBe('My Tournament');
    expect(saved.id).toBeTruthy();
    expect(saved.config.startingChips).toBe(10000);

    const loaded = loadTemplates();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('My Tournament');
  });

  it('deletes a template', () => {
    const players: Player[] = [
      { id: 'p1', name: 'Spieler 1', rebuys: 0, addOn: false, eliminated: false, eliminatedOrder: null, seat: 1, bountyCount: 0 },
    ];
    const config: TournamentConfig = {
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20, ante: 0 }],
      startingChips: 10000,
      players,
      payoutConfig: defaultPayoutConfig(),
      rebuyConfig: defaultRebuyConfig(),
      addOnConfig: defaultAddOnConfig(),
      bountyConfig: defaultBountyConfig(),
      chipConfig: defaultChipConfig(),
    };

    const saved = saveTemplate('To Delete', config);
    expect(loadTemplates()).toHaveLength(1);

    deleteTemplate(saved.id);
    expect(loadTemplates()).toHaveLength(0);
  });

  it('handles corrupt localStorage data gracefully', () => {
    localStorage.setItem('poker-timer-templates', 'not valid json!!!');
    expect(loadTemplates()).toEqual([]);
  });

  it('migrates all templates with valid id regardless of config (M38)', async () => {
    // Store templates with one valid and one invalid config in localStorage
    const templates = [
      { id: 'tpl_valid', name: 'Valid', createdAt: '2025-01-01', config: { levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20 }] } },
      { id: 'tpl_invalid', name: 'Invalid', createdAt: '2025-01-01', config: { levels: 'not-an-array' } },
    ];
    localStorage.setItem('poker-timer-templates', JSON.stringify(templates));
    localStorage.removeItem('poker-timer-migrated');
    // Migration loads items with valid id — both get migrated (config validation is consumer responsibility)
    await resetStorage();
    await initStorage();
    const loaded = loadTemplates();
    // Both have valid id, so both are migrated to cache
    expect(loaded).toHaveLength(2);
    const names = loaded.map(t => t.name).sort();
    expect(names).toEqual(['Invalid', 'Valid']);
  });
});

// ---------------------------------------------------------------------------
// Template File Export/Import
// ---------------------------------------------------------------------------

describe('exportTemplateToJSON', () => {
  it('serializes a template with name and config', () => {
    const config = makeConfig({
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20, ante: 0 }],
    });
    const json = exportTemplateToJSON('My Template', config);
    const parsed = JSON.parse(json);
    expect(parsed.name).toBe('My Template');
    expect(parsed.createdAt).toBeTruthy();
    expect(parsed.config).toBeDefined();
    expect(parsed.config.levels).toHaveLength(1);
  });
});

describe('parseTemplateFile', () => {
  it('parses template format (name + config wrapper)', () => {
    const config = makeConfig({
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 10, bigBlind: 20, ante: 0 }],
    });
    const json = JSON.stringify({ name: 'Friday Poker', config });
    const result = parseTemplateFile(json);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Friday Poker');
    expect(result!.config.levels).toHaveLength(1);
  });

  it('parses direct config format (name + levels at top level)', () => {
    const json = JSON.stringify({
      name: 'Direct Config',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 0 }],
      buyIn: 20,
      startingChips: 10000,
    });
    const result = parseTemplateFile(json);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Direct Config');
    expect(result!.config.buyIn).toBe(20);
  });

  it('parses output of exportTemplateToJSON round-trip', () => {
    const config = makeConfig({
      name: 'Round Trip',
      levels: [
        { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50, ante: 5 },
        { id: '2', type: 'break', durationSeconds: 300, label: 'Pause' },
      ],
    });
    const json = exportTemplateToJSON('Round Trip', config);
    const result = parseTemplateFile(json);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Round Trip');
    expect(result!.config.levels).toHaveLength(2);
  });

  it('returns null for invalid JSON', () => {
    expect(parseTemplateFile('not json')).toBeNull();
  });

  it('returns null for JSON without levels', () => {
    expect(parseTemplateFile(JSON.stringify({ name: 'No levels' }))).toBeNull();
  });

  it('returns null for empty object', () => {
    expect(parseTemplateFile(JSON.stringify({}))).toBeNull();
  });
});

// ===========================================================================
// cloudExport
// ===========================================================================

describe('cloudExport', () => {
  it('exportTournamentResult JSON format returns valid JSON with correct filename', () => {
    const result = { id: 'r1', name: 'Test Turnier', date: '2026-03-20', players: [], prizePool: 100, playerCount: 5, buyIn: 10, rebuyEnabled: false } as unknown as Parameters<typeof exportTournamentResult>[0];
    const exported = exportTournamentResult(result, 'json');
    expect(exported.filename).toMatch(/Test_Turnier_2026-03-20\.json/);
    expect(exported.mimeType).toBe('application/json');
    expect(() => JSON.parse(exported.content)).not.toThrow();
  });

  it('exportTournamentResult CSV format returns csv mimeType', () => {
    const result = { id: 'r1', name: 'Test', date: '2026-03-20', players: [{ name: 'A', place: 1, payout: 100, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 90 }], prizePool: 100, playerCount: 1, buyIn: 10, rebuyEnabled: false } as unknown as Parameters<typeof exportTournamentResult>[0];
    const exported = exportTournamentResult(result, 'csv');
    expect(exported.mimeType).toBe('text/csv');
    expect(exported.filename).toMatch(/\.csv$/);
  });

  it('exportTournamentResult text format returns text/plain', () => {
    const result = { id: 'r1', name: 'Test', date: '2026-03-20', players: [], prizePool: 0, playerCount: 0, buyIn: 0, rebuyEnabled: false } as unknown as Parameters<typeof exportTournamentResult>[0];
    const exported = exportTournamentResult(result, 'text');
    expect(exported.mimeType).toBe('text/plain');
  });

  it('exportConfigBackup sanitizes special characters in filename', () => {
    const config = { name: 'Mein Turnier! #1', players: [], levels: [], buyIn: 10 } as unknown as Parameters<typeof exportConfigBackup>[0];
    const exported = exportConfigBackup(config);
    expect(exported.filename).not.toMatch(/[!#\s]/);
    expect(exported.filename).toMatch(/_backup\.json$/);
  });
});

describe('cloudExport — full backup', () => {
  it('createFullBackup returns valid backup object with all stores', () => {
    const backup = createFullBackup('6.9.9');
    expect(backup._backupVersion).toBe(1);
    expect(backup._appVersion).toBe('6.9.9');
    expect(backup._exportedAt).toBeTruthy();
    expect(typeof backup.stores).toBe('object');
    // Should not include customAudio (ArrayBuffer)
    expect(backup.stores).not.toHaveProperty('customAudio');
    // Should include these stores
    expect(backup.stores).toHaveProperty('config');
    expect(backup.stores).toHaveProperty('history');
    expect(backup.stores).toHaveProperty('templates');
  });

  it('exportFullBackup returns downloadable JSON', () => {
    const result = exportFullBackup('6.9.9');
    expect(result.filename).toMatch(/7mountain-poker-backup.*\.json$/);
    expect(result.mimeType).toBe('application/json');
    expect(() => JSON.parse(result.content)).not.toThrow();
  });

  it('parseFullBackup validates input', () => {
    expect(parseFullBackup('not json')).toBeNull();
    expect(parseFullBackup('{}')).toBeNull();
    expect(parseFullBackup('{"_backupVersion": 1}')).toBeNull();
    const valid = JSON.stringify({ _backupVersion: 1, _exportedAt: '2026-01-01', _appVersion: '6.9.9', stores: {} });
    expect(parseFullBackup(valid)).toBeNull();
  });

  it('createFullBackup + parseFullBackup round-trips', () => {
    const backup = createFullBackup('6.9.9');
    const json = JSON.stringify(backup);
    const parsed = parseFullBackup(json);
    expect(parsed).not.toBeNull();
    expect(parsed!._backupVersion).toBe(1);
    expect(parsed!._appVersion).toBe('6.9.9');
  });

  it('restoreFullBackup commits a valid backup', async () => {
    await initStorage();
    const backup = createFullBackup('6.9.9');
    await expect(restoreFullBackup(backup)).resolves.toBeUndefined();
  });
});
