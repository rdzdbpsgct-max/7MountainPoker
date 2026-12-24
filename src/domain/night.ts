import { generateId, normalizePlayerName } from './helpers';
import { defaultNightRules, isNightGame, isNightRules, nightGroups, nightScores, startNightGame } from './nightGame';
import type { NightGameState, NightPlayer, NightRules } from './nightGame';
import { makeClock, newClock, restartClock, validClock } from './nightClock';
import type { NightClockState } from './nightClock';
import type { Answer } from './nightPortal';
import type { GameDay, League } from './types';

export type Attendance = Answer | 'here';
export interface Guest extends NightPlayer { answer: Attendance }
export interface Round {
  id: string;
  event: string;
  title: string;
  date: string;
  season: string;
  game: NightGameState;
}
export interface Night {
  event: string;
  title: string;
  venue: string;
  date: string;
  repeat: 'once' | 'weekly' | 'monthly';
  season: string;
  house: string;
  notice: string;
  guests: Guest[];
  capacity: number;
  onlyHere: boolean;
  shuffle: boolean;
  stack: number;
  minutes: number;
  rules: NightRules;
  clock: NightClockState;
  game: NightGameState | null;
  history: Round[];
  hand: number;
  ready: number[];
  view: 'simple' | 'advanced' | 'director';
}

export function newNight(): Night {
  return { event: generateId(), title: '', date: '', repeat: 'once', season: '', venue: '', house: '', notice: '',
    guests: [], capacity: 96, onlyHere: false, shuffle: false, stack: 20000, minutes: 90,
    rules: defaultNightRules(), clock: makeClock(), game: null, history: [],
    hand: 1, ready: [], view: 'simple' };
}

export function legalName(value: unknown, max = 40): value is string {
  return typeof value === 'string' && value.length <= max && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value);
}

function integer(n: unknown, max: number, min = 1): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}

export function validNight(value: unknown): value is Night {
  const n = value as Night;
  const id = (v: string) => legalName(v, 120) && !!v;
  return !!n && id(n.event) && legalName(n.title, 80) && legalName(n.season) && legalName(n.venue, 120)
    && legalName(n.notice, 160) && typeof n.house === 'string' && n.house.length <= 2000
    && (n.date === '' || (typeof n.date === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(n.date) && Number.isFinite(Date.parse(n.date))))
    && ['once','weekly','monthly'].includes(n.repeat) && ['simple','advanced','director'].includes(n.view)
    && typeof n.onlyHere === 'boolean' && typeof n.shuffle === 'boolean'
    && integer(n.capacity, 96, 2) && integer(n.stack, 1000000000) && integer(n.minutes, 1440)
    && Array.isArray(n.guests) && n.guests.length <= 192
    && n.guests.every(g => g && legalName(g.name) && !!g.name && g.name.trim() === g.name
      && (g.team === undefined || legalName(g.team, 30)) && ['yes','no','maybe','here'].includes(g.answer))
    && new Set(n.guests.map(g => normalizePlayerName(g.name))).size === n.guests.length
    && validClock(n.clock) && isNightRules(n.rules) && (n.game === null || (isNightGame(n.game) && !n.game.finished))
    && integer(n.hand, 1000000000) && Array.isArray(n.ready) && n.ready.every(i => integer(i, 96))
    && new Set(n.ready).size === n.ready.length
    && Array.isArray(n.history) && n.history.every(r => r && id(r.id) && id(r.event)
      && legalName(r.title, 80) && legalName(r.season) && typeof r.date === 'string' && Number.isFinite(Date.parse(r.date))
      && isNightGame(r.game) && r.game.finished)
    && new Set(n.history.map(r => r.id)).size === n.history.length;
}

// Preserve existing teams on RSVP. A new confirmation joins the back of the queue.
export function respond(guests: Guest[], name: string, answer: Attendance) {
  const key = normalizePlayerName(name);
  if (!key || !legalName(name.trim())) return guests;
  const found = guests.find(g => normalizePlayerName(g.name) === key);
  if (!found) return guests.length < 192 ? [...guests, { name: name.trim(), answer }] : guests;
  const next = { ...found, answer };
  if ((found.answer === 'no' || found.answer === 'maybe') && (answer === 'yes' || answer === 'here')) {
    return [...guests.filter(g => g !== found), next];
  }
  return guests.map(g => g === found ? next : g);
}

export function field(n: Night) {
  const queue = n.guests.filter(g => g.answer === 'here' || (!n.onlyHere && g.answer === 'yes'));
  return { players: queue.slice(0, n.capacity).map(({ name, team }) => ({ name, team: team?.trim() })),
    waiting: queue.slice(n.capacity) };
}

