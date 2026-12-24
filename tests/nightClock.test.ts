import {
  adjustClock, clockView, fitFuture, fitNight, makeClock, newClock, nextNightTime,
  pauseClock, restartClock, resumeClock, spendBank, validClock, presetLevels, validNightLevels,
} from '../src/domain/nightClock';
import type { Level } from '../src/domain/types';

const s = 1000;
const start = 10000000;
function play(n: number): Level {
  return { id: String(n), type: 'level', durationSeconds: 60, smallBlind: n, bigBlind: n * 2 };
}
const levels: Level[] = [play(5), { id: 'p', type: 'break', durationSeconds: 30 }, play(10), play(20)];

describe('instant blind clock', () => {
  it('recovers scheduled starts and multiple missed transitions from one anchor', () => {
    const c = newClock(levels, start);
    expect(clockView(c, start - 5*s)).toMatchObject({ startIn: 5, running: false, elapsed: 0 });
    expect(clockView(c, start)).toMatchObject({ running: true, seconds: 60, breakIn: 60, level: 1 });
    expect(clockView(c, start + 64*s)).toMatchObject({ isBreak: true, seconds: 26, nextBig: 20 });
    expect(clockView(c, start + 175*s)).toMatchObject({ level: 3, seconds: 35, elapsed: 175 });
    expect(clockView(c, start + 235*s)).toMatchObject({ finished: true, running: false, elapsed: 210 });
  });

  it('keeps elapsed time separate from changes to blinds, pauses and time corrections', () => {
    const c = newClock(levels, start);
    const paused = pauseClock(c, 0, start + 5432);
    expect(clockView(paused, start + 100*s)).toMatchObject({ seconds: 55, elapsed: 5 });
    const plus = adjustClock(paused, 'time', 60, 0, start + 100*s);
    const resumed = resumeClock(plus, start + 100*s);
    expect(clockView(resumed, start + 110*s)).toMatchObject({ seconds: 105, elapsed: 15 });
    const next = adjustClock(resumed, 'jump', 1, 0, start + 125*s);
    expect(clockView(next, start + 126*s)).toMatchObject({ seconds: 29, elapsed: 31, isBreak: true });
    expect(clockView(restartClock(next), start + 170*s)).toMatchObject({ running: false, elapsed: 0, seconds: 60 });
  });

  it('holds the last blind until a timed round expires, even across a pause', () => {
    const c = newClock(levels, start);
    expect(clockView(c, start + 215*s, 300)).toMatchObject({ running: true, level: 3, elapsed: 215, seconds: 85 });
    const paused = pauseClock(c, 300, start + 216*s);
    const resumed = resumeClock(paused, start + 300*s);
    expect(clockView(resumed, start + 383*s, 300)).toMatchObject({ seconds: 1, elapsed: 299 });
    expect(clockView(resumed, start + 390*s, 300)).toMatchObject({ finished: true, elapsed: 300 });
    expect(clockView(c, start + 37*s, 40)).toMatchObject({ total: 3, seconds: 3, breakIn: -1 });
    expect(clockView(c, start + 200*s, 40)).toMatchObject({ elapsed: 40, index: 0, finished: true });
  });

  it('never promotes a level or break beyond a timed finish, even on an exact boundary', () => {
    const c = newClock(levels, start);
    expect(clockView(c, start, 60)).toMatchObject({ nextBig: 0, breakIn: -1 });
    expect(clockView(c, start, 90)).toMatchObject({ nextBig: 0, breakIn: 60 });
    expect(clockView(c, start, 91)).toMatchObject({ nextBig: 20, breakIn: 60 });
    const done = pauseClock(c, 60, start + 75*s);
    expect(clockView(done, start + 100*s, 60)).toMatchObject({
      finished: true, index: 0, isBreak: false, elapsed: 60, seconds: 0, nextBig: 0,
    });
    const resumed = resumeClock(pauseClock(c, 150, start + 5143), start + 10*s);
    expect(clockView(resumed, start + 154857, 150)).toMatchObject({ finished: true, level: 2, nextBig: 0 });
  });

  it('counts down to the cap continuously on the last timed blind', () => {
    const c = newClock(levels, start);
    expect(clockView(c, start + 209*s, 300)).toMatchObject({ level: 3, seconds: 91 });
    expect(clockView(c, start + 210*s, 300)).toMatchObject({ level: 3, seconds: 90 });
  });

  it('keeps generated presets valid across the allowed starting stack range', () => {
    for (const stack of [1, 20000, 250000, 1000000000]) {
      expect(validNightLevels(presetLevels('slow', stack))).toBe(true);
    }
  });

  it('supports midnight and rejects malformed local times', () => {
    const late = new Date(2026, 11, 31, 23, 5);
    expect(nextNightTime('00:15', late.getTime())).toBe(new Date(2027, 0, 1, 0, 15).getTime());
    for (const t of ['24:00', '09:61', '', 'infinity']) expect(nextNightTime(t, start)).toBeNull();
  });

  it('finds the next occurrence through both clock changes in Central Europe', () => {
    vi.stubEnv('TZ', 'Europe/Berlin');
    try {
      const afterGap = new Date('2026-03-29T04:30:00+02:00');
      expect(nextNightTime('02:15', afterGap.getTime())).toBe(Date.parse('2026-03-30T02:15:00+02:00'));
      const repeated = new Date('2026-10-25T02:45:00+02:00');
      expect(nextNightTime('02:15', repeated.getTime())).toBe(Date.parse('2026-10-25T02:15:00+01:00'));
      expect(nextNightTime('02:15', Date.parse('2026-03-29T01:15:00+01:00'))).toBeNull();
    } finally { vi.unstubAllEnvs(); }
  });

  it('fits a fixed meal and preserves elapsed and current levels on retiming', () => {
    const planned = fitNight(levels, start, start + 600*s, start + 180*s, 2)!;
    expect(planned.map(l => l.durationSeconds)).toEqual([180,120,150,150]);
    const c = { ...newClock(planned, start), mealAt: start + 180*s };
    const after = fitFuture(c, start + 302*s, start + 630*s)!;
    expect(after.levels.slice(0,3)).toEqual(planned.slice(0,3));
    expect(after.levels[2]).toBe(c.levels[2]);
    expect(after.timer).toBe(c.timer);
    expect(after.levels[3]!.durationSeconds).toBe(180);
    expect(fitNight(levels, start, start + 29*s)).toBeNull();
    expect(fitFuture(c, start + 580*s, start + 620*s)).toBeNull();
  });

  it('fits a tight target without assigning less than the minimum to short levels', () => {
    const uneven = [{ ...play(1), durationSeconds: 100 }, play(2), { ...play(3), durationSeconds: 1 }];
    const planned = fitNight(uneven, start, start + 110*s)!;
    expect(planned.map(l => l.durationSeconds)).toEqual([50, 30, 30]);
    expect(fitNight(uneven, start, start + 89*s)).toBeNull();
  });

  it('keeps a past meal separate from subsequent breaks when retiming', () => {
    const other = { id: 'later', type: 'break' as const, durationSeconds: 45 };
    const plan = [...levels.slice(0, 3), other, play(20)];
    const c = { ...newClock(plan, start), mealAt: start + 60*s };
    const after = fitFuture(c, start + 100*s, start + 300*s)!;
    expect(after.levels.map(l => l.durationSeconds)).toEqual([60, 30, 60, 45, 105]);
  });

  it('keeps the fixed meal anchored when another break is inserted before it', () => {
    const plan = [...levels.slice(0, 3), { id: 'meal', type: 'break' as const, durationSeconds: 45 }, play(20)];
    const c = { ...newClock(plan, start), mealAt: start + 180*s, mealId: 'meal' };
    const after = fitFuture(c, start + 5*s, start + 300*s)!;
    expect(after.levels.map(l => l.durationSeconds)).toEqual([60, 30, 90, 45, 75]);
    expect(validClock(after)).toBe(true);
    expect(validClock({ ...c, mealId: 'unknown' })).toBe(false);
  });

  it('limits each bank to four increments and never revives an expired decision', () => {
    let c = { ...makeClock(), shot: { player: 'A', endAt: start + 30*s } };
    for (let i = 0; i < 5; i++) c = spendBank(c, start) as typeof c;
    expect(c.shot.endAt).toBe(start + 90*s);
    const other = { ...c, shot: { player: 'B', endAt: start + 30*s } };
    expect(spendBank(other, start + 30*s)).toBe(other);
    expect(spendBank(other, start).banks).toEqual([{ player: 'A', left: 0 }, { player: 'B', left: 45 }]);
    expect(restartClock(c).banks).toBeUndefined();
  });

  it('rejects malformed restore data', () => {
    const c = makeClock(true);
    expect(validClock(c)).toBe(true);
    for (const value of [null, {}, { ...c, levels: [play(1),play(1)] }, { ...c, levels: [null] },
      { ...c, levels: [play(0)] }, { ...c, timer: { ...c.timer, startedAt: null } },
      { ...c, levels: [play(1), { id: 'b', type: 'break', durationSeconds: 1, ante: {} }, play(2)] },
      { ...c, banks: [{ player: 'A', left: 45 }, { player: 'A', left: 15 }] },
      { ...c, banks: [{ player: 'A', left: Infinity }] }, { ...c, shot: null }]) {
      expect(validClock(value)).toBe(false);
    }
  });
});
