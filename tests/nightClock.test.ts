import {
  adjustClock, clockView, fitFuture, fitNight, makeClock, newClock, nextNightTime,
  pauseClock, restartClock, resumeClock, spendBank, validClock,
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

  it('supports midnight and rejects malformed local times', () => {
    const late = new Date(2026, 11, 31, 23, 5);
    expect(nextNightTime('00:15', late.getTime())).toBe(new Date(2027, 0, 1, 0, 15).getTime());
    for (const t of ['24:00', '09:61', '', 'infinity']) expect(nextNightTime(t, start)).toBeNull();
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
      { ...c, banks: [{ player: 'A', left: Infinity }] }, { ...c, shot: null }]) {
      expect(validClock(value)).toBe(false);
    }
  });
});
