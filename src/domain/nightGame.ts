import type { Language, TranslationKey } from '../i18n/translations';
import { t } from '../i18n/translations';
import { normalizePlayerName } from './helpers';

export const nightFormats = ['classic', 'ko', 'mystery', 'headsUp', 'shootout', 'timed', 'satellite'] as const;
export type NightFormat = typeof nightFormats[number];

export interface NightPlayer {
  name: string;
  team?: string | undefined;
}

export interface NightRules {
  format: NightFormat;
  places: number[];
  entry: number;
  ko: number;
  champion: string;
  championBonus: number;
  prizes: string[];
  mystery: number[];
  tableSize: number;
  seats: number;
  lastLonger: string[];
}

interface Elimination {
  out: string;
  by: string;
  at: number;
}

export interface NightCount {
  name: string;
  chips: number;
}

export interface NightGameState {
  players: NightPlayer[];
  rules: NightRules;
  stack: number;
  events: Elimination[];
  // A pre-shuffled bag keeps each draw stable across undo, reload and replay.
  draws: number[];
  counts?: NightCount[] | undefined;
  countDraft?: { name: string; input: string }[] | undefined;
  finished: boolean;
}

export interface NightScore {
  name: string;
  team: string;
  place: number;
  points: number;
  placePoints: number;
  entryPoints: number;
  koPoints: number;
  championPoints: number;
  knockouts: number;
  prize: string;
  qualified: boolean;
  lastLonger: boolean;
  chips: number;
}

export function defaultNightRules(): NightRules {
  return {
    format: 'classic', places: [10, 7, 5, 4, 3, 2, 1], entry: 0, ko: 0, champion: '', championBonus: 0,
    prizes: [], mystery: [1, 1, 2, 2, 3, 5], tableSize: 8, seats: 1, lastLonger: [],
  };
}

function natural(n: unknown, min = 0, max = 10_000): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}

function text(value: unknown, max: number) {
  return typeof value === 'string' && value.length <= max && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value);
}

function list(value: unknown, accept: (v: unknown) => boolean) {
  return Array.isArray(value) && value.length <= 96 && value.every(accept);
}

export function isNightRules(value: unknown): value is NightRules {
  if (!value || typeof value !== 'object') return false;
  const r = value as NightRules;
  return nightFormats.includes(r.format)
    && list(r.places, x => natural(x)) && list(r.prizes, x => text(x, 80))
    && natural(r.entry) && natural(r.ko) && text(r.champion, 40) && natural(r.championBonus)
    && list(r.mystery, x => natural(x, 1)) && r.mystery.length > 0
    && natural(r.tableSize, 2, 10) && natural(r.seats, 1, 95)
    && list(r.lastLonger, x => text(x, 40));
}

export function nightRulesIssue(players: NightPlayer[], rules: NightRules, stack: number): TranslationKey | null {
  if (!Array.isArray(players) || players.length < 2 || players.length > 96
    || players.some(p => !p || !text(p.name, 40) || !p.name.trim() || p.name !== p.name.trim()
      || (p.team !== undefined && !text(p.team, 30)))
    || new Set(players.map(p => normalizePlayerName(p.name))).size !== players.length) return 'nightGame.badField';
  if (!isNightRules(rules) || !natural(stack, 1, 1_000_000_000)) return 'nightGame.badRules';
  if (rules.format === 'satellite' && rules.seats >= players.length) return 'nightGame.badSeats';
  if (rules.format === 'ko' && rules.ko < 1) return 'nightGame.badKo';
  const names = new Set(players.map(p => p.name));
  if (rules.champion && !names.has(rules.champion)) return 'nightGame.badChampion';
  if (rules.lastLonger.length === 1 || new Set(rules.lastLonger).size !== rules.lastLonger.length
    || rules.lastLonger.some(n => !names.has(n))) return 'nightGame.badSide';
  return null;
}

/** Draw without replacement. Refill only when every ticket has been used. */
function makeDraws(pool: number[], count: number) {
  const values: number[] = [];
  const bag: number[] = [];
  while (values.length < count) {
    if (!bag.length) bag.push(...pool);
    const i = Math.floor(Math.random() * bag.length);
    values.push(bag.splice(i, 1)[0]!);
  }
  return values;
}

