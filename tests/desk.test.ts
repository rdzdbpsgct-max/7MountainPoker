import { collectStartIssues } from '../src/domain/startValidation';
import {
  prepareField, releaseHand, resetSeatChecks, decodeTemplate7mpx,
  createFullBackup, parseFullBackup, removePlayerFromTable, reEnterPlayer, seatPlayerAtSmallestTable,
  admission, book, booking, buildTournamentResult, computeEntryPaymentCents, computeSettlement,
  createTable, defaultConfig, defaultPlayers, defaultSettings, distributePlayersToTables, encodeResult7mpx,
  encodeTemplate7mpx, freeSeats, freshTournament, journalCash, loadCheckpoint, markPaid, parseCents,
  planTables, readyForNextHand, recordPrize, register, reversal, saveCheckpoint, startDesk, validDesk,
} from '../src/domain/logic';
import type { TournamentConfig } from '../src/domain/types';

function game(count = 3): TournamentConfig {
  return { ...defaultConfig(), players: defaultPlayers(count), desk: startDesk('round', []),
    lateRegistration: { enabled: true, levelLimit: 2 } };
}

function recover(config: TournamentConfig) {
  saveCheckpoint({ version: 1, tournamentId: 'round', config, settings: defaultSettings(),
    timer: { currentLevelIndex: 0, remainingSeconds: 100, wasRunning: false }, savedAt: new Date().toISOString() });
  return loadCheckpoint()?.config;
}

describe('private director journal', () => {
  it('accepts cents with either decimal separator and rejects rounded or negative input', () => {
    expect(['1', '1.2', '1,03', '0', '-1', '0.015', 'Infinity', '1e5'].map(parseCents))
      .toEqual([100, 120, 103, 0, undefined, undefined, undefined, undefined]);
  });

  it('restores partial payments and a reversal exactly once', () => {
    const start = game();
    const row = booking('deposit', 600, 'cash', start.players[0]);
    const partial = book(start, row);
    expect(book(partial, row)).toBe(partial);
    expect(book(partial, booking('deposit', 401, 'cash', start.players[0]))).toBe(partial);
    const rest = booking('deposit', 400, 'digital', start.players[0]);
    const paid = book(partial, rest);
    const cancel = reversal(paid.desk!, rest.id)!;
    const saved = recover(book(paid, cancel))!;
    expect(computeEntryPaymentCents(saved.players[0]!, saved).open).toBe(400);
    expect(journalCash(saved.desk!)).toBe(600);
    expect(book(saved, cancel)).toBe(saved);
    expect(reversal(saved.desk!, rest.id)).toBeNull();
    expect(freshTournament(saved).desk).toBeUndefined();
  });

  it('distinguishes cash float, digital, refunds and unknown legacy methods', () => {
    const start = game();
    start.players[0]!.paidAmount = 5;
    start.desk = startDesk('round', start.players);
    const opened = book(start, booking('float', 2000, 'cash'));
    expect(book(opened, booking('float', 100, 'cash'))).toBe(opened);
    const paid = markPaid(opened, start.players[0]!.id);
    const refunded = book(paid, booking('refund', 100, 'cash', start.players[0]));
    expect(journalCash(refunded.desk!)).toBe(2400);
    expect(refunded.players[0]!.paidAmount).toBe(9);
    expect(book(refunded, booking('refund', 901, 'cash', start.players[0]))).toBe(refunded);
  });

  it('rejects invalid checkpoint references, methods and corrupted totals', () => {
    const start = game();
    const paid = markPaid(start, start.players[0]!.id);
    const d = paid.desk!;
    expect(validDesk(d, 'other')).toBe(false);
    expect(validDesk({ ...d, rows: [...d.rows, ...d.rows] }, 'round')).toBe(false);
    expect(validDesk({ ...d, rows: [{ ...d.rows[0], method: 'unknown' }] }, 'round')).toBe(false);
    expect(recover({ ...paid, players: start.players })).toBeUndefined();
    expect(recover({ ...paid, players: paid.players.slice(1) })).toBeUndefined();
  });

  it('removes private data from templates and results while retaining it locally', () => {
    const start = game();
    const g = register(markPaid(start, start.players[0]!.id), ['PrivateRegistration'], 'waiting');
    g.desk!.notes = [{ id: 'secret', at: 1, text: 'PrivateRuling' }];
    const result = buildTournamentResult(g, 50, 1);
    expect(result.desk?.notes?.length).toBe(1);
    expect(result.desk?.queue).toEqual([]);
    expect(result.configSnapshot?.desk).toBeUndefined();
    for (const json of [encodeResult7mpx(result), encodeResult7mpx(result, { forQR: true }), encodeTemplate7mpx(g)]) {
      expect(json).not.toMatch(/paidAmount|entryPayments|ledgerId|PrivateRuling|PrivateRegistration|"desk"/);
    }
  });

  it('credits prize payments once without changing the economic result', () => {
    const start = game();
    const g = start.players.reduce((c, p) => markPaid(c, p.id), start);
    const result = buildTournamentResult(g, 10, 1);
    const p = result.players[0]!;
    const row = { ...booking('deposit', 1, 'cash'), kind: 'prize' as const, amount: -Math.round(p.payout * 100), name: p.name, person: p.ledgerId! };
    expect(row.amount).toBeLessThan(0);
    const next = recordPrize(result, row);
    expect(next).not.toBe(result);
    expect(next.players).toBe(result.players);
    expect(computeSettlement(next).balances[0]!.net).toBe(0);
    expect(recordPrize(next, row)).toBe(next);
    expect(recordPrize(next, { ...row, id: 'again' })).toBe(next);
    expect(computeSettlement(recordPrize(next, reversal(next.desk!, row.id)!))).toEqual(computeSettlement(result));
  });
});

