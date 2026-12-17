import type { TournamentConfig, Player, TournamentResult, Table } from './types';
import { cents, computeEntryPaymentCents, fromCents } from './settlement';
import { generateId } from './helpers';
import { dissolveTable, mergeToFinalTable, seatPlayerAtSmallestTable, availableSeatCount } from './tables';
import { SINGLE_TABLE_LIMIT, fieldLimit, isPlayerNameTaken, shiftEliminationPlaces } from './players';
import { isLateRegistrationOpen } from './validation';

export type PaymentKind = 'deposit' | 'refund' | 'float' | 'sponsor' | 'prize' | 'cancel' | 'legacy';
export interface Booking {
  id: string;
  entry: string;
  person: string;
  name: string;
  amount: number;
  kind: PaymentKind;
  method: 'cash' | 'digital' | 'unknown';
  at: number;
  original?: string | undefined;
}
export interface Registration {
  id: string;
  name: string;
  status: 'registered' | 'present' | 'waiting';
}
export interface Desk {
  tournament: string;
  rows: Booking[];
  queue: Registration[];
  hand?: { round: number; ready: string[] } | undefined;
  notes?: { id: string; at: number; text: string; cancelled?: boolean }[] | undefined;
  manualTables?: boolean | undefined;
  rules?: 'home' | 'club' | undefined;
  chipsChecked?: number[] | undefined;
}

export function startDesk(tournament: string, players: Player[]): Desk {
  const rows = players.filter(p => cents(p.paidAmount ?? 0) > 0).map((p): Booking => ({
    id: 'legacy-' + p.id, entry: p.id, person: p.originalPlayerId ?? p.id, name: p.name,
    kind: 'legacy', amount: cents(p.paidAmount!), at: 0, method: 'unknown',
  }));
  return { tournament, rows, queue: [] };
}

export function parseCents(input: string): number | undefined {
  const parts = input.trim().split(/[.,]/);
  if (parts.length > 2 || !/^\d{1,9}$/.test(parts[0]!) ||
      (parts[1] !== undefined && !/^\d{1,2}$/.test(parts[1]))) return undefined;
  return Number(parts[0]) * 100 + Number((parts[1] ?? '').padEnd(2, '0'));
}

export function journalCash(desk: Desk) {
  return desk.rows.reduce((sum, r) => sum + (r.method === 'cash' ? r.amount : 0), 0);
}

export function paidFor(rows: Booking[], entry: string) {
  return rows.reduce((sum, row) => sum + (row.entry === entry ? row.amount : 0), 0);
}

export function reversal(desk: Desk, id: string, key = generateId()): Booking | null {
  const row = desk.rows.find(r => r.id === id);
  if (!row || row.kind === 'cancel' || desk.rows.some(r => r.original === id)) return null;
  return { ...row, kind: 'cancel', original: id, amount: -row.amount, id: key, at: Date.now() };
}

function validRow(r: Booking, previous: Booking[]) {
  if (!r || typeof r.id !== 'string' || !r.id || typeof r.entry !== 'string' || typeof r.person !== 'string' ||
      typeof r.name !== 'string' || !Number.isSafeInteger(r.at) || r.at < 0 || !Number.isSafeInteger(r.amount) ||
      !r.amount || Math.abs(r.amount) > 99999999999 || !['cash','digital','unknown'].includes(r.method) || previous.some(v => v.id === r.id)) return false;
  if (r.kind === 'cancel') {
    const source = previous.find(v => v.id === r.original);
    return source && source.kind !== 'cancel' && !previous.some(v => v.original === source.id) &&
      source.name === r.name && source.person === r.person && source.entry === r.entry && source.amount === -r.amount && source.method === r.method;
  }
  if (r.original !== undefined || (r.method === 'unknown') !== (r.kind === 'legacy')) return false;
  if (r.kind === 'float' || r.kind === 'sponsor') {
    return !r.entry && !r.person && r.amount > 0 && (r.kind !== 'float' ||
      (r.method === 'cash' && !previous.some(v => v.kind === 'float' && !previous.some(c => c.original === v.id))));
  }
  if (r.kind === 'prize') return !r.entry && !!r.person && r.amount < 0;
  return !!r.entry && !!r.person && (r.kind === 'refund' ? r.amount < 0 :
    (r.kind === 'deposit' || r.kind === 'legacy') && r.amount > 0);
}

