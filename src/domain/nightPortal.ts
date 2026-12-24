import { validNightDate } from './nightCalendar';
import { isRecord } from './remoteProtocol';

interface Score {
  rank: number;
  name: string;
  points: number;
  wins: number;
  knockouts: number;
}

/** Host-side input only. Never publish this object directly. */
export interface NightPublic {
  title: string;
  date: string;
  clock: {
    running: boolean;
    seconds: number;
    small: number;
    big: number;
    ante: number;
    nextSmall: number;
    nextBig: number;
    breakIn: number;
    level: number;
    isBreak: boolean;
    elapsed: number;
    finished: boolean;
    startIn: number;
  };
  active: number;
  total: number;
  scores: Score[];
  tables: string[][];
  playing?: boolean | undefined;
  handOpen?: boolean | undefined;
  ready: number[];
  hand: number;
  handNumber?: number | undefined;
}

export type Answer = 'yes' | 'maybe' | 'no';
export interface Reply {
  name: string;
  answer: Answer;
  status: 'pending' | 'accepted' | 'declined';
}

export type Role =
  | { kind: 'guest' }
  | { kind: 'member'; name: string }
  | { kind: 'table'; table: number }
  | { kind: 'assistant' };

export interface NightAccess {
  plan: boolean;
  standings: boolean;
}

export interface NightView {
  title: string;
  date: string;
  clock: NightPublic['clock'];
  active: number;
  total: number;
  scores: Score[];
  role: Role['kind'];
  personal: { name: string; rank: number; score: Score | null; table: number; seat: number } | null;
  reply: Reply | null;
  table: number;
  hand: number;
  handNumber?: number | undefined;
  ready: boolean;
  revision: number;
}

export type PortalAction =
  | { kind: 'ready'; hand: number }
  | { kind: 'reply'; name: string; answer: Answer }
  | { kind: 'start' | 'pause' };

export function parseNightInvite(hash: string) {
  if (hash.length > 80) return null;
  const match = /^#club=(PKR-[A-HJ-NP-Z2-9]{8})&s=([A-Za-z0-9_-]{22})&v=1$/.exec(hash);
  return match ? { host: match[1]!, secret: match[2]! } : null;
}

export function buildNightInvite(host: string, secret: string) {
  return window.location.origin + import.meta.env.BASE_URL + '#club=' + host + '&s=' + secret + '&v=1';
}

export function validNightText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max
    && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value);
}

export function portalName(value: unknown): value is string {
  return validNightText(value, 40) && !!value.trim() && value.trim() === value;
}

function integer(value: unknown, max = 1_000_000_000): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function answer(value: unknown): value is Answer {
  return value === 'yes' || value === 'no' || value === 'maybe';
}

export function validAction(data: unknown): data is PortalAction {
  if (!isRecord(data)) return false;
  const count = Object.keys(data).length;
  if (data.kind === 'reply') return count === 3 && portalName(data.name) && answer(data.answer);
  if (data.kind === 'ready') return count === 2 && integer(data.hand);
  return count === 1 && (data.kind === 'start' || data.kind === 'pause');
}

export function hasTable(state: NightPublic, table: number) {
  return state.playing !== false && state.tables.length > 1 && Number.isInteger(table) && (state.tables[table - 1]?.length ?? 0) > 1;
}

function canConfirm(state: NightPublic, table: number) {
  return state.handOpen !== false && state.clock.startIn === 0 && hasTable(state, table);
}

export function mayUse(role: Role, data: PortalAction, state: NightPublic) {
  if (data.kind === 'reply') {
    return role.kind === 'guest' || (role.kind === 'member' && role.name === data.name);
  }
  if (data.kind === 'ready') {
    return role.kind === 'table' && canConfirm(state, role.table)
      && data.hand === state.hand && !state.ready.includes(role.table);
  }
  return role.kind === 'assistant' && !state.clock.finished && state.clock.startIn === 0 && (data.kind === 'pause') === state.clock.running;
}

function scoreOnly(row: Score): Score {
  return { name: row.name, rank: row.rank, points: row.points, wins: row.wins, knockouts: row.knockouts };
}

