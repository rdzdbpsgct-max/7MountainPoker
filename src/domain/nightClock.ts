import type { Level, TimerState } from './types';
import { generateBlindStructure, type BlindSpeed } from './blinds';
import { timerAt } from './timer';
import { generateId } from './helpers';

export interface NightClockState {
  levels: Level[];
  timer: TimerState;
  targetAt?: number | undefined;
  mealAt?: number | undefined;
  mealId?: string | undefined;
  audio?: 'tone' | 'off' | 'voice' | undefined;
  shot?: { player: string; endAt: number } | undefined;
  banks?: { player: string; left: number }[] | undefined;
}

const seconds = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 86400;
const timestamp = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 8640000000000000;
const amount = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000_000;

export function validNightLevels(levels: Level[]) {
  return Array.isArray(levels) && levels.length >= 1 && levels.length <= 60 &&
    levels[0]?.type === 'level' && levels[levels.length - 1]?.type === 'level' &&
    levels.every(l => l && typeof l.id === 'string' && l.id.length > 0 && l.id.length <= 128 &&
      (l.label === undefined || (typeof l.label === 'string' && l.label.length <= 100)) &&
      seconds(l.durationSeconds) && l.durationSeconds >= 1 && Number.isInteger(l.durationSeconds) &&
      (l.ante === undefined || amount(l.ante)) &&
      (l.type === 'break' ? (l.smallBlind === undefined || amount(l.smallBlind)) && (l.bigBlind === undefined || amount(l.bigBlind))
        : l.type === 'level' && amount(l.smallBlind) && l.smallBlind > 0 && amount(l.bigBlind) && l.bigBlind > l.smallBlind)) &&
    new Set(levels.map(l => l.id)).size === levels.length;
}

export function validClock(input: unknown): input is NightClockState {
  const c = input as NightClockState;
  if (!c?.timer || !validNightLevels(c.levels)) return false;
  const t = c.timer;
  return Number.isInteger(t.currentLevelIndex) && !!c.levels[t.currentLevelIndex] &&
    seconds(t.remainingSeconds) && timestamp(t.elapsedSeconds ?? 0) && timestamp(t.levelStartSeconds ?? 0) &&
    (t.status === 'running'
      ? timestamp(t.startedAt) && seconds(t.remainingAtStart)
      : (t.status === 'paused' || t.status === 'stopped') && t.startedAt === null && t.remainingAtStart === null) &&
    (c.targetAt === undefined || timestamp(c.targetAt)) && (c.mealAt === undefined || timestamp(c.mealAt)) &&
    (c.mealId === undefined || (c.mealAt !== undefined && c.levels.some(l => l.type === 'break' && l.id === c.mealId))) &&
    (c.audio === undefined || ['off', 'tone', 'voice'].includes(c.audio)) &&
    (c.shot === undefined || (typeof c.shot?.player === 'string' && c.shot.player.length <= 40 && timestamp(c.shot?.endAt))) &&
    (c.banks === undefined || (Array.isArray(c.banks) && c.banks.length <= 96 &&
      c.banks.every(b => typeof b?.player === 'string' && b.player.length <= 40 && amount(b.left) && b.left <= 60 && b.left % 15 === 0) &&
      new Set(c.banks.map(b => b.player)).size === c.banks.length));
}

export function presetLevels(speed: BlindSpeed = 'normal', startingChips = 20000) {
  return generateBlindStructure({ speed, startingChips, anteEnabled: false });
}

export function newClock(levels: Level[], startAt?: number): NightClockState {
  const duration = levels[0]!.durationSeconds;
  return { levels, timer: { currentLevelIndex: 0, remainingSeconds: duration, elapsedSeconds: 0,
    startedAt: startAt ?? null, remainingAtStart: startAt === undefined ? null : duration,
    status: startAt === undefined ? 'stopped' : 'running' } };
}

export function makeClock(running = false): NightClockState {
  return newClock(presetLevels(), running ? Date.now() : undefined);
}

export function restartClock(c: NightClockState, running = false): NightClockState {
  const now = Date.now();
  const start = c.timer.startedAt;
  return { ...newClock(c.levels, running ? now : start && start > now ? start : undefined),
    audio: c.audio, targetAt: c.targetAt && c.targetAt > now ? c.targetAt : undefined,
    mealAt: c.mealAt && c.mealAt > now ? c.mealAt : undefined,
    mealId: c.mealAt && c.mealAt > now ? c.mealId : undefined };
}

