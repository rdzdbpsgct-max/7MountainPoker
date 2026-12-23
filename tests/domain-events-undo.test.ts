import { describe, it, expect } from 'vitest';
import { createEvent, filterEventsByType, formatEventAsText, UndoStack, createUndoSnapshot } from '../src/domain/logic';
import type { Player, Table } from '../src/domain/types';

// ---------------------------------------------------------------------------
// Undo Stack
// ---------------------------------------------------------------------------
describe('UndoStack', () => {
  const makeSnapshot = (action: string) =>
    createUndoSnapshot(action, [{ id: '1', name: 'Alice', status: 'active', rebuys: 0, addOn: false, seatIndex: 0, placement: null, knockouts: 0 }], undefined, [], 0);

  it('starts empty', () => {
    const stack = new UndoStack();
    expect(stack.canUndo).toBe(false);
    expect(stack.canRedo).toBe(false);
    expect(stack.undoCount).toBe(0);
  });

  it('push adds entry and clears redo', () => {
    let stack = new UndoStack();
    stack = stack.push(makeSnapshot('eliminate'));
    expect(stack.canUndo).toBe(true);
    expect(stack.undoCount).toBe(1);
    expect(stack.undoLabel).toBe('eliminate');
  });

  it('undo restores previous state', () => {
    let stack = new UndoStack();
    const before = makeSnapshot('eliminate');
    stack = stack.push(before);
    const current = makeSnapshot('current');
    const result = stack.undo(current);
    expect(result).not.toBeNull();
    const [newStack, restored] = result!;
    expect(restored.actionKey).toBe('eliminate');
    expect(newStack.canUndo).toBe(false);
    expect(newStack.canRedo).toBe(true);
  });

  it('redo restores undone state', () => {
    let stack = new UndoStack();
    stack = stack.push(makeSnapshot('eliminate'));
    const current = makeSnapshot('current');
    const [afterUndo] = stack.undo(current)!;
    const redoCurrent = makeSnapshot('after-undo');
    const result = afterUndo.redo(redoCurrent);
    expect(result).not.toBeNull();
    const [afterRedo, restored] = result!;
    expect(restored.actionKey).toBe('current');
    expect(afterRedo.canUndo).toBe(true);
    expect(afterRedo.canRedo).toBe(false);
  });

  it('push clears redo stack', () => {
    let stack = new UndoStack();
    stack = stack.push(makeSnapshot('a'));
    const [afterUndo] = stack.undo(makeSnapshot('b'))!;
    expect(afterUndo.canRedo).toBe(true);
    const afterPush = afterUndo.push(makeSnapshot('c'));
    expect(afterPush.canRedo).toBe(false);
  });

  it('respects max depth (30)', () => {
    let stack = new UndoStack();
    for (let i = 0; i < 35; i++) {
      stack = stack.push(makeSnapshot(`action-${i}`));
    }
    expect(stack.undoCount).toBe(30);
  });

  it('clear resets everything', () => {
    let stack = new UndoStack();
    stack = stack.push(makeSnapshot('a'));
    stack = stack.push(makeSnapshot('b'));
    const cleared = stack.clear();
    expect(cleared.canUndo).toBe(false);
    expect(cleared.canRedo).toBe(false);
  });

  it('undo returns null when empty', () => {
    const stack = new UndoStack();
    expect(stack.undo(makeSnapshot('x'))).toBeNull();
  });

  it('redo returns null when empty', () => {
    const stack = new UndoStack();
    expect(stack.redo(makeSnapshot('x'))).toBeNull();
  });

  it('snapshot captures tables state for undo', () => {
    const players: Player[] = [
      { id: '1', name: 'Alice', status: 'active', rebuys: 0, addOn: false, seatIndex: 0, placement: null, knockouts: 0 },
      { id: '2', name: 'Bob', status: 'active', rebuys: 0, addOn: false, seatIndex: 1, placement: null, knockouts: 0 },
    ];
    const tables: Table[] = [
      { id: 't1', name: 'Table 1', seats: [{ seatNumber: 1, playerId: '1' }, { seatNumber: 2, playerId: null }], maxSeats: 6, status: 'active', dealerSeat: 1 },
      { id: 't2', name: 'Table 2', seats: [{ seatNumber: 1, playerId: '2' }, { seatNumber: 2, playerId: null }], maxSeats: 6, status: 'active', dealerSeat: 1 },
    ];
    const snapshot = createUndoSnapshot('eliminate', players, tables, [], 0);
    expect(snapshot.tables).toHaveLength(2);
    expect(snapshot.tables![0]!.id).toBe('t1');
    expect(snapshot.tables![1]!.id).toBe('t2');
  });

  it('undo restores tables after dissolution', () => {
    const tablesBefore: Table[] = [
      { id: 't1', name: 'Table 1', seats: [{ seatNumber: 1, playerId: '1' }, { seatNumber: 2, playerId: '2' }], maxSeats: 6, status: 'active', dealerSeat: 1 },
      { id: 't2', name: 'Table 2', seats: [{ seatNumber: 1, playerId: '3' }], maxSeats: 6, status: 'active', dealerSeat: 1 },
    ];
    const players = [
      { id: '1', name: 'A', status: 'active' as const, rebuys: 0, addOn: false, seatIndex: 0, placement: null, knockouts: 0 },
      { id: '2', name: 'B', status: 'active' as const, rebuys: 0, addOn: false, seatIndex: 1, placement: null, knockouts: 0 },
      { id: '3', name: 'C', status: 'active' as const, rebuys: 0, addOn: false, seatIndex: 0, placement: null, knockouts: 0 },
    ];

    const beforeSnapshot = createUndoSnapshot('eliminate', players, tablesBefore, [], 0);
    let stack = new UndoStack();
    stack = stack.push(beforeSnapshot);

    const tablesAfter: Table[] = [
      { id: 't1', name: 'Table 1', seats: [{ seatNumber: 1, playerId: '1' }, { seatNumber: 2, playerId: '2' }, { seatNumber: 3, playerId: '3' }], maxSeats: 6, status: 'active', dealerSeat: 1 },
      { id: 't2', name: 'Table 2', seats: [], maxSeats: 6, status: 'dissolved', dealerSeat: 1 },
    ];
    const currentSnapshot = createUndoSnapshot('current', players, tablesAfter, [], 0);

    const result = stack.undo(currentSnapshot);
    expect(result).not.toBeNull();
    const [, restored] = result!;
    expect(restored.tables).toHaveLength(2);
    expect(restored.tables![0]!.status).toBe('active');
    expect(restored.tables![1]!.status).toBe('active');
    expect(restored.tables![1]!.seats[0]!.playerId).toBe('3');
  });

  it('snapshot deep-clones tables (mutations do not affect snapshot)', () => {
    const tables: Table[] = [
      { id: 't1', name: 'Table 1', seats: [{ seatNumber: 1, playerId: '1' }], maxSeats: 6, status: 'active', dealerSeat: 1 },
    ];
    const snapshot = createUndoSnapshot('test', [], tables, [], 0);

    tables[0]!.status = 'dissolved';
    tables[0]!.seats[0]!.playerId = 'changed';

    expect(snapshot.tables![0]!.status).toBe('active');
    expect(snapshot.tables![0]!.seats[0]!.playerId).toBe('1');
  });

  it('should provide action label from undoLabel', () => {
    const stack = new UndoStack();
    const snapshot = createUndoSnapshot('game.undo.elimination', [], undefined, [], 0);
    const pushed = stack.push(snapshot);
    expect(pushed.undoLabel).toBe('game.undo.elimination');
  });
});