/** Use an explicit allowlist at every depth, including clock and standings. */
export function nightView(data: NightPublic, role: Role, access: NightAccess, reply: Reply | null, revision: number): NightView {
  const { running, seconds, small, big, ante, nextSmall, nextBig, breakIn, level, isBreak, elapsed, finished, startIn } = data.clock;
  const table = role.kind === 'table' ? role.table : 0;
  let personal: NightView['personal'] = null;
  if (role.kind === 'member') {
    const index = data.playing === false ? -1 : data.tables.findIndex(t => t.includes(role.name));
    const score = data.scores.find(row => row.name === role.name);
    personal = {
      name: role.name, rank: score?.rank ?? 0, score: score ? scoreOnly(score) : null,
      table: index + 1, seat: (data.tables[index]?.indexOf(role.name) ?? -1) + 1,
    };
  }
  const assigned = canConfirm(data, table);
  const ownReply = reply && (role.kind === 'guest' || role.kind === 'member' && role.name === reply.name)
    ? { name: reply.name, answer: reply.answer, status: reply.status } : null;
  return {
    title: access.plan && validNightText(data.title, 80) ? data.title : '',
    date: access.plan && validNightDate(data.date) ? data.date : '',
    clock: { running, seconds, small, big, ante, nextSmall, nextBig, breakIn, level, isBreak, elapsed, finished, startIn },
    active: data.active, total: data.total,
    scores: access.standings ? data.scores.slice(0, 96).filter(s => portalName(s.name)).map(scoreOnly) : [],
    role: role.kind, personal, reply: ownReply, table, hand: assigned ? data.hand : 0,
    ...(assigned && data.handNumber !== undefined ? { handNumber: data.handNumber } : {}),
    ready: assigned && data.ready.includes(table), revision,
  };
}

function validScore(row: unknown): row is Score {
  return isRecord(row) && Object.keys(row).length === 5 && portalName(row.name) && integer(row.rank, 96) && row.rank > 0
    && typeof row.points === 'number' && Number.isFinite(row.points) && Math.abs(row.points) < 1e12
    && integer(row.wins) && integer(row.knockouts);
}

export function validNightClock(clock: unknown): clock is NightPublic['clock'] {
  return isRecord(clock)
    && [clock.running, clock.isBreak, clock.finished].every(v => typeof v === 'boolean')
    && [clock.seconds, clock.small, clock.big, clock.ante, clock.nextSmall, clock.nextBig, clock.level,
      clock.elapsed, clock.startIn].every(v => integer(v)) && (clock.breakIn === -1 || integer(clock.breakIn));
}

export function validNightView(data: unknown): data is NightView {
  if (!isRecord(data) || Object.keys(data).length !== (data.handNumber === undefined ? 13 : 14)
    || !validNightText(data.title, 80) || (data.date !== '' && !validNightDate(data.date))
    || !integer(data.active, 96) || !integer(data.total, 96) || data.active > data.total || !integer(data.revision)
    || !Array.isArray(data.scores) || data.scores.length > 96 || !data.scores.every(validScore)) return false;
  const { clock, role, personal, reply } = data;
  if (!validNightClock(clock) || Object.keys(clock).length !== 13) return false;
  if (role !== 'guest' && role !== 'member' && role !== 'table' && role !== 'assistant') return false;
  if (role === 'member' ? !isRecord(personal) || Object.keys(personal).length !== 5 || !portalName(personal.name)
    || !integer(personal.rank) || !integer(personal.table, 96) || !integer(personal.seat, 96)
    || (personal.table === 0) !== (personal.seat === 0)
    || (personal.score === null ? personal.rank !== 0
      : !validScore(personal.score) || personal.score.name !== personal.name || personal.rank !== personal.score.rank)
    : personal !== null) return false;
  if (reply !== null && (!isRecord(reply) || Object.keys(reply).length !== 3 || !portalName(reply.name)
    || !answer(reply.answer) || (reply.status !== 'pending' && reply.status !== 'accepted' && reply.status !== 'declined')
    || (role !== 'guest' && (role !== 'member' || !isRecord(personal) || personal.name !== reply.name)))) return false;
  if (!integer(data.hand) || (data.handNumber !== undefined &&
    (!integer(data.handNumber) || !data.handNumber || !data.hand))) return false;
  return typeof data.ready === 'boolean' && (!data.ready || data.hand > 0) && integer(data.table, 96)
    && (role === 'table' ? data.table > 0 : data.table === 0 && data.hand === 0 && !data.ready);
}
