// ---------------------------------------------------------------------------
// tournamentEvents.ts — Tournament Event Log domain logic
// ---------------------------------------------------------------------------
//
// Append-only event log for tracking all tournament actions.
// Pure functions, no React dependencies.
// ---------------------------------------------------------------------------

import type { TournamentEvent, TournamentEventType } from './types';
import { breakLabel } from './format';
import { t as translate, type TranslationKey } from '../i18n/translations';

// ---------------------------------------------------------------------------
// Event ID generation
// ---------------------------------------------------------------------------

let eventIdCounter = 0;

/** Generates a unique event ID using timestamp and incrementing counter. */
function generateEventId(): string {
  return `evt_${Date.now()}_${eventIdCounter++}`;
}

// ---------------------------------------------------------------------------
// Event creation
// ---------------------------------------------------------------------------

/**
 * Creates a new TournamentEvent with a unique ID and current timestamp.
 */
export function createEvent(
  type: TournamentEventType,
  levelIndex: number,
  data: Record<string, unknown> = {},
): TournamentEvent {
  return {
    id: generateEventId(),
    type,
    timestamp: Date.now(),
    levelIndex,
    data,
  };
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------

/** Returns all events matching the given type. */
export function filterEventsByType(
  events: TournamentEvent[],
  type: TournamentEventType,
): TournamentEvent[] {
  return events.filter((e) => e.type === type);
}

/** Returns events where data.playerId or data.eliminatorId matches the given ID. */
export function filterEventsByPlayer(
  events: TournamentEvent[],
  playerId: string,
): TournamentEvent[] {
  return events.filter(
    (e) => e.data.playerId === playerId || e.data.eliminatorId === playerId,
  );
}

/** Finds the first elimination event for a player (or undefined). */
export function getElimination(
  events: TournamentEvent[],
  playerId: string,
): TournamentEvent | undefined {
  return events.find(
    (e) => e.type === 'player_eliminated' && e.data.playerId === playerId,
  );
}

/** Returns all rebuy events for a specific player. */
export function getRebuyEvents(
  events: TournamentEvent[],
  playerId: string,
): TournamentEvent[] {
  return events.filter(
    (e) => e.type === 'rebuy_taken' && e.data.playerId === playerId,
  );
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/** Formats an event timestamp in the selected locale, including seconds. */
export function formatEventTimestamp(timestamp: number, locale = 'de-DE'): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

type TranslateFn = (key: TranslationKey, params?: Record<string, string | number>) => string;

export function dealMethodLabel(method: unknown, t: TranslateFn): string {
  if (method === 'icm') return t('deal.icmChop');
  if (method === 'chip') return t('deal.chipChop');
  if (method === 'even') return t('deal.evenChop');
  return typeof method === 'string' ? method : '';
}

/**
 * Formats a single event as compact text with emojis (WhatsApp-friendly).
 * @param event The event to format
 * @param playerNameMap Map from player ID to display name
 * @param translator Optional translation function. Defaults to the timestamp locale.
 */
export function formatEventAsText(
  event: TournamentEvent,
  playerNameMap: Record<string, string>,
  translator?: TranslateFn,
  locale = 'de-DE',
): string {
  const time = formatEventTimestamp(event.timestamp, locale);
  const t: TranslateFn = translator ?? ((key, params) => translate(key, params, locale.startsWith('en') ? 'en' : 'de'));
  const playerName = (id: unknown) =>
    typeof id === 'string' ? (playerNameMap[id] ?? id) : String(id ?? '');

  switch (event.type) {
    case 'player_eliminated': {
      const name = playerName(event.data.playerId);
      const eliminator = event.data.eliminatorId
        ? ` (${t('event.by')} ${playerName(event.data.eliminatorId)})`
        : '';
      const placement = event.data.placement != null
        ? ` → ${t('event.place')} ${event.data.placement}`
        : '';
      return `${time} ${t('event.playerEliminated', { name, eliminator, placement })}`;
    }
    case 'rebuy_taken':
      return `${time} ${t('event.rebuyTaken', { name: playerName(event.data.playerId) })}`;
    case 'addon_taken':
      return `${time} ${t('event.addonTaken', { name: playerName(event.data.playerId) })}`;
    case 'level_start':
      if (typeof event.data.breakLabel === 'string') {
        return `${time} ${t('event.breakStart', { label: breakLabel(event.data.breakLabel, t) })}`;
      }
      return `${time} ${t('event.levelStart', { level: typeof event.data.levelNumber === 'number' ? event.data.levelNumber : event.levelIndex + 1 })}`;
    case 'timer_paused':
      return `${time} ${t('event.timerPaused')}`;
    case 'timer_resumed':
      return `${time} ${t('event.timerResumed')}`;
    case 'break_extended':
      return `${time} ${t('event.breakExtended', { seconds: String(event.data.seconds ?? 0) })}`;
    case 'break_skipped':
      return `${time} ${t('event.breakSkipped')}`;
    case 'tournament_started':
      return `${time} ${t('event.tournamentStarted')}`;
    case 'tournament_finished':
      return `${time} ${t('event.tournamentFinished')}`;
    case 'player_reinstated':
      return `${time} ${t('event.playerReinstated', { name: playerName(event.data.playerId) })}`;
    case 'late_registration':
      return `${time} ${t('event.lateRegistration', { name: playerName(event.data.playerId) })}`;
    case 're_entry':
      return `${time} ${t('event.reEntry', { name: playerName(event.data.playerId) })}`;
    case 'dealer_advanced':
      return `${time} ${t('event.dealerAdvanced')}`;
    case 'table_move':
      return `${time} ${t('event.tableMove', { name: playerName(event.data.playerId) })}`;
    case 'table_dissolved':
      return `${time} ${t('event.tableDissolved', { table: String(event.data.tableNumber ?? '') })}`;
    case 'call_the_clock_started':
      return `${time} ${t('event.callTheClockStarted')}`;
    case 'call_the_clock_expired':
      return `${time} ${t('event.callTheClockExpired')}`;
    case 'level_skip_forward':
      return `${time} ${t('event.levelSkipForward')}`;
    case 'level_skip_backward':
      return `${time} ${t('event.levelSkipBackward')}`;
    case 'deal_accepted':
      return `${time} ${t('event.dealAccepted', { method: dealMethodLabel(event.data.method, t) })}`;
    default:
      return `${time} ${event.type}`;
  }
}