// ---------------------------------------------------------------------------
// formatEventAsText with i18n
// ---------------------------------------------------------------------------

describe('formatEventAsText with i18n', () => {
  const mockT = (key: string, params?: Record<string, unknown>) => {
    const translations: Record<string, string> = {
      'event.playerEliminated': '❌ {name} ausgeschieden{eliminator}{placement}',
      'event.by': 'von',
      'event.place': 'Platz',
      'event.rebuyTaken': '🔄 {name} Rebuy',
      'event.addonTaken': '➕ {name} Add-On',
      'event.levelStart': '▶ Level {level} gestartet',
      'event.timerPaused': '⏸ Timer pausiert',
      'event.timerResumed': '▶ Timer fortgesetzt',
      'event.breakExtended': '☕ Pause verlängert (+{seconds}s)',
      'event.breakSkipped': '⏭ Pause übersprungen',
      'event.tournamentStarted': '🃏 Turnier gestartet',
      'event.tournamentFinished': '🏆 Turnier beendet',
      'event.playerReinstated': '↩ {name} zurück im Turnier',
      'event.lateRegistration': '📝 {name} nachgemeldet',
      'event.reEntry': '🔁 {name} Re-Entry',
      'event.dealerAdvanced': '🎯 Dealer weitergerückt',
      'event.tableMove': '🔀 {name} Tischwechsel',
      'event.tableDissolved': '🚫 Tisch {table} aufgelöst',
      'event.callTheClockStarted': '⏱ Call the Clock gestartet',
      'event.callTheClockExpired': '⏱ Call the Clock abgelaufen',
      'event.levelSkipForward': '⏩ Level vorgesprungen',
      'event.levelSkipBackward': '⏪ Level zurückgesprungen',
    };
    let text = translations[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(`{${k}}`, String(v));
      }
    }
    return text;
  };

  it('formats elimination with i18n', () => {
    const event = createEvent('player_eliminated', 0, { playerId: 'p1', placement: 3 });
    const result = formatEventAsText(event, { p1: 'Alice' }, mockT as never);
    expect(result).toContain('Alice');
    expect(result).toContain('❌');
  });

  it('formats elimination with eliminator using i18n', () => {
    const event = createEvent('player_eliminated', 0, { playerId: 'p1', eliminatorId: 'p2', placement: 2 });
    const result = formatEventAsText(event, { p1: 'Alice', p2: 'Bob' }, mockT as never);
    expect(result).toContain('Alice');
    expect(result).toContain('Bob');
  });

  it('formats rebuy_taken with i18n', () => {
    const event = createEvent('rebuy_taken', 2, { playerId: 'p1' });
    const result = formatEventAsText(event, { p1: 'Alice' }, mockT as never);
    expect(result).toContain('Alice');
    expect(result).toContain('🔄');
  });

  it('formats break_skipped with i18n', () => {
    const event = createEvent('break_skipped', 5, {});
    const result = formatEventAsText(event, {}, mockT as never);
    expect(result).toContain('⏭');
  });

  it('formats break_extended with i18n', () => {
    const event = createEvent('break_extended', 5, { seconds: 300 });
    const result = formatEventAsText(event, {}, mockT as never);
    expect(result).toContain('300');
    expect(result).toContain('☕');
  });

  it('backwards compatible: formats without t function (German hardcoded)', () => {
    const event = createEvent('player_eliminated', 0, { playerId: 'p1', placement: 3 });
    const result = formatEventAsText(event, { p1: 'Alice' });
    expect(result).toContain('Alice');
    expect(result).toContain('❌');
  });
});

