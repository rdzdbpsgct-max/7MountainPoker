import { cents } from './settlement';
import type { EntryPaymentCents, Player, Table } from './types';
import { validDesk, validResultDesk } from './desk';
import { CHECKPOINT_SCHEMA_VERSION, parseConfigObject } from './configPersistence';

export const MAX_IMPORT_BYTES = 32 * 1024 * 1024;

type Row = Record<string, unknown>;
export function record(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const amount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER / 100;
const date = (v: unknown) => text(v) && Number.isFinite(Date.parse(v));
const amounts = (r: Row, keys: string[]) => keys.every(k => r[k] === undefined || amount(r[k]));
const rows = (items: unknown, check: (item: Row) => boolean) =>
  Array.isArray(items) && items.every(item => record(item) && check(item));

function collection(items: unknown, check: (item: Row) => boolean): items is Row[] {
  const ids = new Set<string>();
  return rows(items, item => {
    if (!text(item.id) || ids.has(item.id)) return false;
    ids.add(item.id);
    return check(item);
  });
}

function validTable(table: Row) {
  const { seats, maxSeats } = table;
  return typeof table.name === 'string' && Array.isArray(seats) && seats.length > 0 &&
    (maxSeats === undefined || maxSeats === seats.length) &&
    seats.every((seat, i) => record(seat) && seat.seatNumber === i + 1 &&
      (seat.playerId === null || text(seat.playerId)) &&
      (seat.locked === undefined || typeof seat.locked === 'boolean'));
}

function validSettings(settings: unknown) {
  return record(settings) && amounts(settings, ['volume']) &&
    (settings.displayScreens === undefined || rows(settings.displayScreens, screen =>
      text(screen.id) && typeof screen.enabled === 'boolean'));
}

function validConfig(value: unknown, checkpoint = false) {
  if (!record(value) || typeof value.name !== 'string' || !record(value.chips)
      || !rows(value.chips.denominations, chip => amount(chip.value) && typeof chip.color === 'string')
      || !record(value.payout) || !Array.isArray(value.payout.entries)
      || !rows(value.payout.entries, entry => amount(entry.value) && amount(entry.place))
      || !record(value.rebuy) || !record(value.addOn) || !record(value.bounty)
      || !amounts(value.bounty, ['amount'])
      || (value.bounty.mysteryPool !== undefined && (!Array.isArray(value.bounty.mysteryPool) || !value.bounty.mysteryPool.every(amount)))
      || !amounts(value, ['buyIn', 'startingChips']) ||
      !collection(value.levels, level => amount(level.durationSeconds) && level.durationSeconds > 0) ||
      !collection(value.players, p => typeof p.name === 'string' && (p.status === 'active' || p.status === 'eliminated') && amounts(p, ['paidAmount', 'dealPayout', 'bountyEarned', 'mysteryBountyAward', 'chipsBeforeElimination', 'rebuys']))) return false;
  if (value.waitingNames !== undefined && (!Array.isArray(value.waitingNames) || value.waitingNames.length > 500 ||
      !value.waitingNames.every(n => text(n) && n.length <= 50))) return false;
  if (value.tables !== undefined && !collection(value.tables, validTable)) return false;
  // Drafts can still contain blank names. Resuming must preserve every entry.
  if (checkpoint) {
    const roots = new Set(value.players.filter(p => p.originalPlayerId === undefined).map(p => p.id));
    if (value.players.some(p => !text(p.name) || (p.originalPlayerId !== undefined && !roots.has(p.originalPlayerId)))) return false;
    const ids = new Set(value.players.map(p => p.id));
    const seated = new Set<string>();
    for (const table of (value.tables as Table[] | undefined) ?? []) {
      if (table.status === 'dissolved') continue;
      for (const { playerId } of table.seats) {
        if (playerId === null) continue;
        if (!ids.has(playerId) || seated.has(playerId)) return false;
        seated.add(playerId);
      }
    }
  }
  const parsed = parseConfigObject(value);
  return parsed !== null && parsed.levels.length === value.levels.length;
}

function validEvent(e: Row) {
  return text(e.type) && amount(e.timestamp) && amount(e.levelIndex) && record(e.data);
}

function validCheckpoint(c: unknown) {
  if (!record(c) || c.version !== 1 || !date(c.savedAt) || !record(c.timer) || !validSettings(c.settings) ||
    (c.timer.wasRunning !== undefined && typeof c.timer.wasRunning !== 'boolean') ||
    (c.tournamentId !== undefined && !text(c.tournamentId)) ||
    (c.schemaVersion !== undefined && c.schemaVersion !== CHECKPOINT_SCHEMA_VERSION)) return false;
  const index = c.timer.currentLevelIndex;
  return amount(index) && Number.isInteger(index) && amount(c.timer.remainingSeconds) &&
    validConfig(c.config, true) && record(c.config) && Array.isArray(c.config.levels) && index < c.config.levels.length &&
    (c.config.desk === undefined || validDesk(c.config.desk, c.tournamentId, c.config.players as Player[])) &&
    (c.events === undefined || collection(c.events, validEvent));
}

function validPayments(p: Row) {
  if (p.entryPayments === undefined) return true;
  if (!Array.isArray(p.entryPayments) || !p.entryPayments.length ||
      (p.entryCount !== undefined && p.entryCount !== p.entryPayments.length)) return false;
  let due = 0;
  let paid = 0;
  for (const entry of p.entryPayments as EntryPaymentCents[]) {
    if (!record(entry) || ![entry.buyIn, entry.rebuys, entry.addOn, entry.bounty, entry.due, entry.paid, entry.open]
      .every(n => Number.isSafeInteger(n) && n >= 0)) return false;
    if (entry.due !== entry.buyIn + entry.rebuys + entry.addOn + entry.bounty ||
        entry.open !== Math.max(0, entry.due - entry.paid)) return false;
    due += entry.due;
    paid += entry.paid;
  }
  return Number.isSafeInteger(due) && Number.isSafeInteger(paid) &&
    (p.totalCost === undefined || cents(p.totalCost as number) === due) &&
    (p.paidAmount === undefined || cents(p.paidAmount as number) === paid) &&
    cents(p.netBalance as number) === cents(p.payout as number) + cents(Number(p.bountyEarned ?? 0)) - due;
}

function validPlayer(p: Row) {
  return text(p.name) && amount(p.place) && amount(p.payout) && Number.isFinite(p.netBalance) &&
    amounts(p, ['buyIn', 'addOnCost', 'rebuys', 'knockouts', 'bountyEarned', 'totalCost', 'paidAmount']) &&
    validPayments(p);
}

function validPoints(p: unknown) {
  return record(p) && rows(p.entries, e => amount(e.place) && Number.isFinite(e.points));
}

export function validCompetition(leagues: unknown, history: unknown, days: unknown) {
  if (!collection(leagues, l => text(l.name) && validPoints(l.pointSystem)) ||
      !collection(history, r => typeof r.name === 'string' && date(r.date) && amount(r.buyIn) && amount(r.prizePool)
        && rows(r.players, validPlayer)
        && (r.desk === undefined || validResultDesk(r.desk, r.id, r.players as import('./types').PlayerResult[])) && amounts(r, ['rebuyCost', 'addOnCost', 'bountyAmount', 'rake', 'addedMoney', 'guaranteeTopUp'])
        && (r.events === undefined || collection(r.events, validEvent)))) return false;
  const leagueIds = new Set(leagues.map(l => l.id));
  const results = new Map(history.map(r => [r.id, r]));
  return collection(days, d => leagueIds.has(d.leagueId) && date(d.date) && rows(d.participants, validPlayer)
    && amount(d.totalBuyIns) && amount(d.totalPrizePool) && Number.isFinite(d.cashBalance)
    && (d.tournamentResultId === undefined || results.get(d.tournamentResultId)?.leagueId === d.leagueId));
}

export const BACKUP_STORES = ['config', 'settings', 'checkpoint', 'templates', 'history', 'players',
  'leagues', 'gameDays', 'events', 'series', 'audioMappings'] as const;

export function validBackupStores(s: Row) {
  if (Object.keys(s).some(k => !(BACKUP_STORES as readonly string[]).includes(k))) return false;
  // v1 files predating the event, series and mapping stores retain their original scope.
  if (!BACKUP_STORES.slice(0, 8).every(k => Object.prototype.hasOwnProperty.call(s, k))) return false;
  if ((s.config !== null && !validConfig(s.config)) || (s.settings !== null && !validSettings(s.settings)) ||
      (s.checkpoint !== null && !validCheckpoint(s.checkpoint))) return false;
  if (!collection(s.templates, t => text(t.name) && validConfig(t.config)) ||
      !collection(s.players, p => text(p.name)) || !validCompetition(s.leagues, s.history, s.gameDays)) return false;
  if (record(s.config) && (!Array.isArray(s.config.levels) || !s.config.levels.length)) return false;
  const results = new Set((s.history as Row[]).map(r => r.id));
  return (s.events === undefined || collection(s.events, validEvent)) &&
    (s.series === undefined || collection(s.series, series => text(series.name) && validPoints(series.pointSystem)
      && Array.isArray(series.tournamentIds) && series.tournamentIds.every(id => results.has(id))
      && new Set(series.tournamentIds).size === series.tournamentIds.length)) &&
    (s.audioMappings === undefined || collection(s.audioMappings, m =>
      text(m.audioFileId) && text(m.announcementKey) && ['de', 'en', 'all'].includes(String(m.language))));
}

export function parseImportJSON(json: string): unknown {
  if (json.length > MAX_IMPORT_BYTES || new TextEncoder().encode(json).length > MAX_IMPORT_BYTES) return null;
  return JSON.parse(json, (key, value) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key) ||
        (typeof value === 'number' && !Number.isFinite(value))) throw new Error('Invalid import');
    return value;
  });
}