describe('registration and seating', () => {
  it('keeps number 21 off the books until a seat becomes available', () => {
    const g = register(game(20), ['Alex', 'alex'], 'waiting');
    const id = g.desk!.queue[0]!.id;
    expect(g.desk!.queue).toHaveLength(1);
    expect(freeSeats(g)).toBe(0);
    expect(admission(g, id, 0, true)).toBe(g);
    expect(g.desk!.rows).toHaveLength(0);
    g.players[0]!.status = 'eliminated';
    g.players[0]!.placement = 20;
    const next = admission(g, id, 0, true);
    expect(next.desk!.rows).toHaveLength(1);
    expect(next.desk!.queue).toHaveLength(0);
    expect(next.players[20]!.paidAmount).toBe(10);
    expect(admission(next, id, 0, true)).toBe(next);
    expect(recover(next)?.players).toHaveLength(21);
  });

  it('respects registration status and the level limit', () => {
    const g = register(game(), ['New'], 'registered');
    const q = g.desk!.queue[0]!;
    expect(admission(g, q.id, 0, true)).toBe(g);
    q.status = 'present';
    expect(admission(g, q.id, 20, true)).toBe(g);
    expect(admission(g, q.id, 0, false).desk!.rows).toHaveLength(0);
  });

  it('preserves exactly one occupied seat per active ID or refuses the entire draw across 1000 layouts', () => {
    let seed = 711;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    let accepted = 0;
    for (let i = 0; i < 1000; i++) {
      const capacity = 4 + Math.floor(random() * 7);
      const n = 2 + Math.floor(random() * 5);
      const g = game(n + Math.floor(random() * (capacity - 1) * n));
      const ids = g.players.map(p => p.id);
      const tables = Array.from({ length: n }, (_, j) => createTable('T' + j, capacity));
      g.tables = distributePlayersToTables(ids, tables);
      const before = JSON.stringify(g.tables);
      const preview = planTables(g, i % 2 ? tables[0]!.id : undefined, random);
      expect(JSON.stringify(g.tables)).toBe(before);
      if (!preview) continue;
      accepted++;
      const occupied = preview.tables.flatMap(table => table.seats.map(s => s.playerId).filter(Boolean));
      expect(occupied.sort()).toEqual(ids.sort());
    }
    expect(accepted).toBeGreaterThan(100);
  });

  it('restores the one unfinished table in a three-table hand', () => {
    const g = game(12);
    g.tables = distributePlayersToTables(g.players.map(p => p.id), ['A','B','C'].map(n => createTable(n, 6)));
    g.desk!.hand = { round: 7, ready: g.tables.slice(0, 2).map(t => t.id) };
    const next = recover(g)!;
    expect(readyForNextHand(next)).toBe(false);
    next.desk!.hand!.ready.push(next.tables![2]!.id);
    expect(readyForNextHand(next)).toBe(true);
  });
});

it('clears mixed payments with links to the original methods', () => {
  const g = game();
  const p = g.players[0]!;
  const partial = book(g, booking('deposit', 600, 'digital', p));
  const paid = markPaid(partial, p.id);
  expect(journalCash(paid.desk!)).toBe(400);
  const cleared = markPaid(paid, p.id);
  expect(journalCash(cleared.desk!)).toBe(0);
  expect(cleared.desk!.rows.map(r => r.method)).toEqual(['digital','cash','cash','digital']);
  expect(recover(cleared)?.players[0]?.paidAmount).toBe(0);
});

it('rejects stale receipt references in a complete backup', () => {
  const g = game();
  const paid = markPaid(g, g.players[0]!.id);
  const result = buildTournamentResult(paid, 100, 1);
  const backup = createFullBackup('7.11.0');
  backup.stores.checkpoint = null;
  backup.stores.history = [result];
  expect(parseFullBackup(JSON.stringify(backup))).not.toBeNull();
  result.desk!.rows[0]!.entry = 'missing';
  expect(parseFullBackup(JSON.stringify(backup))).toBeNull();
});