// ---------------------------------------------------------------------------
// Tournament Event Log integration
// ---------------------------------------------------------------------------

describe('Tournament Event Log integration', () => {
  it('createEvent generates unique IDs', () => {
    const e1 = createEvent('tournament_started', 0, {});
    const e2 = createEvent('level_start', 1, {});
    expect(e1.id).not.toBe(e2.id);
  });

  it('createEvent sets timestamp and levelIndex', () => {
    const before = Date.now();
    const event = createEvent('rebuy_taken', 3, { playerId: 'p1' });
    const after = Date.now();
    expect(event.timestamp).toBeGreaterThanOrEqual(before);
    expect(event.timestamp).toBeLessThanOrEqual(after);
    expect(event.levelIndex).toBe(3);
    expect(event.type).toBe('rebuy_taken');
    expect(event.data.playerId).toBe('p1');
  });

  it('filterEventsByType returns matching events', () => {
    const events = [
      createEvent('tournament_started', 0, {}),
      createEvent('player_eliminated', 2, { playerId: 'p1' }),
      createEvent('rebuy_taken', 3, { playerId: 'p2' }),
      createEvent('player_eliminated', 4, { playerId: 'p3' }),
    ];
    const eliminations = filterEventsByType(events, 'player_eliminated');
    expect(eliminations).toHaveLength(2);
    expect(eliminations.every(e => e.type === 'player_eliminated')).toBe(true);
  });

  it('filterEventsByType returns empty for no matches', () => {
    const events = [
      createEvent('tournament_started', 0, {}),
      createEvent('level_start', 1, {}),
    ];
    expect(filterEventsByType(events, 'player_eliminated')).toHaveLength(0);
  });

  it('formatEventAsText handles break_skipped event', () => {
    const event = createEvent('break_skipped', 5, {});
    const text = formatEventAsText(event, {});
    expect(text).toContain('⏭');
  });
});