export function startNightGame(players: NightPlayer[], rules: NightRules, stack: number): NightGameState {
  const issue = nightRulesIssue(players, rules, stack);
  if (issue) throw new RangeError(issue);
  return {
    players: players.map(p => ({ name: p.name, team: p.team?.trim() ?? '' })),
    rules: { ...rules, places: [...rules.places], prizes: [...rules.prizes],
      mystery: [...rules.mystery], lastLonger: [...rules.lastLonger] },
    stack, events: [], finished: false,
    draws: rules.format === 'mystery' ? makeDraws(rules.mystery, players.length - 1) : [],
  };
}

interface NightTable {
  seats: string[];
  active: string[];
}

function deal(names: string[], rules: NightRules): NightTable[] {
  const count = rules.format === 'headsUp' ? 2 ** (Math.ceil(Math.log2(names.length)) - 1)
    : Math.ceil(names.length / rules.tableSize);
  // Spread byes evenly across the bracket. No table is empty, even with 3, 5, 9… entrants.
  return Array.from({ length: count }, (_, i) => {
    const seats = names.slice(Math.round(i * names.length / count), Math.round((i + 1) * names.length / count));
    return { seats, active: [...seats] };
  });
}

// Ordinary formats balance by moving the last seat of a full table. On a
// break, redistribute only the last table. Replaying a KO restores the same seats.
function balance(round: NightTable[], size: number) {
  const shortest = () => round.reduce((a, b) => a.active.length <= b.active.length ? a : b);
  const remaining = round.reduce((n, table) => n + table.active.length, 0);
  if (remaining <= (round.length - 1) * size) {
    for (const name of round.pop()!.active) shortest().active.push(name);
  }
  const short = shortest();
  const long = round.reduce((a, b) => a.active.length >= b.active.length ? a : b);
  if (long.active.length - short.active.length > 1) short.active.push(long.active.pop()!);
}

/** Only an opponent at the same live table can eliminate a player. */
function stagesFor(game: NightGameState): NightTable[][] | null {
  let round = deal(game.players.map(p => p.name), game.rules);
  const rounds = [round];
  for (const event of game.events) {
    if (!event || !natural(event.at, 0, Number.MAX_SAFE_INTEGER) || event.by === event.out) return null;
    const table = round.find(group => group.active.includes(event.out));
    if (!table || !table.active.includes(event.by)) return null;
    table.active = table.active.filter(n => n !== event.out);
    if (round.length > 1 && game.rules.format !== 'shootout' && game.rules.format !== 'headsUp') {
      balance(round, game.rules.tableSize);
    } else if (round.length > 1 && round.every(m => m.active.length === 1)) {
      round = deal(round.map(m => m.active[0]!), game.rules);
      rounds.push(round);
    }
  }
  return rounds;
}

export function nightStages(game: NightGameState) {
  return stagesFor(game) ?? [];
}

export function nightGroups(game: NightGameState): string[][] {
  const stages = nightStages(game);
  return stages[stages.length - 1]?.map(table => table.active) ?? [];
}

export function nightKnockout(game: NightGameState, out: string, by: string, at = Date.now()): NightGameState {
  if (game.finished) return game;
  const next = { ...game, countDraft: undefined, events: [...game.events, { out, by, at }] };
  return stagesFor(next) ? next : game;
}

export function undoNightKnockout(game: NightGameState): NightGameState {
  if (game.finished || !game.events.length) return game;
  return { ...game, countDraft: undefined, events: game.events.slice(0, -1) };
}

/** Equal stacks use the host's confirmed tie order. No chips may be lost or duplicated. */
function validCounts(game: NightGameState, counts: NightCount[], active: string[]) {
  if (game.rules.format !== 'timed' || !Array.isArray(counts)
    || counts.length !== active.length || active.length < 2) return false;
  const names = new Set(active);
  const total = game.stack * game.players.length;
  let previous = total;
  let sum = 0;
  for (const row of counts) {
    if (!row || !names.delete(row.name) || !natural(row.chips, 0, previous)) return false;
    previous = row.chips;
    sum += row.chips;
  }
  return sum === total;
}

export function finishNightGame(game: NightGameState, counts?: NightCount[]): NightGameState {
  if (game.finished) return game;
  const active = nightGroups(game).flat();
  if (counts !== undefined) {
    if (!validCounts(game, counts, active)) return game;
    return { ...game, countDraft: undefined, counts: counts.map(c => ({ ...c })), finished: true };
  }
  return active.length === 1 ? { ...game, finished: true } : game;
}

