import type { GameDay, League, Player, TournamentConfig } from './types';
import { defaultConfig } from './configPersistence';
import { defaultPlayers, DEFAULT_FIELD_LIMIT, MAX_SETUP_PLAYERS } from './players';
import { defaultPayoutForPlayerCount } from './tournament';
import { normalizePlayerName } from './league';

export function regularNames(names: string[]) {
  const seen = new Set<string>();
  return names.map(name => name.trim()).filter(name => {
    const key = normalizePlayerName(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Match by name so a rank bonus or locked seat never moves to a different person.
export function rosterSelection(players: Player[], chosen: string[], limit: number, append: boolean) {
  const existing = new Map(players.map(p => [normalizePlayerName(p.name), p]));
  const names = regularNames(chosen).filter(n => !append || !existing.has(normalizePlayerName(n)));
  const count = names.length + (append ? players.length : 0);
  if (!names.length || count < 2 || count > limit) return null;
  const selected = names.map(name => existing.get(normalizePlayerName(name)) ?? { ...defaultPlayers(1)[0]!, name });
  return append ? [...players, ...selected] : selected;
}

export function latestDay(league: League, days: GameDay[]) {
  // Prefer the active season. For a season opener use the most recent prior roster.
  const own = days.filter(d => d.leagueId === league.id);
  const current = own.filter(d => d.seasonId === league.activeSeasonId);
  return (league.activeSeasonId && current.length ? current : own)
    .reduce<GameDay | undefined>((latest, day) => !latest || day.date >= latest.date ? day : latest, undefined);
}

export function nextGame(league: League, days: GameDay[]): TournamentConfig | null {
  const last = latestDay(league, days);
  if (!last) return null;
  const names = regularNames(last.participants.map(p => p.name));
  if (names.length < 2 || names.length > MAX_SETUP_PLAYERS) return null;
  const defaults = league.defaultConfig;
  const players = defaultPlayers(names.length).map((player, i) => ({ ...player, name: names[i]! }));
  const limit = defaults?.fieldLimit ?? DEFAULT_FIELD_LIMIT;
  const fieldLimit = players.length <= limit ? limit :
    players.length > DEFAULT_FIELD_LIMIT ? MAX_SETUP_PLAYERS : DEFAULT_FIELD_LIMIT;
  return { ...defaultConfig(), ...defaults, leagueId: league.id, name: league.name, players,
    currency: defaults?.currency ?? last.currency ?? 'EUR', fieldLimit,
    dealerIndex: 0, desk: undefined, tables: undefined, waitingNames: undefined, multiTable: undefined, seriesId: undefined,
    payout: defaults?.payout ?? defaultPayoutForPlayerCount(players.length) };
}
