import type { PayoutConfig, Table, TournamentConfig } from './types';
import { computePrizePoolBreakdown, defaultPayoutConfig, defaultPayoutForPlayerCount } from './tournament';
import { cents, fromCents } from './settlement';
import { createTable, defaultMultiTableConfig, distributePlayersToTables, tableCapacity } from './tables';
import { SINGLE_TABLE_LIMIT } from './players';
import { t as moduleT } from '../i18n/translations';

export function suggestedTableCount(count: number) {
  return Math.max(2, Math.ceil(count / 8));
}

export function prepareField(config: TournamentConfig, t = moduleT): TournamentConfig {
  const count = config.players.filter(p => !p.originalPlayerId).length;
  if (count <= SINGLE_TABLE_LIMIT || config.tables?.length) return config;
  const tables = Array.from({ length: suggestedTableCount(count) }, (_, i) =>
    createTable(t('multiTable.tableName', { n: i + 1 }), 8));
  return { ...config, tables, multiTable: { ...defaultMultiTableConfig(), enabled: true, seatsPerTable: 8 } };
}

/** Seats that lost an occupant remain locked until the host unlocks them. */
export function reconcileSeats(tables: Table[] | undefined, players: { id: string }[]) {
  const ids = new Set(players.map(p => p.id));
  const seen = new Set<string>();
  return tables?.map(table => ({
    ...table,
    seats: table.seats.map(seat => {
      if (!seat.playerId) return seat;
      if (!ids.has(seat.playerId) || seen.has(seat.playerId)) return { ...seat, playerId: null };
      seen.add(seat.playerId);
      return seat;
    }),
  }));
}

/** A new round uses identities, never purchases or re-entries from an earlier round. */
export function openingSummary(config: TournamentConfig) {
  const players = config.players.filter(p => !p.originalPlayerId).map(p => ({
    ...p, rebuys: 0, addOn: false,
  }));
  const pool = computePrizePoolBreakdown(players, config.buyIn, 0, 0, false, config.payout);
  const fees = config.bounty.enabled ? players.length * cents(config.bounty.amount) : 0;
  return {
    ...pool,
    count: players.length,
    seats: reconcileSeats(config.tables, players)?.reduce((sum, table) => sum + tableCapacity(table), 0),
    bounties: fromCents(fees),
    collect: fromCents(cents(pool.gross) + fees),
    contribution: fromCents(cents(pool.addedMoney) + cents(pool.guaranteeTopUp)),
  };
}

/** Adapt the built-in split only. Preserve fees, guarantees and any manual split. */
export function payoutAfterRosterChange(payout: PayoutConfig, before: number, after: number) {
  if (before === after || payout.manualSplit || payout.mode !== 'percent') return payout;
  // Legacy drafts have no manual flag. Only the exact built-in split follows the headcount.
  const previous = before ? defaultPayoutForPlayerCount(before) : defaultPayoutConfig();
  const automatic = previous.entries.length === payout.entries.length && previous.entries.every(
    (entry, i) => entry.place === payout.entries[i]?.place && entry.value === payout.entries[i]?.value,
  );
  return automatic ? { ...payout, entries: defaultPayoutForPlayerCount(after).entries } : payout;
}

export function freshTournament(prev: TournamentConfig): TournamentConfig {
  prev = { ...prev, waitingNames: undefined, desk: undefined };
  const players = prev.players.filter(p => !p.originalPlayerId).map(p => ({
    ...(p.rankBonus ? { rankBonus: p.rankBonus } : {}),
    ...(prev.players.some(entry => entry.rankBonus) ? { chips: prev.startingChips + (p.rankBonus ?? 0) } : {}),
    id: p.id, name: p.name.trim(), rebuys: 0, addOn: false, status: 'active' as const,
    placement: null, eliminatedBy: null, knockouts: 0,
  }));
  const dealerIndex = Math.max(0, players.findIndex(p => p.id === prev.players[prev.dealerIndex]?.id));
  const tables = reconcileSeats(prev.tables, players)?.map(table => ({ ...table, status: 'active' as const }));
  if (!tables?.length) return { ...prev, players, dealerIndex };

  const ids = players.map(p => p.id);
  const occupied = tables.flatMap(table => table.seats.filter(s => s.playerId !== null));
  const assigned = new Set(occupied.map(s => s.playerId));
  const validDraw = occupied.length === ids.length && ids.every(id => assigned.has(id)) &&
    !prev.tables?.some(t => t.status === 'dissolved');
  const seated = validDraw ? tables : distributePlayersToTables(ids, tables.map(t => ({
    ...t, seats: t.seats.map(s => s.locked && s.playerId && ids.includes(s.playerId) ? s : { ...s, playerId: null }),
  })));
  return { ...prev, players, dealerIndex, tables: seated.map(table => ({
    ...table, dealerSeat: table.seats.find(s => s.playerId !== null)?.seatNumber ?? null,
  })) };
}
