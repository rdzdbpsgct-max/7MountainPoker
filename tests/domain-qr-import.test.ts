import { describe, it, expect, beforeEach } from 'vitest';
import {
  decodeResultFromQR,
  defaultPointSystem,
  parseConfigObject,
  encodeLeagueStandingsForQR,
  decodeLeagueStandingsFromQR,
  csvSafe,
} from '../src/domain/logic';
import type { League, ExtendedLeagueStanding } from '../src/domain/types';

describe('League Module', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const makeLeague = (overrides?: Partial<League>): League => ({
    id: 'league1',
    name: 'Test League',
    pointSystem: defaultPointSystem(),
    createdAt: new Date().toISOString(),
    ...overrides,
  });

  describe('decodeLeagueStandingsFromQR', () => {
    it('returns null for non-ls hash', () => {
      expect(decodeLeagueStandingsFromQR('#r=something')).toBeNull();
      expect(decodeLeagueStandingsFromQR('#foo')).toBeNull();
      expect(decodeLeagueStandingsFromQR('')).toBeNull();
    });

    it('decodes a valid league standings hash', () => {
      const league = makeLeague();
      const standings = [
        { rank: 1, name: 'Alice', points: 20, tournaments: 3, wins: 2, cashes: 3, avgPlace: 1.5, bestPlace: 1, knockouts: 5, totalCost: 30, totalPayout: 60, netBalance: 30, participationRate: 1, corrections: 0 },
        { rank: 2, name: 'Bob', points: 15, tournaments: 3, wins: 1, cashes: 2, avgPlace: 2.0, bestPlace: 1, knockouts: 3, totalCost: 30, totalPayout: 40, netBalance: 10, participationRate: 1, corrections: 0 },
      ] as ExtendedLeagueStanding[];
      const hash = encodeLeagueStandingsForQR(league, standings);
      const decoded = decodeLeagueStandingsFromQR(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.leagueName).toBe(league.name);
      expect(decoded!.standings).toHaveLength(2);
      expect(decoded!.standings[0].name).toBe('Alice');
      expect(decoded!.standings[0].points).toBe(20);
      expect(decoded!.standings[1].name).toBe('Bob');
      expect(decoded!.standings[1].netBalance).toBe(10);
    });

    it('round-trips league name with pipe delimiter (M13)', () => {
      const league = makeLeague({ name: 'Poker|Club:Liga' });
      const standings = [
        { rank: 1, name: 'Alice', points: 20, tournaments: 3, wins: 2, cashes: 3, avgPlace: 1.5, bestPlace: 1, knockouts: 5, totalCost: 30, totalPayout: 60, netBalance: 30, participationRate: 1, corrections: 0 },
      ] as ExtendedLeagueStanding[];
      const hash = encodeLeagueStandingsForQR(league, standings);
      const decoded = decodeLeagueStandingsFromQR(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.leagueName).toBe('Poker|Club:Liga');
    });

    it('round-trips player name with colon delimiter (M13)', () => {
      const league = makeLeague();
      const standings = [
        { rank: 1, name: 'O:Brien', points: 20, tournaments: 3, wins: 2, cashes: 3, avgPlace: 1.5, bestPlace: 1, knockouts: 5, totalCost: 30, totalPayout: 60, netBalance: 30, participationRate: 1, corrections: 0 },
      ] as ExtendedLeagueStanding[];
      const hash = encodeLeagueStandingsForQR(league, standings);
      const decoded = decodeLeagueStandingsFromQR(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.standings[0].name).toBe('O:Brien');
    });
  });


  // ---------------------------------------------------------------------------
  // Sprint 3: Security & Robustness Tests
  // ---------------------------------------------------------------------------

  describe('csvSafe (CSV injection prevention)', () => {
    it('wraps normal names in quotes', () => {
      expect(csvSafe('Alice')).toBe('"Alice"');
    });

    it('escapes existing double quotes', () => {
      expect(csvSafe('O"Brien')).toBe('"O""Brien"');
    });

    it('prefixes formula-triggering characters with single quote', () => {
      expect(csvSafe('=cmd|calc')).toBe("\"'=cmd|calc\"");
      expect(csvSafe('+cmd|calc')).toBe("\"'+cmd|calc\"");
      expect(csvSafe('-cmd|calc')).toBe("\"'-cmd|calc\"");
      expect(csvSafe('@cmd|calc')).toBe("\"'@cmd|calc\"");
    });

    it('does not prefix normal strings', () => {
      expect(csvSafe('Normal Name')).toBe('"Normal Name"');
    });
  });


  describe('decodeResultFromQR NaN guards', () => {
    it('returns null for all-NaN numeric header fields', () => {
      const encoded = 'Test|2024-01-01|abc|def|ghi|jkl|mno|pqr|stu|vwx|Player1:1:100:0:0:0';
      expect(decodeResultFromQR(encoded)).toBeNull();
    });

    it('returns null when player entries have invalid place', () => {
      const encoded = 'Test|2024-01-01|2|10|100|0|0|0|60|5|Player1:abc:100:0:0:0';
      expect(decodeResultFromQR(encoded)).toBeNull();
    });

    it('filters out invalid player entries but keeps valid ones', () => {
      const encoded = 'Test|2024-01-01|2|10|100|0|0|0|60|5|Valid:1:100:0:0:0;Invalid:abc:0:0:0:0';
      const result = decodeResultFromQR(encoded);
      expect(result).not.toBeNull();
      expect(result!.players).toHaveLength(1);
      expect(result!.players[0].name).toBe('Valid');
    });

    it('handles player name containing colon (M39)', () => {
      // Player "O:Brien" — name contains : which is the delimiter
      const encoded = 'Test|2024-01-01|1|10|100|0|0|0|60|5|O:Brien:1:100:0:0:0';
      const result = decodeResultFromQR(encoded);
      expect(result).not.toBeNull();
      expect(result!.players).toHaveLength(1);
      expect(result!.players[0].name).toBe('O:Brien');
      expect(result!.players[0].place).toBe(1);
      expect(result!.players[0].payout).toBe(100);
    });
  });


  describe('decodeLeagueStandingsFromQR NaN guards', () => {
    it('returns null for standings with NaN fields', () => {
      const hash = '#ls=' + encodeURIComponent('Liga|abc:Alice:xyz:def:ghi:jkl');
      expect(decodeLeagueStandingsFromQR(hash)).toBeNull();
    });

    it('filters out invalid entries and returns null if all invalid', () => {
      const hash = '#ls=' + encodeURIComponent('Liga|abc::xyz:def:ghi:jkl');
      expect(decodeLeagueStandingsFromQR(hash)).toBeNull();
    });
  });


  describe('parseConfigObject level validation', () => {
    it('filters out malformed level objects', () => {
      const config = parseConfigObject({
        name: 'Test',
        levels: [
          { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
          { invalid: true }, // malformed — no id, no type, no duration
          { id: '2', type: 'break', durationSeconds: 300 },
        ],
      });
      expect(config).not.toBeNull();
      expect(config!.levels).toHaveLength(2);
      expect(config!.levels[0].id).toBe('1');
      expect(config!.levels[1].id).toBe('2');
    });

    it('accepts empty levels array (backward compat)', () => {
      const config = parseConfigObject({
        name: 'Old',
        levels: [],
      });
      expect(config).not.toBeNull();
      expect(config!.levels).toHaveLength(0);
    });

    it('rejects levels with zero duration', () => {
      const config = parseConfigObject({
        name: 'Test',
        levels: [
          { id: '1', type: 'level', durationSeconds: 0, smallBlind: 25, bigBlind: 50 },
        ],
      });
      expect(config).not.toBeNull();
      expect(config!.levels).toHaveLength(0); // filtered out
    });
  });
});