export function nightTables(game: NightGameState) {
  return nightGroups(game).filter(g => g.length);
}

export function beginNightRound(n: Night, now = Date.now()): Night {
  if (n.game) return n;
  const { players } = field(n);
  if (n.shuffle) {
    for (let i = players.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [players[i], players[j]] = [players[j]!, players[i]!];
    }
  }
  const clock = restartClock(n.clock, (n.clock.timer.startedAt ?? 0) <= now);
  return resetHand({ ...n, game: startNightGame(players, n.rules, n.stack), clock });
}

export function resetHand(n: Night) {
  return { ...n, hand: n.hand + 1, ready: [] };
}

export function recordReady(n: Night, table: number, hand: number): Night {
  if (!n.game || n.hand !== hand || n.ready.includes(table) || (nightTables(n.game)[table - 1]?.length ?? 0) < 2) return n;
  return { ...n, ready: [...n.ready, table] };
}

export function finishNightRound(n: Night, game: NightGameState, date = new Date()): Night {
  if (!n.game || !game.finished || !isNightGame(game)) throw new Error('Unconfirmed round');
  const round = { event: n.event, title: n.title, season: n.season, id: generateId(), date: date.toISOString(), game };
  return resetHand({ ...n, history: [...n.history, round], game: null,
    clock: restartClock(n.clock), rules: { ...n.rules, champion: '', lastLonger: [] } });
}

export function nextNight(n: Night): Night {
  if (n.game) return n;
  let date = '';
  if (n.date && n.repeat !== 'once') {
    const next = new Date(n.date);
    if (n.repeat === 'weekly') next.setDate(next.getDate() + 7);
    else {
      const day = next.getDate();
      next.setDate(1);
      next.setMonth(next.getMonth() + 2, 0);
      next.setDate(Math.min(next.getDate(), day));
    }
    date = new Date(next.getTime() - next.getTimezoneOffset() * 60000).toISOString().slice(0,16);
  }
  return resetHand({ ...n, event: generateId(), date, notice: '', clock: { ...newClock(n.clock.levels), audio: n.clock.audio },
    guests: n.guests.map(g => ({ ...g, answer: 'maybe' })) });
}

export interface Standing {
  name: string;
  points: number;
  wins: number;
  knockouts: number;
  appearances: number;
  best: number;
  streak: number;
}

export function compareStandings(a: Standing, b: Standing) {
  return b.points - a.points || b.wins - a.wins || b.knockouts - a.knockouts
    || (a.best || 999) - (b.best || 999);
}

export function nightStandings(games: NightGameState[], teams = false) {
  const map = new Map<string, Standing>();
  for (const game of games) {
    const played = new Set<string>();
    for (const s of nightScores(game)) {
      const name = teams ? s.team : s.name;
      if (!name) continue;
      const key = normalizePlayerName(name);
      const row = map.get(key) ?? { name, points: 0, wins: 0, knockouts: 0, appearances: 0, best: 0, streak: 0 };
      row.points += s.points;
      row.knockouts += s.knockouts;
      if (s.place === 1) row.wins++;
      if (s.place && (!row.best || row.best > s.place)) row.best = s.place;
      if (!played.has(key)) {
        row.appearances++;
        if (game.finished) row.streak = s.place === 1 ? row.streak + 1 : 0;
      }
      played.add(key);
      map.set(key, row);
    }
    if (game.finished) for (const [key, row] of map) if (!played.has(key)) row.streak = 0;
  }
  const sorted = Array.from(map.values()).sort((a,b) => compareStandings(a,b) || a.name.localeCompare(b.name));
  let rank = 0;
  return sorted.map((row, i) => {
    if (!i || compareStandings(sorted[i-1]!, row)) rank = i+1;
    return { ...row, rank };
  });
}

export function nightDay(round: Round, league: League): GameDay {
  const points = new Map(league.pointSystem.entries.map(row => [row.place, row.points]));
  const participants = nightScores(round.game).map(score => {
    const nightBonus = score.entryPoints + score.koPoints + score.championPoints;
    return { name: score.name, knockouts: score.knockouts, place: score.place, nightBonus,
      points: (points.get(score.place) ?? 0) + nightBonus, buyIn: 0, rebuys: 0, addOnCost: 0, payout: 0, netBalance: 0,
      eliminatedBy: round.game.events.find(e => e.out === score.name)?.by || undefined };
  });
  return { id: 'night-' + round.id, leagueId: league.id, seasonId: league.activeSeasonId,
    date: round.date, label: round.title || undefined, participants, totalPrizePool: 0, totalBuyIns: 0, cashBalance: 0 };
}
