import { useState } from 'react';
import { useTranslation } from '../i18n';
import type { Level } from '../domain/types';
import { formatElapsedTime, formatTime, generateId } from '../domain/logic';
import { clockView, fitFuture, fitNight, newClock, nextNightTime, presetLevels, refitLevels, validNightLevels, type NightClockState } from '../domain/nightClock';

interface Props {
  state: NightClockState;
  onChange: (clock: NightClockState) => void;
  onClose: () => void;
  now: number;
  stack: number;
  timedSeconds: number;
}

export function NightSchedule({ state, onChange, onClose, now, stack, timedSeconds }: Props) {
  const { t, language } = useTranslation();
  const view = clockView(state, now, timedSeconds);
  const fresh = state.timer.status === 'stopped' && !view.finished;
  const [levels, setLevels] = useState(state.levels);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [duration, setDuration] = useState(fresh && !state.targetAt ? timedSeconds / 60 : 0);
  const [mealTime, setMealTime] = useState('');
  const [mealMinutes, setMealMinutes] = useState(20);
  const [fit, setFit] = useState(false);
  const [preview, setPreview] = useState<{
    candidate: NightClockState;
    source: NightClockState;
    fresh: boolean;
    index: number;
  }>();
  const [error, setError] = useState(false);
  const first = fresh ? 0 : view.index + 1;
  const start = startTime ? nextNightTime(startTime, now) : Math.max(now, state.timer.startedAt ?? 0);
  const end = start && (endTime ? nextNightTime(endTime, start) : duration ? start + duration * 60000 : state.targetAt);
  const dinner = mealTime && start ? nextNightTime(mealTime, start) : undefined;
  const wall = (stamp: number) => new Date(stamp).toLocaleString(language, { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  function previewPlan() {
    setError(true);
    const proposed = [...state.levels.slice(0, first), ...levels.slice(first)];
    if (!start || !validNightLevels(proposed) || !Number.isInteger(duration) || duration < 0 || duration > 1440 || (mealTime && !dinner)) return;
    const priorMeal = state.mealAt && state.levels.find(l => l.type === 'break' && (!state.mealId || l.id === state.mealId));
    const keepMeal = priorMeal && proposed.some(l => l.id === priorMeal.id);
    const meal = keepMeal ? { mealAt: state.mealAt, mealId: priorMeal.id } : { mealAt: undefined, mealId: undefined };
    let candidate: NightClockState | null;
    if (fresh) {
      const result = end && dinner ? fitNight(proposed, start, end, dinner, mealMinutes)
        : end && (duration || endTime || fit) ? refitLevels(proposed, start, end, meal.mealAt, meal.mealId) : proposed;
      if (!result || (dinner && !end) || (!end && (duration || endTime))) return;
      candidate = { ...state, ...newClock(result, startTime ? start : undefined),
        targetAt: end ?? undefined, ...(dinner ? { mealAt: dinner, mealId: result.find(l => l.type === 'break')?.id } : meal) };
    } else {
      candidate = { ...state, levels: proposed, ...meal };
      if (endTime || fit) candidate = end ? fitFuture(candidate, now, end) : null;
    }
    if (!candidate || !validNightLevels(candidate.levels)) return;
    setPreview({ candidate, source: state, fresh, index: view.index });
    setError(false);
  }
  // The host or a timekeeper can start the clock or change the schedule
  // without moving to another level. Only apply the plan that was reviewed.
  function stale(at: number) {
    if (!preview || preview.fresh !== fresh || preview.source.levels !== state.levels ||
        preview.source.timer !== state.timer) return true;
    const current = clockView(state, at, timedSeconds);
    const scheduled = preview.candidate.timer.startedAt;
    return current.finished || current.index !== preview.index ||
      (fresh && scheduled !== null && scheduled <= at);
  }
  function apply() {
    if (!preview || stale(Date.now())) return;
    const { timer, levels, targetAt, mealAt, mealId } = preview.candidate;
    onChange({ ...state, levels, targetAt, mealAt, mealId, timer: fresh ? timer : state.timer });
    onClose();
  }
  function edit(i: number, patch: Partial<Level>) {
    setLevels(levels.map((l, n) => n === i ? { ...l, ...patch } : l));
  }
  function add(i: number, isBreak: boolean) {
    const next: Level = isBreak ? { type: 'break', id: generateId(), durationSeconds: 300 }
      : { ...levels.slice(0, i + 1).reverse().find(l => l.type === 'level')!, id: generateId() };
    setLevels([...levels.slice(0, i + 1), next, ...levels.slice(i + 1)]);
  }
  if (preview) {
    const candidate = preview.candidate;
    const updated = clockView(candidate, now, timedSeconds);
    const expired = stale(now);
    return <div className="space-y-3">
      <h4 className="font-bold">{t('blindGenerator.preview')}</h4>
      <p>{t('nightClock.planned', { time: wall(now + (updated.startIn + updated.total) * 1000), duration: formatElapsedTime(updated.total) })}</p>
      <ol className="max-h-64 overflow-auto divide-y divide-gray-200 dark:divide-gray-700">
        {candidate.levels.map((l, i) => <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2">
          <span>{i + 1} · {l.type === 'break' ? t('timer.break') : l.smallBlind + ' / ' + l.bigBlind + (l.ante ? ' + ' + l.ante : '')}</span>
          <strong>{formatTime(l.durationSeconds)}</strong>
        </li>)}
      </ol>
      <p>{t(expired ? 'nightClock.stale' : 'nightClock.previewHint')}</p>
      <button type="button" className="desk-primary" disabled={expired} onClick={apply}>{t('nightClock.apply')}</button>
      <button type="button" className="desk-btn" onClick={() => {
        if (expired) setLevels(state.levels);
        setPreview(undefined);
      }}>{t('nightClock.edit')}</button>
    </div>;
  }
  return <div className="space-y-3">
    {fresh ? <>
      <div className="flex flex-wrap gap-2">{(['fast', 'normal', 'slow'] as const).map(s =>
        <button type="button" key={s} onClick={() => setLevels(presetLevels(s, stack))} className="desk-btn">{t(`blindGenerator.${s}`)}</button>)}</div>
      <label className="block">{t('nightClock.startTime')}<input type="time" className="desk-field" value={startTime} onChange={e => setStartTime(e.target.value)} /></label>
      <label className="block">{t('nightClock.duration')}<input type="number" inputMode="numeric" min={1} max={1440} className="desk-field" value={duration || ''} onChange={e => { setDuration(Number(e.target.value)); setEndTime(''); }} /></label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label>{t('nightClock.meal')}<input type="time" className="desk-field" value={mealTime} onChange={e => setMealTime(e.target.value)} /></label>
        {mealTime && <label>{t('nightClock.mealLength')}<input type="number" inputMode="numeric" min={1} max={180} className="desk-field" value={mealMinutes || ''} onChange={e => setMealMinutes(Number(e.target.value))} /></label>}
      </div>
      <p>{t('nightClock.mealHint')}</p>
    </> : <p>{t('nightClock.future')}</p>}
    <label className="block">{t('nightClock.endTime')}<input type="time" className="desk-field" value={endTime} onChange={e => { setEndTime(e.target.value); setDuration(0); }} /></label>
    {startTime && start && <p>{t('nightClock.starts', { time: wall(start) })}</p>}
    {end && end > 0 ? <p>{t('nightClock.target', { time: wall(end) })}</p> : null}
    {state.targetAt && !endTime && !duration ? <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" checked={fit} onChange={e => setFit(e.target.checked)} />{t('nightClock.retime')}</label> : null}
    <details>
      <summary className="min-h-11 py-3 cursor-pointer font-semibold">{t('nightClock.levels')}</summary>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {!fresh && first === levels.length && levels.length < 60 && !(timedSeconds && first === state.levels.length) &&
          <button type="button" className="desk-btn" onClick={() => add(view.index, false)}>{t('nightClock.addLevel')}</button>}
        {levels.map((l, i) => i >= first && <fieldset key={l.id} className="rounded-xl border border-gray-200 dark:border-gray-700 px-2 py-1">
          <legend className="px-1">{i + 1} · {t(l.type === 'break' ? 'timer.break' : 'nightClock.blinds')}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {l.type === 'level' && (['smallBlind', 'bigBlind', 'ante'] as const).map(field =>
              <label key={field}>{t(`nightClock.${field}`)}<input type="number" inputMode="numeric" className="desk-field" value={l[field] ?? 0} min={field === 'ante' ? 0 : 1}
                onChange={e => edit(i, { [field]: Number(e.target.value) })} /></label>)}
            <label>{t('nightClock.seconds')}<input type="number" inputMode="numeric" className="desk-field" value={l.durationSeconds || ''} min={1} max={86400} onChange={e => edit(i, { durationSeconds: Number(e.target.value) })} /></label>
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            <button type="button" className="desk-btn" disabled={levels.length >= 60} onClick={() => add(i, false)}>{t('nightClock.addLevel')}</button>
            <button type="button" className="desk-btn" disabled={levels.length >= 60 || i + 1 === levels.length} onClick={() => add(i, true)}>{t('nightClock.addBreak')}</button>
            <button type="button" className="desk-btn" disabled={levels.length === 1} onClick={() => setLevels(levels.filter((_, n) => n !== i))}>{t('nightClock.remove')}</button>
          </div>
        </fieldset>)}
      </div>
    </details>
    {error && <p role="alert">{t('nightClock.invalid')}</p>}
    <button type="button" className="desk-primary" onClick={previewPlan}>{t('blindGenerator.preview')}</button>
  </div>;
}