/** Commands carry their own id. Never apply the same booking twice. */
export function book(config: TournamentConfig, row: Booking): TournamentConfig {
  const { desk } = config;
  if (!desk || desk.rows.length >= 5000 || !validRow(row, desk.rows) || row.kind === 'legacy' || row.kind === 'prize') return config;
  const rows = [...desk.rows, row];
  const player = config.players.find(p => p.id === row.entry);
  if (row.entry && (!player || (player.originalPlayerId ?? player.id) !== row.person ||
      (row.kind !== 'cancel' && player.name !== row.name))) return config;
  if (player) {
    const { due, paid } = computeEntryPaymentCents(player, config);
    const total = paidFor(rows, player.id);
    if (total !== paid + row.amount || total < 0 || (row.amount > 0 && total > due && !row.original)) return config;
  }
  return { ...config, desk: { ...desk, rows }, players: config.players.map(p =>
    p.id === row.entry ? { ...p, paidAmount: fromCents(paidFor(rows, p.id)) } : p) };
}

export function booking(kind: 'float' | 'sponsor' | 'deposit' | 'refund', amount: number, method: 'cash' | 'digital', player?: Player): Booking {
  return { kind, id: generateId(), at: Date.now(), amount: kind === 'refund' ? -amount : amount,
    method, entry: player?.id ?? '', person: player?.originalPlayerId ?? player?.id ?? '', name: player?.name ?? '' };
}

export function markPaid(config: TournamentConfig, id: string): TournamentConfig {
  const p = config.players.find(item => item.id === id);
  if (!p || !config.desk) return config;
  const { open } = computeEntryPaymentCents(p, config);
  return open ? book(config, booking('deposit', open, 'cash', p)) : config;
}

/** Only an explicit confirmation on the host may clear a settled entry. */
export function clearEntryPayments(config: TournamentConfig, id: string): TournamentConfig {
  const p = config.players.find(item => item.id === id);
  if (!p || !config.desk) return config;
  const { paid, open } = computeEntryPaymentCents(p, config);
  if (!paid || open) return config;
  // Clearing an entry reverses each original in its own payment method.
  const cancelled = new Set(config.desk.rows.map(r => r.original));
  const pending = config.desk.rows.filter(r => r.entry === id && r.kind !== 'cancel' && !cancelled.has(r.id));
  let next = config;
  // Reversing refunds restores credit first. In reverse chronological
  // order alone a previously cancelled deposit could cause a negative prefix.
  const ordered = pending.reverse().sort((a, b) => Number(b.kind === 'refund') - Number(a.kind === 'refund'));
  for (const row of ordered) {
    const undo = reversal(next.desk!, row.id);
    if (!undo) return config;
    const updated = book(next, undo);
    if (updated === next) return config;
    next = updated;
  }
  return next;
}

export function validDesk(value: unknown, tournament: unknown, players?: Player[]): value is Desk {
  if (!value || typeof value !== 'object') return false;
  const d = value as Desk;
  if (!d.tournament || typeof d.tournament !== 'string' || d.tournament !== tournament ||
    !Array.isArray(d.rows) || !Array.isArray(d.queue) || d.rows.length > 5000 || d.queue.length > 500) return false;
  if ((d.manualTables !== undefined && typeof d.manualTables !== 'boolean') ||
      (d.rules !== undefined && !['home', 'club'].includes(d.rules))) return false;
  if (d.hand !== undefined && (!d.hand || !Number.isSafeInteger(d.hand.round) || d.hand.round < 1 || !Array.isArray(d.hand.ready) ||
      d.hand.ready.some(id => typeof id !== 'string'))) return false;
  if (d.notes !== undefined && (!Array.isArray(d.notes) || d.notes.some(n => !n || typeof n.text !== 'string' ||
      n.text.length > 550 || (n.cancelled !== undefined && typeof n.cancelled !== 'boolean') ||
      typeof n.id !== 'string' || !Number.isSafeInteger(n.at)))) return false;
  if (d.chipsChecked !== undefined && (!Array.isArray(d.chipsChecked) || !d.chipsChecked.every(Number.isSafeInteger))) return false;
  const previous: Booking[] = [];
  const balances = new Map<string, number>();
  for (const r of d.rows) {
    if (!validRow(r, previous)) return false;
    if (players && ((r.entry && !players.some(p => p.id === r.entry && (p.originalPlayerId ?? p.id) === r.person)) || r.kind === 'prize')) return false;
    if (r.entry) {
      const total = (balances.get(r.entry) ?? 0) + r.amount;
      if (total < 0) return false;
      balances.set(r.entry, total);
    }
    previous.push(r);
  }
  if (players?.some(p => paidFor(d.rows, p.id) !== cents(p.paidAmount ?? 0))) return false;
  const ids = new Set(players?.map(p => p.id));
  const names = new Set(players?.map(p => p.name.trim().toLowerCase()));
  if (players && (ids.size !== players.length || players.some(p => p.originalPlayerId && !ids.has(p.originalPlayerId)))) return false;
  for (const q of d.queue) {
    if (!q || typeof q.id !== 'string' || !q.id || ids.has(q.id) || typeof q.name !== 'string' || !q.name.trim() ||
        !['registered', 'present', 'waiting'].includes(q.status)) return false;
    const name = q.name.trim().toLowerCase();
    if (names.has(name) || q.name.length > 50) return false;
    names.add(name);
    ids.add(q.id);
  }
  return true;
}