it('rehearses six tables of eight, four re-entries, a replacement, two restarts, final table and cash reconciliation', () => {
  let g = game(48);
  g.tables = distributePlayersToTables(g.players.map(p => p.id), Array.from({ length: 6 }, (_, i) => createTable('T' + i, 8)));
  g = g.players.reduce((c, p) => markPaid(c, p.id), g);
  g = register(g, ['Guest'], 'waiting');
  const eliminate = (id: string) => {
    const placement = g.players.filter(p => p.status === 'active').length;
    g = { ...g, tables: removePlayerFromTable(g.tables!, id), players: g.players.map(p =>
      p.id === id ? { ...p, status: 'eliminated', placement } : p) };
  };
  for (let i = 0; i < 4; i++) {
    const id = g.players[i]!.id;
    eliminate(id);
    const players = reEnterPlayer(g.players, id);
    const entry = players[players.length - 1]!.id;
    const tables = seatPlayerAtSmallestTable(g.tables!, players, entry)!.tables;
    g = markPaid({ ...g, players, tables }, entry);
  }
  g = recover(g)!;
  eliminate(g.players[4]!.id);
  g = admission(g, g.desk!.queue[0]!.id, 0, true);
  expect(g.players).toHaveLength(53);
  expect(journalCash(g.desk!)).toBe(53000);
  for (const p of g.players.filter(p => p.status === 'active').slice(0, 40)) eliminate(p.id);
  const preview = planTables(g, undefined, () => 0.5)!;
  g = recover({ ...g, tables: preview.tables })!;
  expect(g.tables!.filter(t => t.status === 'active')).toHaveLength(1);
  const backup = createFullBackup('7.11.0');
  const copy = parseFullBackup(JSON.stringify(backup));
  expect(copy?.stores.checkpoint).toEqual(JSON.parse(JSON.stringify(backup.stores.checkpoint)));
  for (const p of g.players.filter(p => p.status === 'active').slice(0, 7)) eliminate(p.id);
  const result = buildTournamentResult(g, 2400, 8);
  expect(result.players).toHaveLength(49);
  expect(computeSettlement(result).payments).toEqual({ paid: 530, open: 0 });
  expect(result.prizePool).toBe(530);
  backup.stores.checkpoint = null;
  backup.stores.history = [result];
  expect(parseFullBackup(JSON.stringify(backup))).not.toBeNull();
});

describe('large fields and rule exceptions', () => {
  it.each([21, 48, 96])('builds a complete balanced draw for %i people', count => {
    const g = game(count);
    g.fieldLimit = count > 48 ? 96 : 48;
    const plan = prepareField(g);
    expect(prepareField(plan)).toBe(plan);
    const started = freshTournament(plan);
    expect(started.tables).toHaveLength(Math.ceil(count / 8));
    const seated = started.tables!.flatMap(table => table.seats.map(s => s.playerId).filter(Boolean));
    expect(seated.sort()).toEqual(g.players.map(p => p.id).sort());
    expect(started.tables!.every(table => table.seats.length === 8 && table.dealerSeat !== null)).toBe(true);
    expect(recover({ ...started, desk: startDesk('round', []) })?.tables).toEqual(started.tables);
    const decoded = decodeTemplate7mpx(encodeTemplate7mpx(started));
    expect(decoded?.players).toHaveLength(count);
    expect(decoded?.fieldLimit).toBe(g.fieldLimit);
  });

  it('refuses excessive fields without losing historical entries on a restore', () => {
    const g = game(97);
    g.fieldLimit = 96;
    expect(collectStartIssues(g, key => key).map(issue => issue.message)).toContain('desk.overLimit');
    expect(recover(g)).toBeUndefined();
    expect(decodeTemplate7mpx(encodeTemplate7mpx(g))).toBeNull();
    g.players[0]!.status = 'eliminated';
    g.players[0]!.placement = 97;
    expect(recover(g)?.players).toHaveLength(97);
  });

  it('limits late registration even with unused physical seats', () => {
    const g = register(game(48), ['Extra'], 'present');
    g.fieldLimit = 48;
    g.tables = distributePlayersToTables(g.players.map(p => p.id), Array.from({ length: 7 }, (_, i) => createTable('T' + i, 8)));
    const id = g.desk!.queue[0]!.id;
    expect(freeSeats(g)).toBe(0);
    expect(admission(g, id, 0, true)).toBe(g);
    g.fieldLimit = 96;
    expect(freeSeats(g)).toBe(8);
    expect(admission(g, id, 0, true).players).toHaveLength(49);
  });

  it('requires a reason to release pending tables and resets seat checks after a move', () => {
    const g = game(24);
    g.tables = freshTournament(prepareField(g)).tables;
    g.desk!.hand = { round: 5, ready: g.tables!.slice(0, 2).map(t => t.id) };
    g.desk!.chipsChecked = [-1, -2, 100];
    expect(readyForNextHand(g)).toBe(false);
    expect(releaseHand(g, ' ', 'Exception')).toBe(g);
    const next = releaseHand(g, 'Floor decision', 'Exception');
    expect(readyForNextHand(next)).toBe(true);
    expect(releaseHand(next, 'Repeat', 'Exception')).toBe(next);
    expect(recover(next)?.desk?.notes?.[0]?.text).toContain(g.tables![2]!.name);
    expect(encodeTemplate7mpx(next)).not.toContain('Floor decision');
    expect(resetSeatChecks(next.desk)?.chipsChecked).toEqual([100]);
    expect(resetSeatChecks(next.desk)?.hand?.ready).toEqual([]);
  });
});