export function isNightGame(value: unknown): value is NightGameState {
  if (!value || typeof value !== 'object') return false;
  const g = value as NightGameState;
  if (nightRulesIssue(g.players, g.rules, g.stack) || typeof g.finished !== 'boolean'
    || !Array.isArray(g.events) || g.events.length >= g.players.length
    || !Array.isArray(g.draws) || g.draws.length !== (g.rules.format === 'mystery' ? g.players.length - 1 : 0)) return false;
  const bag: number[] = [];
  for (const draw of g.draws) {
    if (!bag.length) bag.push(...g.rules.mystery);
    const i = bag.indexOf(draw);
    if (i < 0) return false;
    bag.splice(i, 1);
  }
  const active = nightGroups(g).flat();
  if (!active.length) return false;
  if (g.countDraft !== undefined) {
    const names = new Set(active);
    if (g.finished || g.rules.format !== 'timed' || active.length < 2 || !Array.isArray(g.countDraft)
      || g.countDraft.length !== active.length) return false;
    for (const row of g.countDraft) {
      if (!row || !names.delete(row.name) || typeof row.input !== 'string' || !/^\d{0,11}$/.test(row.input)) return false;
    }
  }
  return g.counts === undefined ? (!g.finished || active.length === 1) : g.finished && validCounts(g, g.counts, active);
}

export function nightScores(game: NightGameState): NightScore[] {
  const { rules, players, events } = game;
  const rows = new Map<string, NightScore>();
  const counts = new Map(game.counts?.map((row, i) => [row.name, { ...row, place: i + 1 }]));
  for (const player of players) {
    const count = counts.get(player.name);
    rows.set(player.name, {
      name: player.name, team: player.team ?? '', place: count?.place ?? (game.finished ? 1 : 0),
      chips: count?.chips ?? 0, knockouts: 0, entryPoints: rules.entry,
      points: 0, placePoints: 0, koPoints: 0, championPoints: 0,
      prize: '', qualified: false, lastLonger: false,
    });
  }
  events.forEach((event, index) => {
    const winner = rows.get(event.by)!;
    const loser = rows.get(event.out)!;
    loser.place = players.length - index;
    winner.knockouts++;
    winner.koPoints += game.draws[index] ?? rules.ko;
    if (event.out === rules.champion) winner.championPoints = rules.championBonus;
  });
  const result = Array.from(rows.values()).sort((a, b) => a.place - b.place);
  const contenders = result.filter(p => rules.lastLonger.includes(p.name));
  if (contenders.length > 1 && contenders[1]!.place > 0) contenders[0]!.lastLonger = true;
  for (const row of result) {
    if (row.place) {
      row.placePoints = rules.places[row.place - 1] ?? 0;
      row.prize = rules.prizes[row.place - 1]?.trim() ?? '';
    }
    row.points = row.entryPoints + row.placePoints + row.koPoints + row.championPoints;
    row.qualified = rules.format === 'satellite'
      && (row.place || (players.length - events.length)) <= rules.seats;
  }
  return result;
}

/** Start, each knockout and the confirmed result, without leaking the final stacks into earlier steps. */
export function nightReplay(game: NightGameState): NightGameState[] {
  const snapshots = Array.from({ length: game.events.length + 1 }, (_, step) => ({
    ...game, events: game.events.slice(0, step), finished: false, counts: undefined, countDraft: undefined,
  }));
  return game.finished ? [...snapshots, game] : snapshots;
}

export function nightDemo(language: Language = 'de'): NightGameState {
  const players = Array.from({ length: 6 }, (_, i) => ({
    name: t('logic.defaultPlayerName', { n: i + 1 }, language),
    team: t(i % 2 ? 'nightGame.valley' : 'nightGame.peak', undefined, language),
  }));
  let game = startNightGame(players, {
    ...defaultNightRules(), format: 'headsUp', ko: 2, entry: 1, champion: players[1]!.name, championBonus: 3,
    prizes: [t('nightGame.cup', undefined, language)],
  }, 10_000);
  while (game.events.length < players.length - 1) {
    const match = nightGroups(game).find(g => g.length === 2)!;
    game = nightKnockout(game, match[1]!, match[0]!, 1_800_000_000_000 + 120_000 * game.events.length);
  }
  return finishNightGame(game);
}
