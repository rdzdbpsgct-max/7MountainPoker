import { describe, it, expect, vi } from 'vitest';
import {
  parseConfigObject,
  createTable,
  distributePlayersToTables,
  removePlayerFromTable,
  findPlayerTable,
  getActivePlayersPerTable,
  balanceTables,
  shouldMergeToFinalTable,
  mergeToFinalTable,
  getTablePlayerIds,
  findLowestAvailableSeat,
  findHighestOccupiedSeat,
  findPlayerSeat,
  seatPlayerAtSmallestTable,
  findTableToDissolve,
  dissolveTable,
  advanceTableDealer,
  resizeTable,
  toggleSeatLock,
} from '../src/domain/logic';
import type { Player, Table } from '../src/domain/types';
import { makePlayer } from './domain-fixtures';

// ---------------------------------------------------------------------------
// Multi-Table Support
// ---------------------------------------------------------------------------
describe('Multi-Table', () => {
  const mkPlayers = (count: number): Player[] =>
    Array.from({ length: count }, (_, i) =>
      makePlayer({ id: `p${i + 1}`, name: `Player ${i + 1}` }),
    );

  /** Helper to create a table with players seated */
  const mkTable = (id: string, name: string, maxSeats: number, playerIds: string[]): Table => {
    const seats = Array.from({ length: maxSeats }, (_, i) => ({
      seatNumber: i + 1,
      playerId: playerIds[i] ?? null,
    }));
    return { id, name, maxSeats, seats, status: 'active' as const, dealerSeat: null };
  };

  // --- Table creation & helpers ---

  it('createTable creates Seat[] array with correct seatNumbers', () => {
    const table = createTable('Table 1');
    expect(table.name).toBe('Table 1');
    expect(table.maxSeats).toBe(10);
    expect(table.seats).toHaveLength(10);
    expect(table.seats[0].seatNumber).toBe(1);
    expect(table.seats[9].seatNumber).toBe(10);
    expect(table.seats.every(s => s.playerId === null)).toBe(true);
    expect(table.status).toBe('active');
    expect(table.dealerSeat).toBeNull();
    expect(table.id).toBeTruthy();
  });

  it('getTablePlayerIds extracts player IDs from seats', () => {
    const table = mkTable('t1', 'T1', 5, ['a', 'b']);
    expect(getTablePlayerIds(table)).toEqual(['a', 'b']);
  });

  it('findLowestAvailableSeat returns correct seat', () => {
    const table = mkTable('t1', 'T1', 5, ['a', 'b']);
    // Seats 1=a, 2=b, 3=null, 4=null, 5=null
    expect(findLowestAvailableSeat(table)).toBe(3);
  });

  it('findLowestAvailableSeat returns null when full', () => {
    const table = mkTable('t1', 'T1', 2, ['a', 'b']);
    expect(findLowestAvailableSeat(table)).toBeNull();
  });

  it('findHighestOccupiedSeat returns correct seat (active only)', () => {
    const table = mkTable('t1', 'T1', 5, ['p1', 'p2', 'p3']);
    const players: Player[] = [
      makePlayer({ id: 'p1', name: 'A' }),
      makePlayer({ id: 'p2', name: 'B', status: 'eliminated' }),
      makePlayer({ id: 'p3', name: 'C' }),
    ];
    const seat = findHighestOccupiedSeat(table, players);
    expect(seat?.seatNumber).toBe(3);
    expect(seat?.playerId).toBe('p3');
  });

  it('findPlayerSeat finds table + seat', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 5, ['a', 'b']),
      mkTable('t2', 'T2', 5, ['c', 'd']),
    ];
    const result = findPlayerSeat(tables, 'c');
    expect(result).not.toBeNull();
    expect(result!.table.id).toBe('t2');
    expect(result!.seat.seatNumber).toBe(1);
    expect(findPlayerSeat(tables, 'z')).toBeNull();
  });

  // --- Distribution ---

  it('distributePlayersToTables round-robin assigns seats', () => {
    const tables = [createTable('T1', 10), createTable('T2', 10)];
    const ids = ['a', 'b', 'c', 'd'];
    const result = distributePlayersToTables(ids, tables);
    // P1→T1S1, P2→T2S1, P3→T1S2, P4→T2S2
    expect(result[0].seats[0].playerId).toBe('a');
    expect(result[1].seats[0].playerId).toBe('b');
    expect(result[0].seats[1].playerId).toBe('c');
    expect(result[1].seats[1].playerId).toBe('d');
  });

  it('distributePlayersToTables handles 7 players and 2 tables', () => {
    const tables = [createTable('T1', 10), createTable('T2', 10)];
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const result = distributePlayersToTables(ids, tables);
    const t1Players = getTablePlayerIds(result[0]);
    const t2Players = getTablePlayerIds(result[1]);
    expect(t1Players.length).toBe(4); // a, c, e, g
    expect(t2Players.length).toBe(3); // b, d, f
  });

  it('distributePlayersToTables does not exceed maxSeats', () => {
    const tables = [createTable('T1', 2), createTable('T2', 2)];
    const ids = ['a', 'b', 'c', 'd', 'e']; // 5 players, only 4 seats total
    const result = distributePlayersToTables(ids, tables);
    const t1Count = getTablePlayerIds(result[0]).length;
    const t2Count = getTablePlayerIds(result[1]).length;
    expect(t1Count).toBeLessThanOrEqual(2);
    expect(t2Count).toBeLessThanOrEqual(2);
  });

  // --- Removal ---

  it('removePlayerFromTable empties seat (does not remove it)', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['a', 'b', 'c']),
      mkTable('t2', 'T2', 10, ['d', 'e']),
    ];
    const result = removePlayerFromTable(tables, 'b');
    // Seat 2 should be empty now, not removed
    expect(result[0].seats[1].playerId).toBeNull();
    expect(result[0].seats[0].playerId).toBe('a');
    expect(result[0].seats[2].playerId).toBe('c');
    expect(result[0].seats).toHaveLength(10);
  });

  // --- Lookup ---

  it('findPlayerTable finds the correct table', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['a', 'b']),
      mkTable('t2', 'T2', 10, ['c', 'd']),
    ];
    expect(findPlayerTable(tables, 'c')?.id).toBe('t2');
    expect(findPlayerTable(tables, 'z')).toBeUndefined();
  });

  // --- Active counts ---

  it('getActivePlayersPerTable counts active correctly', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 10, ['p4', 'p5']),
    ];
    const players: Player[] = [
      makePlayer({ id: 'p1', name: 'A' }),
      makePlayer({ id: 'p2', name: 'B', status: 'eliminated' }),
      makePlayer({ id: 'p3', name: 'C' }),
      makePlayer({ id: 'p4', name: 'D' }),
      makePlayer({ id: 'p5', name: 'E', status: 'eliminated' }),
    ];
    const counts = getActivePlayersPerTable(tables, players);
    expect(counts.get('t1')).toBe(2);
    expect(counts.get('t2')).toBe(1);
  });

  // --- Balancing ---

  it('balanceTables with even tables returns no moves', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2']),
      mkTable('t2', 'T2', 10, ['p3', 'p4']),
    ];
    const players = mkPlayers(4);
    const result = balanceTables(tables, players);
    expect(result.moves).toEqual([]);
  });

  it('balanceTables moves highest seat from largest to lowest seat at smallest', () => {
    // T1: p1(S1) p2(S2) p3(S3) p4(S4) — T2: p5(S1) — diff = 3
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2', 'p3', 'p4']),
      mkTable('t2', 'T2', 10, ['p5']),
    ];
    const players = mkPlayers(5);
    const result = balanceTables(tables, players);
    expect(result.moves.length).toBeGreaterThan(0);
    // First move should be from highest seat (S4 = p4) at T1 to lowest available (S2) at T2
    expect(result.moves[0].fromSeat).toBe(4);
    expect(result.moves[0].toSeat).toBe(2);
    expect(result.moves[0].reason).toBe('balance');
    expect(result.moves[0].timestamp).toBeGreaterThan(0);
  });

  it('balanceTables ensures max diff <= 1 after balancing', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']),
      mkTable('t2', 'T2', 10, ['p7']),
      mkTable('t3', 'T3', 10, ['p8']),
    ];
    const players = mkPlayers(8);
    const result = balanceTables(tables, players);
    const counts = result.tables.filter(t => t.status === 'active').map(t =>
      t.seats.filter(s => s.playerId !== null).length,
    );
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    expect(max - min).toBeLessThanOrEqual(1);
  });

  // --- Seating a single player ---

  it('seatPlayerAtSmallestTable picks table with fewest active, lowest seat', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 5, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 5, ['p4']),
    ];
    const players = mkPlayers(4);
    const result = seatPlayerAtSmallestTable(tables, players, 'p5');
    expect(result).not.toBeNull();
    expect(result!.tableId).toBe('t2');
    expect(result!.seatNumber).toBe(2); // lowest available at T2
  });

  it('seatPlayerAtSmallestTable skips tables with only locked empty seats', () => {
    const t1 = mkTable('t1', 'T1', 2, ['p1']);
    t1.seats[1] = { ...t1.seats[1], locked: true }; // empty but unavailable

    const t2 = mkTable('t2', 'T2', 3, ['p2', 'p3']);
    const tables: Table[] = [t1, t2];
    const players = mkPlayers(3);

    const result = seatPlayerAtSmallestTable(tables, players, 'p4');
    expect(result).not.toBeNull();
    expect(result!.tableId).toBe('t2');
    expect(result!.seatNumber).toBe(3);
  });

  it('seatPlayerAtSmallestTable returns null when all empty seats are locked', () => {
    const t1 = mkTable('t1', 'T1', 2, ['p1']);
    t1.seats[1] = { ...t1.seats[1], locked: true };
    const t2 = mkTable('t2', 'T2', 2, ['p2']);
    t2.seats[1] = { ...t2.seats[1], locked: true };

    const result = seatPlayerAtSmallestTable([t1, t2], mkPlayers(2), 'p3');
    expect(result).toBeNull();
  });

  // --- Dissolution ---

  it('findTableToDissolve finds table at/below threshold', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2', 'p3', 'p4', 'p5']),
      mkTable('t2', 'T2', 10, ['p6', 'p7']), // 2 players <= threshold 3
    ];
    const players = mkPlayers(7);
    const result = findTableToDissolve(tables, players, 3);
    expect(result?.id).toBe('t2');
  });

  it('dissolveTable distributes players to remaining tables', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2', 'p3', 'p4', 'p5']),
      mkTable('t2', 'T2', 10, ['p6', 'p7']),
    ];
    const players = mkPlayers(7);
    const result = dissolveTable(tables, players, 't2');
    // T2 should be dissolved
    const t2 = result.tables.find(t => t.id === 't2');
    expect(t2?.status).toBe('dissolved');
    // Players should be moved to T1
    expect(result.moves.length).toBe(2);
    expect(result.moves[0].reason).toBe('dissolution');
    // T1 should now have 7 players
    const t1 = result.tables.find(t => t.id === 't1');
    expect(t1?.seats.filter(s => s.playerId !== null).length).toBe(7);
  });

  // --- Final Table ---

  it('shouldMergeToFinalTable returns true when players fit', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 9, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 9, ['p4', 'p5']),
    ];
    const players = mkPlayers(5);
    expect(shouldMergeToFinalTable(tables, players)).toBe(true);
  });

  it('shouldMergeToFinalTable returns false when too many players', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 4, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 4, ['p4', 'p5']),
    ];
    const players = mkPlayers(5);
    expect(shouldMergeToFinalTable(tables, players)).toBe(false);
  });

  it('shouldMergeToFinalTable returns false with single table', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2']),
    ];
    const players = mkPlayers(2);
    expect(shouldMergeToFinalTable(tables, players)).toBe(false);
  });

  it('shouldMergeToFinalTable ignores dissolved tables', () => {
    const dissolved = mkTable('t1', 'T1', 10, []);
    dissolved.status = 'dissolved';
    const tables: Table[] = [
      dissolved,
      mkTable('t2', 'T2', 5, ['p1', 'p2', 'p3']),
    ];
    const players = mkPlayers(3);
    // Only 1 active table => false (can't merge to fewer)
    expect(shouldMergeToFinalTable(tables, players)).toBe(false);
  });

  it('mergeToFinalTable seats all active players, others dissolved', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 9, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 9, ['p4', 'p5']),
    ];
    const players: Player[] = [
      ...mkPlayers(4),
      makePlayer({ id: 'p5', name: 'Player 5', status: 'eliminated' }),
    ];
    const result = mergeToFinalTable(tables, players);
    const finalTable = result.tables.find(t => t.status === 'active');
    expect(finalTable).toBeTruthy();
    expect(finalTable!.name).toBe('Final Table');
    const seatedIds = finalTable!.seats.filter(s => s.playerId !== null).map(s => s.playerId);
    expect(seatedIds).toContain('p1');
    expect(seatedIds).toContain('p2');
    expect(seatedIds).toContain('p3');
    expect(seatedIds).toContain('p4');
    expect(seatedIds).not.toContain('p5'); // eliminated
    // T2 should be dissolved
    const t2 = result.tables.find(t => t.id === 't2');
    expect(t2?.status).toBe('dissolved');
  });

  it('mergeToFinalTable moves have reason final-table', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 9, ['p1', 'p2']),
      mkTable('t2', 'T2', 9, ['p3', 'p4']),
    ];
    const players = mkPlayers(4);
    const result = mergeToFinalTable(tables, players);
    expect(result.moves.length).toBeGreaterThan(0);
    expect(result.moves.every(m => m.reason === 'final-table')).toBe(true);
  });

  // --- Guard clauses: unseated / skipped tracking ---

  it('mergeToFinalTable returns unseated players when final table too small', () => {
    // 4 active players but final table only has 2 seats
    const tables: Table[] = [
      mkTable('t1', 'T1', 2, ['p1', 'p2']),
      mkTable('t2', 'T2', 2, ['p3', 'p4']),
    ];
    const players = mkPlayers(4);
    const result = mergeToFinalTable(tables, players);
    // 2 seated, 2 unseated
    expect(result.unseated.length).toBe(2);
    const finalTable = result.tables.find(t => t.status === 'active');
    expect(finalTable!.seats.filter(s => s.playerId !== null).length).toBe(2);
  });

  it('mergeToFinalTable returns empty unseated when all fit', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 9, ['p1', 'p2']),
      mkTable('t2', 'T2', 9, ['p3', 'p4']),
    ];
    const players = mkPlayers(4);
    const result = mergeToFinalTable(tables, players);
    expect(result.unseated).toEqual([]);
  });

  it('dissolveTable returns skipped players when target tables full', () => {
    // T1 has 3 seats, all occupied. T2 has 2 players to dissolve. No room at T1.
    const tables: Table[] = [
      mkTable('t1', 'T1', 3, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 3, ['p4', 'p5']),
    ];
    const players = mkPlayers(5);
    const result = dissolveTable(tables, players, 't2');
    // T1 is full (3/3), so both p4 and p5 should be skipped
    expect(result.skipped.length).toBe(2);
    expect(result.skipped).toContain('p4');
    expect(result.skipped).toContain('p5');
  });

  it('dissolveTable returns empty skipped when all placed', () => {
    const tables: Table[] = [
      mkTable('t1', 'T1', 10, ['p1', 'p2', 'p3']),
      mkTable('t2', 'T2', 10, ['p4', 'p5']),
    ];
    const players = mkPlayers(5);
    const result = dissolveTable(tables, players, 't2');
    expect(result.skipped).toEqual([]);
    expect(result.moves.length).toBe(2);
  });

  it('distributePlayersToTables warns when players cannot be seated', () => {
    // 5 players, 2 tables with 2 seats each = 4 seats max
    const tables: Table[] = [createTable('T1', 2), createTable('T2', 2)];
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = distributePlayersToTables(['p1', 'p2', 'p3', 'p4', 'p5'], tables);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('1 player(s) could not be seated'),
      expect.any(Array),
    );
    // 4 of 5 should be seated
    const seated = result.flatMap(t => t.seats.filter(s => s.playerId !== null));
    expect(seated.length).toBe(4);
    warnSpy.mockRestore();
  });

  it('distributePlayersToTables seats all when capacity sufficient', () => {
    const tables: Table[] = [createTable('T1', 5), createTable('T2', 5)];
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    distributePlayersToTables(['p1', 'p2', 'p3', 'p4'], tables);
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  // --- Dealer ---

  it('advanceTableDealer skips empty seats', () => {
    const table = mkTable('t1', 'T1', 5, ['p1']);
    // Only p1 at seat 1, rest empty. Dealer at seat 1.
    table.dealerSeat = 1;
    const players = mkPlayers(1);
    const result = advanceTableDealer(table, players);
    // Should wrap back to seat 1 (only occupied seat)
    expect(result.dealerSeat).toBe(1);
  });

  it('advanceTableDealer skips eliminated players', () => {
    const table = mkTable('t1', 'T1', 5, ['p1', 'p2', 'p3']);
    table.dealerSeat = 1;
    const players: Player[] = [
      makePlayer({ id: 'p1', name: 'A' }),
      makePlayer({ id: 'p2', name: 'B', status: 'eliminated' }),
      makePlayer({ id: 'p3', name: 'C' }),
    ];
    const result = advanceTableDealer(table, players);
    // Should skip p2 (eliminated) and go to p3 at seat 3
    expect(result.dealerSeat).toBe(3);
  });

  // --- resizeTable ---

  it('resizeTable growing a table adds empty seats', () => {
    const tables = [mkTable('t1', 'T1', 4, ['p1', 'p2'])];
    const result = resizeTable(tables, 't1', 6);
    expect(result.warning).toBeUndefined();
    expect(result.tables[0].maxSeats).toBe(6);
    expect(result.tables[0].seats).toHaveLength(6);
    // Original seats preserved
    expect(result.tables[0].seats[0].playerId).toBe('p1');
    expect(result.tables[0].seats[1].playerId).toBe('p2');
    // New seats are empty
    expect(result.tables[0].seats[4].playerId).toBeNull();
    expect(result.tables[0].seats[4].seatNumber).toBe(5);
    expect(result.tables[0].seats[5].playerId).toBeNull();
    expect(result.tables[0].seats[5].seatNumber).toBe(6);
  });

  it('resizeTable shrinking a table removes empty seats from the end', () => {
    const tables = [mkTable('t1', 'T1', 6, ['p1', 'p2'])];
    // p1 at seat 1, p2 at seat 2, seats 3-6 empty
    const result = resizeTable(tables, 't1', 4);
    expect(result.warning).toBeUndefined();
    expect(result.tables[0].maxSeats).toBe(4);
    expect(result.tables[0].seats).toHaveLength(4);
    expect(result.tables[0].seats[0].playerId).toBe('p1');
    expect(result.tables[0].seats[1].playerId).toBe('p2');
  });

  it('resizeTable cannot shrink past occupied seats', () => {
    const tables = [mkTable('t1', 'T1', 6, ['p1', 'p2', 'p3', 'p4', 'p5'])];
    // p1-p5 at seats 1-5, seat 6 empty — try to shrink to 4
    const result = resizeTable(tables, 't1', 4);
    expect(result.warning).toBe('cannotResize');
    // Tables unchanged
    expect(result.tables[0].maxSeats).toBe(6);
    expect(result.tables[0].seats).toHaveLength(6);
  });

  it('resizeTable cannot shrink past locked seats', () => {
    const tables = [mkTable('t1', 'T1', 6, [])];
    // Lock seat 5
    tables[0].seats[4] = { seatNumber: 5, playerId: null, locked: true };
    const result = resizeTable(tables, 't1', 4);
    expect(result.warning).toBe('cannotResize');
    expect(result.tables[0].maxSeats).toBe(6);
    expect(result.tables[0].seats).toHaveLength(6);
  });

  // --- Backward compatibility ---

  it('parseConfigObject migrates old Table format (playerIds[]) to new (seats[])', () => {
    const raw = {
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      tables: [
        { id: 't1', name: 'Table 1', seats: 10, playerIds: ['a', 'b'] },
      ],
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config).not.toBeNull();
    expect(config!.tables).toHaveLength(1);
    expect(config!.tables![0].name).toBe('Table 1');
    expect(config!.tables![0].maxSeats).toBe(10);
    expect(config!.tables![0].seats).toHaveLength(10);
    expect(config!.tables![0].seats[0].playerId).toBe('a');
    expect(config!.tables![0].seats[1].playerId).toBe('b');
    expect(config!.tables![0].seats[2].playerId).toBeNull();
    expect(config!.tables![0].status).toBe('active');
  });

  it('parseConfigObject parses multiTable config with defaults', () => {
    const raw = {
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
      multiTable: { enabled: true, seatsPerTable: 8 },
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config!.multiTable).toBeDefined();
    expect(config!.multiTable!.enabled).toBe(true);
    expect(config!.multiTable!.seatsPerTable).toBe(8);
    expect(config!.multiTable!.dissolveThreshold).toBe(3); // default
    expect(config!.multiTable!.autoBalanceOnElimination).toBe(true); // default
  });

  it('parseConfigObject returns undefined tables when field is missing', () => {
    const raw = {
      name: 'Test',
      levels: [{ id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 }],
    };
    const config = parseConfigObject(raw as Record<string, unknown>);
    expect(config).not.toBeNull();
    expect(config!.tables).toBeUndefined();
    expect(config!.multiTable).toBeUndefined();
  });
});