export function recordPrize(result: TournamentResult, row: Booking): TournamentResult {
  const d = result.desk;
  if (!d || d.rows.length >= 5000 || d.tournament !== result.id || !validRow(row, d.rows) || row.entry || !row.person ||
      !['prize','cancel'].includes(row.kind)) return result;
  const player = result.players.find(p => p.ledgerId === row.person);
  if (!player || player.name !== row.name) return result;
  const rows = [...d.rows, row];
  const out = -rows.filter(r => !r.entry && r.person === row.person).reduce((sum,r) => sum + r.amount, 0);
  if (out < 0 || out > Math.max(0, cents(player.netBalance) + cents(player.paidAmount ?? 0))) return result;
  return { ...result, desk: { ...d, rows } };
}

export function register(config: TournamentConfig, names: string[], status: Registration['status']): TournamentConfig {
  const d = config.desk;
  if (!d) return config;
  const queue = [...d.queue];
  for (const input of names) {
    const name = input.trim().slice(0, 50);
    if (!name || isPlayerNameTaken(name, config.players) || queue.some(q => q.name.toLowerCase() === name.toLowerCase())) continue;
    if (queue.length >= 500) break;
    queue.push({ id: generateId(), name, status });
  }
  return { ...config, desk: { ...d, queue } };
}

export function admission(config: TournamentConfig, id: string, index: number, paid: boolean): TournamentConfig {
  const d = config.desk;
  const q = d?.queue.find(p => p.id === id);
  if (!d || !q || q.status === 'registered' || isPlayerNameTaken(q.name, config.players) ||
      !isLateRegistrationOpen(config, index, config.levels) ||
      config.players.some(p => p.id === id) || !freeSeats(config)) return config;
  let tables = config.tables;
  const player: Player = { id, name: q.name, status: 'active', rebuys: 0, addOn: false,
    placement: null, eliminatedBy: null, knockouts: 0,
    chips: config.players.some(p => p.chips !== undefined) ? config.startingChips : undefined };
  const players = [...shiftEliminationPlaces(config.players), player];
  if (tables?.length) {
    const seat = seatPlayerAtSmallestTable(tables, players, id);
    if (!seat) return config;
    tables = seat.tables;
  }
  const next = { ...config, players, tables, desk: { ...resetSeatChecks(d)!, queue: d.queue.filter(item => item.id !== id) } };
  if (!paid || !computeEntryPaymentCents(player, config).due) return next;
  const recorded = markPaid(next, id);
  return recorded === next ? config : recorded;
}

export function freeSeats(config: Pick<TournamentConfig, 'players' | 'tables' | 'fieldLimit'>) {
  const active = config.players.filter(p => p.status === 'active').length;
  const seats = config.tables?.length ? config.tables.reduce((sum, t) => sum + availableSeatCount(t), 0)
    : SINGLE_TABLE_LIMIT - active;
  return Math.max(0, Math.min(seats, fieldLimit(config) - active));
}