// Timed formats keep the last blinds until the cap, independent of manual jumps.
export function nightTimer(c: NightClockState, now: number, timed = 0): TimerState {
  const { timer, levels } = c;
  if (!timed) return timerAt(timer, levels, now, true);
  const elapsedMs = Math.round((timer.elapsedSeconds ?? 0) * 1000);
  const offsetMs = timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt);
  const used = (elapsedMs + offsetMs) / 1000;
  if (used >= timed) {
    // At an exact boundary the next level never starts. Keep the last active
    // blinds visible while the table finishes its final hand.
    const lastMs = (timer.startedAt ?? now) + Math.max(0, timed * 1000 - elapsedMs - 1);
    const last = timerAt(timer, levels, lastMs, true);
    return { ...last, status: 'stopped', startedAt: null, remainingAtStart: null, elapsedSeconds: timed, remainingSeconds: 0 };
  }
  const live = timerAt(timer, levels, now, true);
  if (live.remainingSeconds === 0 && timer.status === 'running') {
    return { ...live, status: 'running', startedAt: now, remainingAtStart: timed - used, remainingSeconds: timed - used, elapsedSeconds: used };
  }
  return live;
}

export function clockView(c: NightClockState, now: number, timed = 0) {
  const t = nightTimer(c, now, timed);
  const index = t.currentLevelIndex;
  const l = c.levels[index]!;
  const future = c.levels.slice(index + 1);
  const nextIndex = future.findIndex(f => f.type === 'level');
  const pause = future.findIndex(f => f.type === 'break');
  const elapsed = Math.floor(t.elapsedSeconds ?? 0);
  const startIn = Math.ceil(Math.max(0, (t.startedAt ?? now) - now) / 1000);
  const left = timed ? Math.max(0, timed - elapsed) : Infinity;
  const seconds = timed && !future.length ? left : Math.min(left, Math.ceil(t.remainingSeconds));
  const next = nextIndex >= 0 && seconds + sumSeconds(future.slice(0, nextIndex)) < left ? future[nextIndex] : undefined;
  const untilBreak = pause < 0 ? -1 : seconds + sumSeconds(future.slice(0, pause));
  return {
    running: t.status === 'running' && !startIn, seconds, index, small: l.smallBlind ?? 0, big: l.bigBlind ?? 0,
    ante: l.ante ?? 0, nextSmall: next?.smallBlind ?? 0, nextBig: next?.bigBlind ?? 0,
    breakIn: untilBreak >= left ? -1 : untilBreak, isBreak: l.type === 'break', elapsed,
    level: c.levels.slice(0, index + 1).filter(x => x.type === 'level').length,
    finished: seconds === 0, startIn, total: timed ? left : seconds + sumSeconds(future),
  };
}

function anchor(t: TimerState, remaining: number, running: boolean, now: number): TimerState {
  return { ...t, remainingSeconds: remaining, status: !remaining ? 'stopped' : running ? 'running' : 'paused',
    startedAt: running && remaining ? now : null, remainingAtStart: running && remaining ? remaining : null };
}

export function pauseClock(c: NightClockState, timed = 0, now = Date.now()): NightClockState {
  const t = nightTimer(c, now, timed);
  const paused = anchor(t, t.remainingSeconds, false, now);
  if (t.startedAt !== null && t.startedAt > now && !t.elapsedSeconds) paused.status = 'stopped';
  return { ...c, timer: paused };
}

export function resumeClock(c: NightClockState, now = Date.now()): NightClockState {
  if (c.timer.status === 'running' && c.timer.startedAt! <= now) return c;
  return { ...c, timer: anchor(c.timer, c.timer.remainingSeconds, true, now) };
}

export function adjustClock(c: NightClockState, kind: 'time' | 'jump', amount: number, timed = 0, now = Date.now()) {
  const t = nightTimer(c, now, timed);
  if ((t.startedAt ?? 0) > now || t.remainingSeconds <= 0) return c;
  const index = t.currentLevelIndex + (kind === 'jump' ? amount : 0);
  const l = c.levels[index];
  if (!l) return c;
  if (timed && kind === 'time' && index === c.levels.length - 1) return c;
  const duration = kind === 'time' ? Math.min(86400, Math.max(1, t.remainingSeconds + amount)) : l.durationSeconds;
  const levelStartSeconds = kind === 'jump' ? t.elapsedSeconds : t.levelStartSeconds;
  return { ...c, timer: anchor({ ...t, currentLevelIndex: index, levelStartSeconds }, duration, t.status === 'running', now) };
}

// Use local calendar days so a target can cross midnight, including DST changes.
export function nextNightTime(text: string, from: number) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return null;
  const h = Number(text.slice(0, 2));
  const m = Number(text.slice(3));
  const current = new Date(from);
  const target = new Date(from);
  target.setHours(h, m, 0, 0);
  const matches = (time: Date) => time.getHours() === h && time.getMinutes() === m;
  if (target.getTime() > from && matches(target)) return target.getTime();
  // Build tomorrow independently of a missing spring hour. Reject a gap
  // still ahead of the host instead of silently shifting the requested time.
  if (!matches(target) && h * 60 + m > current.getHours() * 60 + current.getMinutes()) return null;
  const tomorrow = new Date(from);
  tomorrow.setDate(current.getDate() + 1);
  tomorrow.setHours(h, m, 0, 0);
  // Date.setHours chooses the first occurrence of a repeated autumn hour.
  const shift = tomorrow.getTimezoneOffset() - target.getTimezoneOffset();
  if (shift > 0) {
    const second = new Date(target.getTime() + shift * 60000);
    if (second.getTime() > from && matches(second)) return second.getTime();
  }
  return matches(tomorrow) ? tomorrow.getTime() : null;
}

