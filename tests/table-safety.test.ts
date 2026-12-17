import { describe, expect, it } from 'vitest';
import {
  availableSeatCount, balanceTables, createTable, defaultPlayers, dissolveTable, distributePlayersToTables,
  findTableToDissolve, getTablePlayerIds, mergeToFinalTable, shouldMergeToFinalTable, tableCapacity,
} from '../src/domain/logic';
import type { Player, Table } from '../src/domain/types';

function seatedTable(size: number, players: Player[]): Table {
  const table = createTable('Table', size);
  players.forEach((player, index) => { table.seats[index]!.playerId = player.id; });
  return table;
}

const seated = (tables: Table[]) => tables.flatMap(getTablePlayerIds).sort();
const roster = (players: Player[]) => players.map(p => p.id).sort();

describe('Table safety', () => {
  it('reserves an occupied lock through a redraw and skips empty locks', () => {
    const players = defaultPlayers(3);
    const table = seatedTable(4, players.slice(0, 1));
    table.seats[0]!.locked = true;
    table.seats[1]!.locked = true;
    expect(tableCapacity(table)).toBe(3);
    expect(availableSeatCount(table)).toBe(2);
    const result = distributePlayersToTables(roster(players), [table]);
    expect(result[0]!.seats[0]!.playerId).toBe(players[0]!.id);
    expect(result[0]!.seats[1]!.playerId).toBeNull();
    expect(seated(result)).toEqual(roster(players));
  });

  it('keeps seven players at two six-seat tables even below the dissolution threshold', () => {
    const players = defaultPlayers(7);
    const tables = [seatedTable(6, players.slice(0, 3)), seatedTable(6, players.slice(3))];
    expect(findTableToDissolve(tables, players, 3)).toBeNull();
    const result = dissolveTable(tables, players, tables[0]!.id);
    expect(result.tables).toBe(tables);
    expect(result.moves).toHaveLength(0);
    expect(result.skipped).toHaveLength(3);
    expect(shouldMergeToFinalTable(tables, players)).toBe(false);
    expect(mergeToFinalTable(tables, players).tables).toBe(tables);
  });

  it('skips a full destination and moves everybody to available seats', () => {
    const players = defaultPlayers(7);
    const tables = [seatedTable(3, players.slice(0, 3)), seatedTable(4, players.slice(3, 5)), seatedTable(5, players.slice(5))];
    const result = dissolveTable(tables, players, tables[2]!.id);
    expect(result.moves.map(move => move.toTableId)).toEqual([tables[1]!.id, tables[1]!.id]);
    expect(seated(result.tables)).toEqual(roster(players));
    expect(result.tables[2]!.status).toBe('dissolved');
  });

  it('selects a large enough final table and preserves both kinds of locked seats', () => {
    const players = defaultPlayers(5);
    const tables = [seatedTable(3, players.slice(0, 2)), seatedTable(6, players.slice(2))];
    tables[1]!.seats[1]!.locked = true;
    tables[1]!.seats[3]!.locked = true;
    expect(shouldMergeToFinalTable(tables, players)).toBe(true);
    const result = mergeToFinalTable(tables, players, { redraw: true, random: () => 0 });
    expect(result.tables[1]!.seats[1]!.playerId).toBe(players[3]!.id);
    expect(result.tables[1]!.seats[3]!.playerId).toBeNull();
    expect(result.tables[0]!.status).toBe('dissolved');
    expect(seated(result.tables)).toEqual(roster(players));
    expect(result.unseated).toHaveLength(0);
  });

  it('keeps both tables intact if a seat lock prevents the final table', () => {
    const players = defaultPlayers(5);
    const tables = [seatedTable(3, players.slice(0, 2)), seatedTable(5, players.slice(2))];
    tables[1]!.seats[3]!.locked = true;
    expect(shouldMergeToFinalTable(tables, players)).toBe(false);
    expect(findTableToDissolve(tables, players, 3)).toBeNull();
    expect(mergeToFinalTable(tables, players).tables).toBe(tables);
  });

  it('balances around blocked targets without moving a locked player', () => {
    const players = defaultPlayers(8);
    const tables = [seatedTable(6, players.slice(0, 5)), seatedTable(6, players.slice(5, 7)), seatedTable(1, players.slice(7))];
    tables[0]!.seats[4]!.locked = true;
    const result = balanceTables(tables, players);
    expect(result.moves).toHaveLength(1);
    expect(result.tables[0]!.seats[4]!.playerId).toBe(players[4]!.id);
    expect(result.moves[0]!.toTableId).toBe(tables[1]!.id);
    expect(seated(result.tables)).toEqual(roster(players));
  });
});

it('keeps existing final seats without redraw and reports the previous table name on a redraw', () => {
  const players = defaultPlayers(2);
  const a = createTable('North', 4);
  const b = createTable('South', 4);
  a.seats[1]!.playerId = players[0]!.id;
  a.seats[2]!.locked = true;
  b.seats[0]!.playerId = players[1]!.id;
  const kept = mergeToFinalTable([a, b], players, { redraw: false });
  expect(kept.tables[0]!.seats[1]!.playerId).toBe(players[0]!.id);
  expect(kept.moves).toHaveLength(1);
  expect(kept.moves[0]).toMatchObject({ fromTableName: 'South', fromSeat: 1, toSeat: 1 });
  const drawn = mergeToFinalTable([a, b], players, { redraw: true, random: () => 0.9 });
  expect(drawn.moves).toHaveLength(2);
  expect(drawn.moves[0]).toMatchObject({ fromTableName: 'North', fromSeat: 2, toSeat: 1 });
  expect(drawn.tables[0]!.seats[2]!.playerId).toBeNull();
});
