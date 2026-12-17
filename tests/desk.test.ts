import { t } from '../src/i18n/translations';
import { createSeries, eveningRecap, exportSeriesToJSON, exportTournamentResult } from '../src/domain/logic';
import { collectStartIssues } from '../src/domain/startValidation';
import {
  getCached, initStorage, resetStorage, saveConfirmedPayout, setCached,
  balanceTables, cents, prepareField, releaseHand, resetSeatChecks, decodeTemplate7mpx,
  createFullBackup, parseFullBackup, removePlayerFromTable, reEnterPlayer, seatPlayerAtSmallestTable,
  admission, book, booking, buildTournamentResult, computeEntryPaymentCents, computeSettlement,
  createTable, defaultConfig, defaultPlayers, defaultSettings, distributePlayersToTables, encodeResult7mpx,
  encodeTemplate7mpx, freeSeats, freshTournament, journalCash, loadCheckpoint, markPaid, clearEntryPayments, parseCents,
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
    g.desk!.rows[0]!.id = 'PrivateBooking';
    const result = buildTournamentResult(g, 50, 1);
    expect(result.desk!.rows[0]!.id).toBe('PrivateBooking');
    const backup = createFullBackup('test');
    backup.stores.history = [result];
    const restored = parseFullBackup(JSON.stringify(backup));
    expect(JSON.stringify(restored?.stores.history)).toContain('PrivateRuling');
    expect(JSON.stringify(restored?.stores.history)).toContain('PrivateBooking');
    expect(result.desk?.notes?.length).toBe(1);
    expect(result.desk?.queue).toEqual([]);
    expect(result.configSnapshot?.desk).toBeUndefined();
    const series = { ...createSeries('Cup', '2026-01-01'), tournamentIds: [result.id], notes: 'PrivateSeries' };
    const published = [
      encodeResult7mpx(result), encodeResult7mpx(result, { forQR: true }), encodeTemplate7mpx(g),
      exportSeriesToJSON(series, [result]), eveningRecap(result, 'de', t), eveningRecap(result, 'en', t),
      ...(['json', 'text', 'csv'] as const).map(f => exportTournamentResult(result, f).content),
    ];
    expect(series.notes).toBe('PrivateSeries');
    for (const file of published) {
      expect(file).not.toMatch(/paidAmount|entryPayments|ledgerId|PrivateRuling|PrivateRegistration|PrivateBooking|PrivateSeries|"desk"/);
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

it('does not undo a payment on a repeated command or allow a mismatched receipt', () => {
  const g = game();
  const p = g.players[0]!;
  const paid = markPaid(g, p.id);
  expect(markPaid(paid, p.id)).toBe(paid);
  const first = booking('deposit', 500, 'cash', p);
  expect(book(g, { ...first, name: 'Other' })).toBe(g);
  const partial = book(g, first);
  const second = book(partial, booking('deposit', 500, 'cash', p));
  expect(second.desk?.rows).toHaveLength(2);
  expect(second.players[0]?.paidAmount).toBe(10);
});

it('clears mixed payments with links to the original methods', () => {
  const g = game();
  const p = g.players[0]!;
  const partial = book(g, booking('deposit', 600, 'digital', p));
  const paid = markPaid(partial, p.id);
  expect(journalCash(paid.desk!)).toBe(400);
  expect(clearEntryPayments(partial, p.id)).toBe(partial);
  const cleared = clearEntryPayments(paid, p.id);
  expect(clearEntryPayments(cleared, p.id)).toBe(cleared);
  expect(cleared.desk!.rows.slice(2).map(row => row.original)).toEqual(paid.desk!.rows.map(row => row.id).reverse());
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

it('reconciles add-on, bounty, deal, rake, refund and both payout methods to the cent', () => {
  let g = game();
  g.payout = { ...g.payout, rakePerEntry: 0.5 };
  g.bounty = { enabled: true, type: 'fixed', amount: 2 };
  g.addOn = { enabled: true, cost: 5, chips: 10000 };
  const [a, b, c] = g.players;
  Object.assign(a!, { status: 'eliminated', placement: 1, dealPayout: 16, addOn: true, knockouts: 1 });
  Object.assign(b!, { status: 'eliminated', placement: 2, dealPayout: 10.8 });
  Object.assign(c!, { status: 'eliminated', placement: 3, eliminatedBy: a!.id });
  g = book(g, booking('deposit', 1700, 'cash', a));
  g = book(g, booking('deposit', 1200, 'digital', b));
  g = book(g, booking('deposit', 1200, 'cash', c));
  g = book(g, booking('refund', 100, 'cash', c));
  g = book(g, booking('deposit', 100, 'digital', c));
  let result = buildTournamentResult(g, 600, 1);
  expect(result).toMatchObject({ dealApplied: true, prizePool: 33.5, rake: 1.5, totalAddOns: 1 });
  expect(result.players.map(p => p.bountyEarned)).toEqual([4, 2, 0]);
  expect(computeSettlement(result).payments).toEqual({ paid: 41, open: 0 });
  expect(result.players.reduce((sum, p) => sum + cents(p.netBalance), cents(result.rake!))).toBe(0);
  expect(result.players.map(p => p.payout)).toEqual([16, 10.8, 6.7]);
  for (const [i, amount] of [2000, 1280, 670].entries()) {
    const p = result.players[i]!;
    const row = { ...booking('deposit', 1, i === 1 ? 'digital' : 'cash'), kind: 'prize' as const,
      name: p.name, person: p.ledgerId!, amount: -amount };
    result = recordPrize(result, row);
    expect(recordPrize(result, { ...row, id: 'repeat' })).toBe(result);
    const settlement = computeSettlement(result);
    expect(settlement.balances.reduce((sum, p) => sum + cents(p.net), cents(settlement.bank))).toBe(0);
  }
  expect(journalCash(result.desk!)).toBe(130);
  expect(result.desk!.rows.reduce((sum, row) => sum + row.amount, 0)).toBe(150);
  expect(computeSettlement(result).transfers).toEqual([]);
});

it('seats number 21 once, rebalances, breaks a table and respects reserved seats through the final', () => {
  let g = game(20);
  g.fieldLimit = 20;
  const tables = ['A','B','C'].map(name => createTable(name, 8));
  tables[0]!.seats[7]!.locked = true;
  g.tables = distributePlayersToTables(g.players.map(p => p.id), tables);
  const pinned = g.tables[0]!.seats[0]!;
  pinned.locked = true;
  g = register(g, ['Guest'], 'waiting');
  const id = g.desk!.queue[0]!.id;
  expect(admission(g, id, 0, true)).toBe(g);
  expect(g.desk!.rows).toHaveLength(0);
  const verify = () => {
    const active = g.players.filter(p => p.status === 'active').map(p => p.id);
    const occupied = g.tables!.flatMap(t => t.seats.map(s => s.playerId).filter(Boolean));
    expect(occupied.sort()).toEqual(active.sort());
    expect(g.tables![0]!.seats[0]!).toEqual(pinned);
    expect(g.tables![0]!.seats[7]!.playerId).toBeNull();
    expect(g.desk!.rows.filter(row => row.entry === id)).toHaveLength(1);
    expect(readyForNextHand(g)).toBe(false);
  };
  const ready = () => {
    g.desk = { ...g.desk!, hand: { round: 1, ready: g.tables!.map(t => t.id) }, chipsChecked: [-1, 25] };
    expect(readyForNextHand(g)).toBe(true);
  };
  function eliminate(index: number) {
    const target = g.tables![index]!.seats.find(s => s.playerId && !s.locked && s.playerId !== id)!;
    const placement = g.players.filter(p => p.status === 'active').length;
    g = { ...g, tables: removePlayerFromTable(g.tables!, target.playerId!), players: g.players.map(p =>
      p.id === target.playerId ? { ...p, status: 'eliminated', placement } : p) };
  }
  eliminate(1);
  ready();
  g = admission(g, id, 0, true);
  expect(admission(g, id, 0, true)).toBe(g);
  expect(g.desk!.chipsChecked).toEqual([25]);
  verify();
  for (let i = 0; i < 4; i++) eliminate(0);
  ready();
  const balanced = balanceTables(g.tables!, g.players);
  expect(balanced.moves.length).toBeGreaterThan(0);
  g = { ...g, tables: balanced.tables, desk: resetSeatChecks(g.desk) };
  verify();
  expect(planTables(g, tables[2]!.id)).toBeNull();
  eliminate(2);
  ready();
  const broken = planTables(g, tables[2]!.id)!;
  expect(broken.source).toBe('C');
  g = { ...g, tables: broken.tables, desk: resetSeatChecks(g.desk) };
  verify();
  for (let i = 0; i < 8; i++) eliminate(i % 2);
  ready();
  const final = planTables(g, undefined, () => 0.5)!;
  g = { ...g, tables: final.tables, desk: resetSeatChecks(g.desk) };
  expect(g.tables!.filter(t => t.status === 'active')).toHaveLength(1);
  verify();
});

it('reverses a fully settled entry after refunds, partial reversal and replacement payment', () => {
  let g = game();
  const p = g.players[0]!;
  const original = booking('deposit', 600, 'cash', p);
  g = book(g, original);
  g = book(g, booking('refund', 200, 'cash', p));
  g = book(g, booking('deposit', 600, 'digital', p));
  g = book(g, reversal(g.desk!, original.id)!);
  g = book(g, booking('deposit', 600, 'cash', p));
  expect(g.players[0]?.paidAmount).toBe(10);
  const next = clearEntryPayments(g, p.id);
  expect(next.players[0]?.paidAmount).toBe(0);
  expect(journalCash(next.desk!)).toBe(0);
  expect(next.desk?.rows.filter(r => r.original).map(r => r.original).sort())
    .toEqual(g.desk!.rows.filter(r => !r.original).map(r => r.id).sort());
  expect(recover(next)?.players[0]?.paidAmount).toBe(0);
});

it('publishes a confirmed payout once in fallback storage and rejects a stale retry', async () => {
  vi.stubGlobal('indexedDB', undefined);
  try {
    await initStorage();
    expect(getCached('history')).toHaveLength(0);
    const result = buildTournamentResult(game(), 100, 1);
    setCached('history', [result]);
    const winner = result.players[0]!;
    const updated = recordPrize(result, { ...booking('deposit', 1, 'cash'), kind: 'prize',
      name: winner.name, person: winner.ledgerId!, amount: -cents(winner.netBalance) });
    expect(updated.desk!.rows).toHaveLength(1);
    await saveConfirmedPayout(result, updated);
    await expect(saveConfirmedPayout(result, updated)).rejects.toThrow('Stale result');
    await resetStorage();
    await initStorage();
    expect(getCached('history')[0]?.desk?.rows).toEqual(updated.desk!.rows);
  } finally {
    await resetStorage();
    vi.unstubAllGlobals();
  }
});