// ===================== Seat Locking =====================

describe('toggleSeatLock', () => {
  it('locks an empty seat and unlocks it again', () => {
    const tables: Table[] = [createTable('T1', 6)];
    const id = tables[0].id;
    const locked = toggleSeatLock(tables, id, 1);
    expect(locked[0].seats[0].locked).toBe(true);
    const unlocked = toggleSeatLock(locked, id, 1);
    expect(unlocked[0].seats[0].locked).toBe(false);
  });

  it('does not lock an occupied seat', () => {
    const tables: Table[] = [createTable('T1', 6)];
    const id = tables[0].id;
    tables[0].seats[0].playerId = 'p1';
    const result = toggleSeatLock(tables, id, 1);
    expect(result[0].seats[0].locked).toBeUndefined();
  });

  it('distributePlayersToTables skips locked seats', () => {
    const tables: Table[] = [createTable('T1', 4), createTable('T2', 4)];
    const t1Id = tables[0].id;
    // Lock seats 1 and 2 at T1
    tables[0].seats[0].locked = true;
    tables[0].seats[1].locked = true;
    const ids = ['a', 'b', 'c', 'd'];
    const result = distributePlayersToTables(ids, tables);
    // T1 seat 1+2 locked → first player at T1 goes to seat 3
    const t1 = result.find(t => t.id === t1Id)!;
    expect(t1.seats[0].playerId).toBeNull(); // locked, empty
    expect(t1.seats[1].playerId).toBeNull(); // locked, empty
    expect(t1.seats[2].playerId).not.toBeNull(); // first player assigned here
  });
});

// ===========================================================================
// tables edge cases
// ===========================================================================

describe('tables edge cases — dissolve & distribute', () => {
  it('dissolveTable with nonexistent tableId returns unchanged tables', () => {
    const table = { id: 't1', name: 'Table 1', seats: [{ seatNumber: 1, playerId: 'p1', locked: false }], maxSeats: 6, status: 'active' as const, dealerSeat: 1 };
    const players = [{ id: 'p1', name: 'A', status: 'active' as const, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0 }];
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = dissolveTable([table], 'nonexistent', players);
    expect(result.moves).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('distributePlayersToTables with all dissolved tables leaves players unplaced', () => {
    const seats = Array.from({ length: 6 }, (_, i) => ({ seatNumber: i + 1, playerId: null, locked: false }));
    const table = { id: 't1', name: 'Table 1', seats, maxSeats: 6, status: 'dissolved' as const, dealerSeat: 1 };
    const result = distributePlayersToTables(['p1'], [table]);
    const seated = result.flatMap(t => t.seats.filter(s => s.playerId !== null));
    expect(seated).toHaveLength(0);
  });
});
