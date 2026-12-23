import { cents, fromCents } from './settlement';
import { validProgressiveAmount } from './progressiveBounty';
import { MAX_SETUP_PLAYERS } from './players';
import { isPayoutEntry } from './validation';
import type { Level } from './types';

export type Row = Record<string, unknown>;
export function record(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
export const amount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER / 100;
export const amounts = (r: Row, keys: string[]) => keys.every(k => r[k] === undefined || amount(r[k]));
export const rows = (items: unknown, check: (item: Row) => boolean) =>
  Array.isArray(items) && items.every(item => record(item) && check(item));

export function collection(items: unknown, check: (item: Row) => boolean): items is Row[] {
  const ids = new Set<string>();
  return rows(items, item => {
    if (!text(item.id) || ids.has(item.id)) return false;
    ids.add(item.id);
    return check(item);
  });
}

const flags = (r: Row, keys: string[]) => keys.every(k => r[k] === undefined || typeof r[k] === 'boolean');
const positive = (v: unknown): v is number => amount(v) && v > 0;
const count = (v: unknown): v is number => positive(v) && Number.isSafeInteger(v);
const counts = (r: Row, keys: string[]) => keys.every(k => r[k] === undefined || count(r[k]));
const capacity = (v: unknown): v is number => count(v) && v <= MAX_SETUP_PLAYERS;

export function validTable(table: Row, allowPartial = false) {
  const { seats, maxSeats, status, dealerSeat } = table;
  return typeof table.name === 'string' && Array.isArray(seats) && capacity(seats.length) &&
    (maxSeats === undefined || maxSeats === seats.length || (allowPartial && capacity(maxSeats) && maxSeats > seats.length)) &&
    (status === undefined || status === 'active' || status === 'dissolved') &&
    (dealerSeat == null || (count(dealerSeat) && dealerSeat <= seats.length)) &&
    seats.every((seat, i) => record(seat) && seat.seatNumber === i + 1 &&
      (seat.playerId === null || text(seat.playerId)) &&
      (seat.locked === undefined || typeof seat.locked === 'boolean'));
}

function validLegacyTable(table: Row) {
  // The old numeric seat count becomes an array length during migration.
  return typeof table.name === 'string' && capacity(table.seats) &&
    Array.isArray(table.playerIds) && table.playerIds.length <= table.seats && table.playerIds.every(text);
}

export function validLevel(level: unknown): level is Level {
  return record(level) && text(level.id) && positive(level.durationSeconds) &&
    (level.label === undefined || typeof level.label === 'string') &&
    amounts(level, ['ante', 'smallBlind', 'bigBlind']) &&
    (level.type === 'break' || (level.type === 'level' && positive(level.smallBlind) &&
      positive(level.bigBlind) && level.smallBlind < level.bigBlind));
}

/** Shared results have no KO links. Every PKO entry fee must still be paid out exactly once. */
export function validResultBounties(result: Row) {
  const { bountyType, bountyAmount, bountyEnabled, playerCount, players } = result;
  if (bountyType !== 'progressive') return bountyType === undefined || bountyType === 'fixed' || bountyType === 'mystery';
  if (bountyEnabled !== true || !count(playerCount) || !validProgressiveAmount(bountyAmount, playerCount) ||
      !Array.isArray(players) || players.length < 2 || players.length > playerCount) return false;
  let awarded = 0;
  for (const player of players) {
    if (!record(player) || !amount(player.bountyEarned) || fromCents(cents(player.bountyEarned)) !== player.bountyEarned) return false;
    awarded += cents(player.bountyEarned);
  }
  return awarded === playerCount * cents(bountyAmount);
}

/** Missing rule groups inherit their legacy defaults. Never spread malformed fields into the UI. */
export function validRuleFields(config: Row, allowPartialSeats = false) {
  const { chips, payout, rebuy, addOn, bounty, lateRegistration, multiTable, tables } = config;
  if (!flags(config, ['anteEnabled']) || !amounts(config, ['buyIn']) ||
      (config.startingChips !== undefined && !positive(config.startingChips)) ||
      (config.anteMode !== undefined && config.anteMode !== 'standard' && config.anteMode !== 'bigBlindAnte')) return false;
  if (bounty !== undefined && (!record(bounty) || !flags(bounty, ['enabled']) ||
      (bounty.type !== undefined && bounty.type !== 'fixed' && bounty.type !== 'mystery' && bounty.type !== 'progressive') ||
      !amounts(bounty, ['amount']) ||
      (bounty.type === 'progressive' && !validProgressiveAmount(bounty.amount)) ||
      (bounty.mysteryPool !== undefined && (!Array.isArray(bounty.mysteryPool) || !bounty.mysteryPool.every(amount))))) return false;
  if (chips !== undefined && (!record(chips) || !flags(chips, ['enabled', 'colorUpEnabled']) ||
      (chips.denominations !== undefined && !collection(chips.denominations, chip =>
        positive(chip.value) && text(chip.color) && typeof chip.label === 'string')) ||
      (chips.colorUpSchedule !== undefined && !rows(chips.colorUpSchedule, entry =>
        amount(entry.levelIndex) && Number.isSafeInteger(entry.levelIndex) && text(entry.denomId))))) return false;
  if (payout !== undefined && (!record(payout) || !flags(payout, ['manualSplit']) ||
      (payout.mode !== undefined && payout.mode !== 'percent' && payout.mode !== 'euro') ||
      !amounts(payout, ['rakePercent', 'rakePerEntry', 'addedMoney', 'guarantee']) ||
      (amount(payout.rakePercent) && payout.rakePercent > 50) ||
      (payout.entries !== undefined && !rows(payout.entries, entry => isPayoutEntry(entry) && entry.value >= 0)))) return false;
  if (rebuy !== undefined && (!record(rebuy) || !flags(rebuy, ['enabled', 'separatePot', 'reEntryEnabled']) ||
      (rebuy.limitType !== undefined && rebuy.limitType !== 'levels' && rebuy.limitType !== 'time') ||
      !amounts(rebuy, ['rebuyCost']) ||
      (rebuy.timeLimit !== undefined && !positive(rebuy.timeLimit)) ||
      !counts(rebuy, ['levelLimit', 'rebuyChips']) ||
      !['maxRebuysPerPlayer', 'maxReEntries'].every(key => rebuy[key] === undefined || rebuy[key] === 0 || count(rebuy[key])))) return false;
  if (addOn !== undefined && (!record(addOn) || !flags(addOn, ['enabled']) ||
      !amounts(addOn, ['cost']) || !counts(addOn, ['chips']))) return false;
  if (lateRegistration !== undefined && (!record(lateRegistration) || !flags(lateRegistration, ['enabled']) ||
      !counts(lateRegistration, ['levelLimit']))) return false;
  if (multiTable !== undefined && (!record(multiTable) ||
      !flags(multiTable, ['enabled', 'autoBalanceOnElimination', 'finalTableRedraw']) ||
      (multiTable.seatsPerTable !== undefined && !capacity(multiTable.seatsPerTable)) ||
      (multiTable.dissolveThreshold !== undefined && !capacity(multiTable.dissolveThreshold)))) return false;
  return tables === undefined || collection(tables, table => validTable(table, allowPartialSeats) || validLegacyTable(table));
}
