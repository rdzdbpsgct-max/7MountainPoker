import { generatePlayerId, normalizePlayerName as key } from './helpers';
import { getCached, saveAtomically, setCached } from './storage';
import type { GameDay, League, Player, RegisteredPlayer, TournamentResult } from './types';

type Named = { name: string };
type Alias = { source: string; target: string };

// Only different seats count as different people. Re-entries share a root ID.
function conflicts<T extends Named>(rows: T[], resolve: (name: string) => string, seatId?: (player: T) => string) {
  const seen = new Map<string, string>();
  const blocked = new Set<string>();
  for (const row of rows) {
    const name = key(resolve(row.name));
    const seat = seatId ? seatId(row) : key(row.name);
    if (seen.has(name) && seen.get(name) !== seat) blocked.add(name);
    seen.set(name, seat);
  }
  return blocked;
}

const seatId = (player: Player) => player.originalPlayerId ?? player.id;
const validCorrections = (league: League) => Array.isArray(league.corrections)
  ? league.corrections.filter(c => typeof c?.playerName === 'string') : [];

function readProfiles(players: RegisteredPlayer[], history: TournamentResult[], days: GameDay[], leagues: League[]) {
  // Always map original names directly to one display name. No recursive aliases.
  const aliases = new Map<string, Alias>();
  for (const p of players) {
    if (typeof p.profileName === 'string' && p.profileName.trim()) {
      aliases.set(key(p.name), { source: p.name, target: p.profileName.trim() });
    }
  }
  const lookup = (name: string) => aliases.get(key(name))?.target ?? name;
  const blocked = new Set<string>();
  if (aliases.size) {
    // A later import or a new game may disprove an earlier assignment.
    for (const result of history) for (const n of conflicts(result.players, lookup)) blocked.add(n);
    for (const day of days) for (const n of conflicts(day.participants, lookup)) blocked.add(n);
    for (const { target } of aliases.values()) {
      if (key(lookup(target)) !== key(target)) blocked.add(key(target));
    }
  }

  function projection(active?: Player[]) {
    const excluded = active && aliases.size ? conflicts(active, lookup, seatId) : new Set<string>();
    const name = (raw: string) => {
      const target = lookup(raw);
      return blocked.has(key(target)) || excluded.has(key(target)) ? raw : target;
    };
    function participant<T extends Named & { eliminatedBy?: string | undefined }>(row: T) {
      return { ...row, name: name(row.name), ...(typeof row.eliminatedBy === 'string' ? { eliminatedBy: name(row.eliminatedBy) } : {}) };
    }
    return {
      name,
      results: (rows: TournamentResult[]) => !aliases.size ? rows : rows.map(r => ({ ...r, players: r.players.map(participant) })),
      days: (rows: GameDay[]) => !aliases.size ? rows : rows.map(d => ({ ...d, participants: d.participants.map(participant) })),
      league: (league: League) => !aliases.size || !league.corrections ? league : {
        ...league, corrections: validCorrections(league).map(c => ({ ...c, playerName: name(c.playerName) })),
      },
    };
  }

  const view = projection();
  function matches(raw: string, search: string) {
    const q = key(search);
    if (!q || key(raw).includes(q)) return true;
    const target = key(view.name(raw));
    if (target.includes(q)) return true;
    for (const [source, alias] of aliases) {
      if (source.includes(q) && key(view.name(alias.source)) === target) return true;
    }
    return false;
  }

  // Include local manual game days and older results without a registration.
  function groups() {
    const names = new Map<string, string[]>();
    const seen = new Set<string>();
    const add = (name: string) => {
      if (!key(name) || seen.has(key(name))) return;
      seen.add(key(name));
      const target = key(view.name(name));
      const list = names.get(target) ?? [];
      list.push(name.trim());
      names.set(target, list);
    };
    for (const p of players) add(p.name);
    for (const r of history) for (const p of r.players) add(p.name);
    for (const d of days) for (const p of d.participants) add(p.name);
    for (const l of leagues) for (const c of validCorrections(l)) add(c.playerName);
    return [...names.values()].map(sources => ({ name: view.name(sources[0]!), sources }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  return { ...view, groups, matches, projection, aliases, blocked };
}

let last: {
  players: RegisteredPlayer[]; history: TournamentResult[]; days: GameDay[]; leagues: League[];
  profiles: ReturnType<typeof readProfiles>;
} | undefined;

/** Recheck collisions only when persisted records change, never on a clock tick. */
export function playerProfiles() {
  const players = getCached('players');
  const history = getCached('history');
  const days = getCached('gameDays');
  const leagues = getCached('leagues');
  if (!last || last.players !== players || last.history !== history || last.days !== days || last.leagues !== leagues) {
    last = { players, history, days, leagues, profiles: readProfiles(players, history, days, leagues) };
  }
  return last.profiles;
}

export function previewProfileChange(source: string, input: string) {
  const profiles = playerProfiles();
  const groups = profiles.groups();
  const from = groups.find(g => key(g.name) === key(source));
  const destination = groups.find(g => key(g.name) === key(input));
  const merge = !!destination && destination !== from;
  const target = merge ? destination.name : input.trim();
  if (!from || !target || target.length > 50 || target === from.name) return null;
  const names = new Set(from.sources.map(key));
  const involved = new Set([...names, ...(destination?.sources ?? []).map(key)]);
  const changes = (p: Named) => names.has(key(p.name));
  const resolve = (name: string) => involved.has(key(name)) ? target : profiles.name(name);
  const history = getCached('history').filter(r => r.players.some(changes));
  const days = getCached('gameDays').filter(d => d.participants.some(changes));
  const corrections = getCached('leagues').flatMap(validCorrections).filter(c => names.has(key(c.playerName)));
  const checkpoint = getCached('checkpoint');
  const conflict = profiles.blocked.size > 0 ||
    (!names.has(key(target)) && key(profiles.name(target)) !== key(target)) ||
    history.some(r => conflicts(r.players, resolve).has(key(target))) ||
    days.some(d => conflicts(d.participants, resolve).has(key(target))) ||
    conflicts(checkpoint?.config.players ?? [], resolve, seatId).has(key(target));
  return { source: from.name, target, sources: from.sources, conflict, merge,
    tournaments: history.length, gameDays: days.length, corrections: corrections.length, profiles };
}

type Preview = NonNullable<ReturnType<typeof previewProfileChange>>;
const listeners = new Set<() => void>();

export function subscribePlayerProfiles(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function commit(players: RegisteredPlayer[]) {
  await saveAtomically(() => setCached('players', players));
  for (const listener of listeners) listener();
}

export async function saveProfileChange(preview: Preview) {
  const current = previewProfileChange(preview.source, preview.target);
  if (!current || current.conflict || current.profiles !== preview.profiles) throw new Error('Review player names again');
  const names = new Map(current.sources.map(n => [key(n), n]));
  const registered = new Set<string>();
  const players = getCached('players').flatMap(player => {
    if (!names.has(key(player.name))) return [player];
    registered.add(key(player.name));
    return current.target === player.name ? withoutLink(player) : [{ ...player, profileName: current.target }];
  });
  for (const [id, name] of names) {
    if (registered.has(id) || name === current.target) continue;
    // Manual games may lack a registration. Keep this link only until it is removed or played.
    players.push({ id: 'alias_' + generatePlayerId(), name, profileName: current.target,
      createdAt: new Date().toISOString(), lastPlayedAt: '' });
  }
  await commit(players);
}

function withoutLink(player: RegisteredPlayer) {
  if (player.id.startsWith('alias_') && player.lastPlayedAt === '' &&
    !getCached('gameDays').some(day => day.participants.some(p => p.registeredPlayerId === player.id))) return [];
  const copy = { ...player };
  delete copy.profileName;
  return [copy];
}

/** Unlink only this spelling. Later games recorded with the new name stay intact. */
export async function unlinkProfile(alias: Alias) {
  if (playerProfiles().aliases.get(key(alias.source)) !== alias) throw new Error('Stale player name');
  const players = getCached('players').flatMap(p => key(p.name) === key(alias.source) ? withoutLink(p) : [p]);
  await commit(players);
}