export function occupiedTables(tables: Table[] = []) {
  return tables.filter(t => t.status === 'active' && t.seats.some(s => s.playerId));
}
export function resetSeatChecks(desk: Desk | undefined) {
  if (!desk) return undefined;
  const hand = desk.hand;
  if (!hand?.ready.length && !desk.chipsChecked?.some(value => value < 0)) return desk;
  return { ...desk, hand: hand ? { ...hand, ready: [] } : undefined,
    chipsChecked: desk.chipsChecked?.filter(value => value >= 0) };
}

/** A director override applies only to the current hand. Keep the reason private. */
export function releaseHand(config: TournamentConfig, reason: string, label: string): TournamentConfig {
  const d = config.desk;
  if (!d?.hand || !reason.trim() || readyForNextHand(config)) return config;
  const occupied = occupiedTables(config.tables);
  const { ready } = d.hand;
  const missing = occupied.filter(t => !ready.includes(t.id)).map(t => t.name).join(', ');
  const text = label + ' #' + d.hand.round + ' · ' + missing.slice(0, 200) + ' · ' + reason.trim().slice(0, 250);
  return { ...config, desk: { ...d,
    hand: { ...d.hand, ready: occupied.map(t => t.id) },
    notes: [...(d.notes ?? []), { id: generateId(), at: Date.now(), text: text.slice(0, 550) }],
  } };
}

export function readyForNextHand(config: TournamentConfig) {
  const hand = config.desk?.hand;
  return !hand || occupiedTables(config.tables).every(t => hand.ready.includes(t.id));
}

export function publicFields(key: string, value: unknown) {
  return ['desk', 'notes', 'waitingNames', 'paidAmount', 'entryPayments', 'ledgerId'].includes(key) ? undefined : value;
}

/** A preview is an immutable draw. Confirm that exact draw or discard it. */
export function planTables(config: TournamentConfig, dissolveId?: string, random = Math.random) {
  const tables = config.tables ?? [];
  if (tables.filter(t => t.status === 'active').length < 2) return null;
  if (dissolveId && !tables.some(t => t.id === dissolveId && t.status === 'active')) return null;
  const active = new Set(config.players.filter(p => p.status === 'active').map(p => p.id));
  const complete = (layout: Table[]) => {
    // Empty locks stay empty. A player already pinned in a saved layout
    // may stay on that exact seat, including through a final-table redraw.
    for (const table of tables) {
      const after = layout.find(t => t.id === table.id);
      if (table.seats.some(s => s.locked && !after?.seats.some(next =>
        next.seatNumber === s.seatNumber && next.locked && next.playerId === s.playerId))) return false;
    }
    const ids = layout.flatMap(t => t.seats.filter(s => s.playerId !== null).map(s =>
      t.status === 'active' ? s.playerId : null));
    return ids.length === active.size && new Set(ids).size === active.size && ids.every(id => id && active.has(id));
  };
  if (!complete(tables)) return null;
  const result = dissolveId ? dissolveTable(tables, config.players, dissolveId) :
    mergeToFinalTable(tables, config.players, { redraw: config.multiTable?.finalTableRedraw !== false, random });
  if (('skipped' in result ? result.skipped : result.unseated).length || !complete(result.tables)) return null;
  return { before: config, source: tables.find(table => table.id === dissolveId)?.name, tables: result.tables, moves: result.moves };
}

/** A restored result must reconcile each receipt to one entry and one person. */
export function validResultDesk(value: unknown, tournament: unknown, players: TournamentResult['players']) {
  if (!validDesk(value, tournament) || value.queue.length || value.hand) return false;
  const ids = new Set<string>();
  const entries = new Map<string, string>();
  for (const player of players) {
    const id = player.ledgerId;
    if (typeof id !== 'string' || !id || ids.has(id) || !player.entryPayments?.length) return false;
    ids.add(id);
    let total = 0;
    for (const payment of player.entryPayments) {
      if (typeof payment.entryId !== 'string' || !payment.entryId || entries.has(payment.entryId) ||
          paidFor(value.rows, payment.entryId) !== payment.paid) return false;
      entries.set(payment.entryId, id);
      total += payment.paid;
    }
    const out = -value.rows.reduce((sum, r) => !r.entry && r.person === id ? sum + r.amount : sum, 0);
    if (total !== cents(player.paidAmount ?? 0) || out < 0 || out > Math.max(0, cents(player.netBalance) + total)) return false;
  }
  return value.rows.every(r => r.entry ? entries.get(r.entry) === r.person : !r.person || ids.has(r.person));
}
