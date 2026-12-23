import { describe, it, expect } from 'vitest';
import {
  buildTournamentResult,
  formatResultAsText,
  formatResultAsCSV,
  decodeResultFromQR,
  formatResultAsHendonMobCSV,
} from '../src/domain/logic';
import { sanitizeFilename, formatDuration } from '../src/domain/format';
import type { Level, TournamentResult } from '../src/domain/types';
import { makeConfig, makePlayer } from './domain-fixtures';

// ---------------------------------------------------------------------------
// Tournament History
// ---------------------------------------------------------------------------
describe('buildTournamentResult', () => {
  const levels: Level[] = [
    { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
    { id: '2', type: 'break', durationSeconds: 300 },
    { id: '3', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
  ];

  it('builds a result with correct structure', () => {
    const config = makeConfig({
      name: 'Friday Night',
      levels,
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active', knockouts: 2 }),
        makePlayer({ id: '2', name: 'Bob', status: 'eliminated', placement: 3, eliminatedBy: '1' }),
        makePlayer({ id: '3', name: 'Carol', status: 'eliminated', placement: 2, eliminatedBy: '1' }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 70 }, { place: 2, value: 30 }] },
    });
    const result = buildTournamentResult(config, 1500, 3);
    expect(result.name).toBe('Friday Night');
    expect(result.playerCount).toBe(3);
    expect(result.prizePool).toBe(30);
    expect(result.levelsPlayed).toBe(3);
    expect(result.elapsedSeconds).toBe(1500);
    expect(result.players).toHaveLength(3);
    // Winner should be first
    expect(result.players[0].name).toBe('Alice');
    expect(result.players[0].place).toBe(1);
    expect(result.players[0].payout).toBe(21); // 70% of 30
    expect(result.players[0].netBalance).toBe(11); // 21 - 10
    // Second place
    expect(result.players[1].name).toBe('Carol');
    expect(result.players[1].place).toBe(2);
    expect(result.players[1].payout).toBe(9); // 30% of 30
    // Third place — no payout
    expect(result.players[2].name).toBe('Bob');
    expect(result.players[2].place).toBe(3);
    expect(result.players[2].payout).toBe(0);
    expect(result.players[2].netBalance).toBe(-10);
  });

  it('accounts for rebuys and add-ons in net balance', () => {
    const config = makeConfig({
      name: 'Rebuy Night',
      levels,
      buyIn: 10,
      rebuy: { enabled: true, limitType: 'levels', levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000 },
      addOn: { enabled: true, cost: 5, chips: 10000 },
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active', rebuys: 2, addOn: true }),
        makePlayer({ id: '2', name: 'Bob', status: 'eliminated', placement: 2, rebuys: 1 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    const result = buildTournamentResult(config, 900, 2);
    // Prizepool: 2*10 + 3*10 + 1*5 = 55
    expect(result.prizePool).toBe(55);
    expect(result.totalRebuys).toBe(3);
    expect(result.totalAddOns).toBe(1);
    // Alice: payout=55, cost=10+20+5=35, net=20
    expect(result.players[0].netBalance).toBe(20);
    // Bob: payout=0, cost=10+10=20, net=-20
    expect(result.players[1].netBalance).toBe(-20);
  });
  it('assigns sequential places to multiple active players (M06)', () => {
    const config = makeConfig({
      name: 'Multi Active',
      levels,
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active' }),
        makePlayer({ id: '2', name: 'Bob', status: 'active' }),
        makePlayer({ id: '3', name: 'Carol', status: 'eliminated', placement: 3 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 60 }, { place: 2, value: 30 }, { place: 3, value: 10 }] },
    });
    const result = buildTournamentResult(config, 600, 1);
    // Active players should get places 1 and 2 (not both 1)
    const activePlayers = result.players.filter(p => p.place <= 2);
    expect(activePlayers).toHaveLength(2);
    expect(result.players[0].place).toBe(1);
    expect(result.players[1].place).toBe(2);
    expect(result.players[2].place).toBe(3);
    // No duplicate places
    const places = result.players.map(p => p.place);
    expect(new Set(places).size).toBe(places.length);
  });

  it('assigns sequential places to active re-entry instances (M06)', () => {
    const config = makeConfig({
      name: 'Re-Entry Active',
      levels,
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active' }),
        makePlayer({ id: '2', name: 'Bob-original', status: 'active', originalPlayerId: 'bob-orig' }),
        makePlayer({ id: '3', name: 'Bob-reentry', status: 'active', originalPlayerId: 'bob-orig' }),
        makePlayer({ id: '4', name: 'Carol', status: 'eliminated', placement: 4 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 60 }, { place: 2, value: 30 }, { place: 3, value: 10 }] },
    });
    const result = buildTournamentResult(config, 600, 1);
    // Bob's re-entry group should be aggregated into one entry (active)
    // Result: Alice (active), Bob (active, aggregated), Carol (eliminated)
    expect(result.players).toHaveLength(3);
    // Active players should get places 1 and 2
    const activeResults = result.players.filter(p => p.place <= 2);
    expect(activeResults).toHaveLength(2);
    expect(result.players[0].place).toBe(1);
    expect(result.players[1].place).toBe(2);
    expect(result.players[2].place).toBe(4); // Carol's original placement
    // No duplicate places
    const places = result.players.map(p => p.place);
    expect(new Set(places).size).toBe(places.length);
  });

  it('single active player still gets place 1 (M06)', () => {
    const config = makeConfig({
      name: 'Single Winner',
      levels,
      buyIn: 10,
      players: [
        makePlayer({ id: '1', name: 'Alice', status: 'active' }),
        makePlayer({ id: '2', name: 'Bob', status: 'eliminated', placement: 2 }),
      ],
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
    });
    const result = buildTournamentResult(config, 600, 1);
    expect(result.players[0].name).toBe('Alice');
    expect(result.players[0].place).toBe(1);
    expect(result.players[1].name).toBe('Bob');
    expect(result.players[1].place).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Text & CSV Export
// ---------------------------------------------------------------------------
describe('formatResultAsText', () => {
  it('produces WhatsApp-friendly text', () => {
    const result = {
      id: 'test-id',
      name: 'Friday Night',
      date: '2026-01-15T20:00:00.000Z',
      playerCount: 3,
      buyIn: 10,
      prizePool: 30,
      players: [
        { name: 'Alice', place: 1, payout: 21, rebuys: 0, addOn: false, knockouts: 2, bountyEarned: 0, netBalance: 11 },
        { name: 'Carol', place: 2, payout: 9, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -1 },
        { name: 'Bob', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
      ],
      bountyEnabled: false, bountyAmount: 0,
      rebuyEnabled: false, totalRebuys: 0,
      addOnEnabled: false, totalAddOns: 0,
      elapsedSeconds: 1500, levelsPlayed: 3,
    };
    const text = formatResultAsText(result);
    expect(text).toContain('♠♥ Friday Night ♦♣');
    expect(text).toContain('🏆 Alice → 21,00 €');
    expect(text).toContain('🥈 Carol → 9,00 €');
    expect(text).toContain('🥉 Bob');
    expect(text).toContain('Preispool: 30,00 €');
  });

  it('uses English labels when locale is en-US', () => {
    const result = {
      id: 'test-id',
      name: 'Friday Night',
      date: '2026-01-15T20:00:00.000Z',
      playerCount: 3,
      buyIn: 10,
      prizePool: 30,
      players: [
        { name: 'Alice', place: 1, payout: 21, rebuys: 0, addOn: false, knockouts: 2, bountyEarned: 0, netBalance: 11 },
        { name: 'Bob', place: 2, payout: 9, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -1 },
      ],
      bountyEnabled: false, bountyAmount: 0,
      rebuyEnabled: false, totalRebuys: 0,
      addOnEnabled: false, totalAddOns: 0,
      elapsedSeconds: 1500, levelsPlayed: 3,
    };
    const text = formatResultAsText(result, 'en-US');
    expect(text).toContain('Players');
    expect(text).not.toContain('Spieler');
  });

  it('uses currency symbol from result', () => {
    const result = {
      id: 'test-id',
      name: 'USD Game',
      date: '2026-01-15T20:00:00.000Z',
      playerCount: 2,
      buyIn: 10,
      prizePool: 20,
      currency: 'USD' as const,
      players: [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
      ],
      bountyEnabled: false, bountyAmount: 0,
      rebuyEnabled: false, totalRebuys: 0,
      addOnEnabled: false, totalAddOns: 0,
      elapsedSeconds: 600, levelsPlayed: 2,
    };
    const text = formatResultAsText(result);
    expect(text).toContain('$');
    expect(text).not.toContain('€');
  });
});

describe('formatResultAsCSV', () => {
  it('produces valid CSV', () => {
    const result = {
      id: 'test-id',
      name: 'Test',
      date: '2026-01-15T20:00:00.000Z',
      playerCount: 2,
      buyIn: 10,
      prizePool: 20,
      players: [
        { name: 'Alice', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 10 },
        { name: 'Bob', place: 2, payout: 0, rebuys: 1, addOn: true, knockouts: 0, bountyEarned: 0, netBalance: -10 },
      ],
      bountyEnabled: false, bountyAmount: 0,
      rebuyEnabled: true, totalRebuys: 1,
      addOnEnabled: true, totalAddOns: 1,
      elapsedSeconds: 900, levelsPlayed: 2,
    };
    const csv = formatResultAsCSV(result);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Place,Name,Payout (€),Rebuys,AddOn,Knockouts,NetBalance (€)');
    expect(lines[1]).toContain('"Alice"');
    expect(lines[2]).toContain('"Bob"');
    expect(lines).toHaveLength(3);
  });

  it('escapes formula injection in player names', () => {
    const result = {
      id: 'test-id',
      name: 'Test',
      date: '2026-01-15T20:00:00.000Z',
      playerCount: 2,
      buyIn: 10,
      prizePool: 20,
      players: [
        { name: '=CMD|calc|A1', place: 1, payout: 20, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 10 },
        { name: 'Normal Player', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10 },
      ],
      bountyEnabled: false, bountyAmount: 0,
      rebuyEnabled: false, totalRebuys: 0,
      addOnEnabled: false, totalAddOns: 0,
      elapsedSeconds: 900, levelsPlayed: 2,
    };
    const csv = formatResultAsCSV(result);
    expect(csv).toContain("'=CMD");
    expect(csv).not.toMatch(/^=CMD/m);
  });
});

// ---------------------------------------------------------------------------
// QR Code Decoding
// ---------------------------------------------------------------------------
describe('QR code decoding', () => {
  it('decodeResultFromQR decodes a valid encoded string', () => {
    const encoded = 'Freitagspoker|2025-06-01|4|10|50|5|1|1|120|12|Alice:1:30:0:0:1;Bob:2:15:1:1:0;Charlie:3:5:0:0:0;Diana:4:0:0:0:0';
    const decoded = decodeResultFromQR(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.name).toBe('Freitagspoker');
    expect(decoded!.playerCount).toBe(4);
    expect(decoded!.buyIn).toBe(10);
    expect(decoded!.prizePool).toBe(50);
    expect(decoded!.bountyAmount).toBe(5);
    expect(decoded!.players).toHaveLength(4);
    expect(decoded!.players[0].name).toBe('Alice');
    expect(decoded!.players[0].place).toBe(1);
    expect(decoded!.players[0].payout).toBe(30);
    expect(decoded!.players[1].rebuys).toBe(1);
    expect(decoded!.players[1].addOn).toBe(true);
    expect(decoded!.levelsPlayed).toBe(12);
    expect(decoded!.elapsedSeconds).toBe(7200);
  });

  it('decodeResultFromQR returns null for invalid input', () => {
    expect(decodeResultFromQR('')).toBeNull();
    expect(decodeResultFromQR('not|enough|fields')).toBeNull();
  });

  it('decodeResultFromQR returns null for non-string', () => {
    expect(decodeResultFromQR(null as unknown as string)).toBeNull();
  });
});

describe('SharedResultView currency fallback', () => {
  it('decodeResultFromQR returns undefined currency for QR-encoded results', () => {
    const result = decodeResultFromQR('Test|2025-01-01T00:00:00Z|2|10|20|0|0|0|60|5|Alice:1:15:0:0:0;Bob:2:5:0:0:0');
    expect(result).not.toBeNull();
    expect(result!.currency).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// PDF Export Helpers
// ---------------------------------------------------------------------------

describe('sanitizeFilename', () => {
  it('removes special characters and lowercases', () => {
    expect(sanitizeFilename('My Tournament #1!')).toBe('my-tournament-1');
  });

  it('collapses multiple spaces and dashes', () => {
    expect(sanitizeFilename('foo   bar---baz')).toBe('foo-bar-baz');
  });

  it('preserves German umlauts', () => {
    expect(sanitizeFilename('Übungsturnier')).toBe('übungsturnier');
  });

  it('truncates to 80 characters', () => {
    const long = 'a'.repeat(100);
    expect(sanitizeFilename(long).length).toBe(80);
  });

  it('returns "tournament" for empty input', () => {
    expect(sanitizeFilename('')).toBe('tournament');
    expect(sanitizeFilename('!!!')).toBe('tournament');
  });
});

describe('formatDuration', () => {
  it('formats minutes only when < 1 hour', () => {
    expect(formatDuration(900)).toBe('15m');
    expect(formatDuration(0)).toBe('0m');
  });

  it('formats hours and minutes', () => {
    expect(formatDuration(3600)).toBe('1h 0m');
    expect(formatDuration(8100)).toBe('2h 15m');
  });
});

// ---------------------------------------------------------------------------
// Hendon Mob CSV
// ---------------------------------------------------------------------------

describe('Hendon Mob CSV', () => {
  it('generates CSV with BOM and correct columns', () => {
    const result: TournamentResult = {
      id: 'test',
      name: 'Home Game',
      date: '2026-03-27T12:00:00Z',
      playerCount: 8,
      buyIn: 50,
      prizePool: 400,
      bountyEnabled: false,
      bountyAmount: 0,
      rebuyEnabled: false,
      totalRebuys: 0,
      addOnEnabled: false,
      totalAddOns: 0,
      elapsedSeconds: 7200,
      levelsPlayed: 10,
      currency: 'EUR',
      players: [
        { name: 'Alice', place: 1, payout: 200, rebuys: 0, addOn: false, knockouts: 3, bountyEarned: 0, netBalance: 150 },
        { name: 'Bob', place: 2, payout: 100, rebuys: 1, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 50 },
      ],
    };
    const csv = formatResultAsHendonMobCSV(result);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Event,Date,Place,Prize,Entries,Buy-In');
    expect(csv).toContain('"Home Game"');
    expect(csv).toContain('2026-03-27');
    expect(csv).toContain(',1,200,8,50');
    expect(csv).toContain(',2,100,8,50');
  });

  it('escapes double quotes in event name', () => {
    const result: TournamentResult = {
      id: 'test2',
      name: 'The "Big" Game',
      date: '2026-01-01T00:00:00Z',
      playerCount: 4,
      buyIn: 20,
      prizePool: 80,
      bountyEnabled: false,
      bountyAmount: 0,
      rebuyEnabled: false,
      totalRebuys: 0,
      addOnEnabled: false,
      totalAddOns: 0,
      elapsedSeconds: 3600,
      levelsPlayed: 5,
      players: [
        { name: 'P1', place: 1, payout: 80, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 60 },
      ],
    };
    const csv = formatResultAsHendonMobCSV(result);
    expect(csv).toContain('"The ""Big"" Game"');
  });
});