function sumSeconds(levels: Level[]) {
  return levels.reduce((total, l) => total + l.durationSeconds, 0);
}

// Preserve break lengths. Spread the available play time proportionally with
// cumulative rounding, so every second is assigned exactly once.
function fit(levels: Level[], budget: number): Level[] | null {
  const free = budget - sumSeconds(levels.filter(l => l.type === 'break'));
  const play = levels.filter(l => l.type === 'level');
  if (!play.length) return free === 0 ? levels : null;
  if (free < 30 * play.length || free > 86400 * play.length) return null;
  let span = sumSeconds(play);
  let left = free;
  // Pin the shortest levels at the minimum before distributing the rest.
  const fixed = new Set<Level>();
  for (const l of play.sort((a, b) => a.durationSeconds - b.durationSeconds)) {
    if (left * l.durationSeconds >= 30 * span) break;
    fixed.add(l);
    left -= 30;
    span -= l.durationSeconds;
  }
  const result = levels.map(l => {
    if (l.type === 'break') return l;
    if (fixed.has(l)) return { ...l, durationSeconds: 30 };
    const durationSeconds = Math.round(left * l.durationSeconds / span);
    left -= durationSeconds;
    span -= l.durationSeconds;
    return { ...l, durationSeconds };
  });
  return result.every(l => l.durationSeconds >= 30 && l.durationSeconds <= 86400) ? result : null;
}

export function fitNight(levels: Level[], start: number, target: number, meal?: number, mealMinutes = 20) {
  const budget = Math.round((target - start) / 1000);
  if (!Number.isFinite(budget) || budget <= 0) return null;
  if (meal === undefined) return fit(levels, budget);
  if (!Number.isFinite(meal) || meal <= start || meal >= target) return null;
  const play = levels.filter(l => l.type === 'level');
  if (play.length < 2 || !Number.isInteger(mealMinutes) || mealMinutes < 1 || mealMinutes > 180) return null;
  const before = Math.round((meal - start) / 1000);
  const after = budget - before - mealMinutes * 60;
  if (after < 30 || before < 30) return null;
  const split = Math.max(1, Math.min(play.length - 1, Math.round(play.length * before / (before + after))));
  const prefix = fit(play.slice(0, split), before);
  const suffix = fit(play.slice(split), after);
  if (!prefix || !suffix) return null;
  return [...prefix, { type: 'break' as const, id: generateId(), durationSeconds: mealMinutes * 60 }, ...suffix];
}

// Preserve a fixed break when reflowing an existing plan, including after
// a cancelled countdown. A newly requested meal is handled by fitNight.
export function refitLevels(levels: Level[], start: number, target: number, mealAt?: number, mealId?: string) {
  const meal = levels.findIndex(l => l.type === 'break' && l.id === mealId);
  if (meal < 0 || !mealAt) return fitNight(levels, start, target);
  const before = fit(levels.slice(0, meal), Math.round((mealAt - start) / 1000));
  const pause = levels[meal]!;
  const after = fit(levels.slice(meal + 1), Math.round((target - mealAt) / 1000) - pause.durationSeconds);
  return before && after ? [...before, pause, ...after] : null;
}

export function fitFuture(c: NightClockState, now: number, target: number) {
  const t = nightTimer(c, now);
  const start = Math.max(now, t.startedAt ?? 0) + t.remainingSeconds * 1000;
  const index = t.currentLevelIndex + 1;
  const future = c.levels.slice(index);
  // Older schedules have no ID and their first break was the meal.
  const mealId = c.mealId ?? c.levels.find(l => l.type === 'break')?.id;
  const levels = refitLevels(future, start, target, c.mealAt, mealId);
  if (!levels || !future.some(l => l.type === 'level')) return null;
  return { ...c, levels: [...c.levels.slice(0, index), ...levels], targetAt: target };
}

export function bankSeconds(c: NightClockState, player: string) {
  const banks = c.banks ?? [];
  return banks.find(b => b.player === player)?.left ?? (banks.length >= 96 ? 0 : 60);
}

export function spendBank(c: NightClockState, now: number) {
  const shot = c.shot;
  if (!shot || shot.endAt <= now) return c;
  const banks = c.banks ?? [];
  const left = bankSeconds(c, shot.player);
  if (left < 15 || !timestamp(shot.endAt + 15000)) return c;
  return { ...c, banks: [...banks.filter(b => b.player !== shot.player), { player: shot.player, left: left - 15 }],
    shot: { ...shot, endAt: shot.endAt + 15000 } };
}
