import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../i18n';
import { formatElapsedTime, formatTime } from '../domain/logic';
import { adjustClock, bankSeconds, clockView, pauseClock, restartClock, resumeClock, spendBank, type NightClockState } from '../domain/nightClock';
import { announceBreakStart, announceLevelChange, initSpeech } from '../domain/speech';
import { initAudio, playBeep } from '../domain/sounds';
import { useWakeLock } from '../hooks/useWakeLock';
import { NightSchedule } from './NightSchedule';

interface Props {
  state: NightClockState;
  onChange: (value: NightClockState) => void;
  players: string[];
  timedSeconds: number;
  stack?: number | undefined;
  locked?: boolean | undefined;
}

export function NightClock({ state, onChange, players, timedSeconds, stack = 20000, locked = false }: Props) {
  const { t, language } = useTranslation();
  const [now, setNow] = useState(Date.now);
  const [editing, setEditing] = useState(false);
  const [person, setPerson] = useState('');
  const [full, setFull] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const clock = clockView(state, now, timedSeconds);
  const previous = useRef(clock);
  const level = state.levels[clock.index]!;
  const shotLeft = state.shot ? Math.max(0, Math.ceil((state.shot.endAt - now) / 1000)) : 0;
  const shotBefore = useRef(shotLeft);
  const selected = players.includes(person) ? person : players[0] ?? '';
  const player = shotLeft ? state.shot!.player : selected;
  const bank = bankSeconds(state, player);
  const deadline = now + (clock.startIn + clock.total) * 1000;
  const delay = state.targetAt ? Math.round((deadline - state.targetAt) / 60000) : 0;
  const wall = (stamp: number) => new Date(stamp).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const audio = state.audio ?? 'off';
  const scheduled = clock.startIn > 0;
  const live = scheduled || clock.running;
  const finalTimedLevel = timedSeconds > 0 && clock.index === state.levels.length - 1;
  useWakeLock(live || shotLeft > 0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), state.timer.status === 'running' || state.shot ? 250 : 1000);
    const refresh = () => setNow(Date.now());
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [state.timer.status, state.shot]);
  useEffect(() => {
    const old = previous.current;
    const shotEnded = shotBefore.current > 0 && shotLeft === 0 && state.shot;
    shotBefore.current = shotLeft;
    previous.current = clock;
    const stopped = clock.finished && state.timer.status === 'running' ? pauseClock(state, timedSeconds, now) : state;
    if (stopped.shot && !shotLeft) onChange({ ...stopped, shot: undefined });
    else if (stopped !== state) onChange(stopped);
    if (audio === 'off') return;
    if (shotEnded || (clock.finished && !old.finished)) playBeep(1000, 500);
    if (!clock.running || (old.index === clock.index && !old.startIn)) return;
    if (audio === 'tone') playBeep(1000, 500);
    else if (clock.isBreak) announceBreakStart(Math.round(level.durationSeconds / 60), t);
    else announceLevelChange(clock.level, clock.small, clock.big, clock.ante, t);
  }, [clock, timedSeconds, now, state, onChange, shotLeft, audio, level, t]);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement && document.fullscreenElement === panel.current);
    const exit = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('keydown', exit);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('keydown', exit);
    };
  }, []);
  function activate() {
    if (audio !== 'off') initAudio();
    if (audio === 'voice') initSpeech();
  }
  function toggle() {
    activate();
    const at = Date.now();
    setNow(at);
    onChange(live ? pauseClock(state, timedSeconds, at) : resumeClock(state, at));
  }
  function adjust(kind: 'time' | 'jump', amount: number) {
    const at = Date.now();
    setNow(at);
    onChange(adjustClock(state, kind, amount, timedSeconds, at));
  }
  async function fullscreen() {
    if (full) {
      setFull(false);
      if (document.fullscreenElement === panel.current) await document.exitFullscreen().catch(() => undefined);
    } else {
      setFull(true);
      try { await panel.current?.requestFullscreen?.(); } catch { /* Fixed panel on mobile Safari. */ }
    }
  }

  return <section className="space-y-3 text-gray-950 dark:text-gray-100 text-sm">
    <div ref={panel} className={`space-y-3 text-center bg-white dark:bg-gray-950 ${full ?
      'fixed inset-0 z-[90] overflow-y-auto p-4 flex flex-col justify-center-safe' :
      'border border-gray-200 dark:border-gray-700 rounded-2xl px-2 py-4 sm:px-5'}`}>
      <p className="font-display font-bold uppercase tracking-widest" style={{ color: 'var(--accent-text)' }}>
        {clock.finished ? t('nightClock.done') : scheduled ? t('nightClock.starts', { time: wall(state.timer.startedAt!) })
          : clock.isBreak ? t('timer.break') : t('logic.levelN', { n: clock.level })}
      </p>
      <div data-testid="night-clock" role="timer" className={`font-timer font-extrabold tabular-nums tracking-tight leading-none ${full ?
        'text-[min(16vw,30vh)]' : 'text-[clamp(2rem,14vw,6.5rem)]'}`}>
        {scheduled ? formatTime(clock.startIn) : formatTime(clock.seconds)}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div className="h-full rounded-full bg-[var(--accent-500)]" style={{ width: Math.min(100, clock.seconds / level.durationSeconds * 100) + '%' }} />
      </div>
      <div className="grid grid-cols-2 divide-x divide-gray-200 dark:divide-gray-700">
        <div className="px-1 text-xs text-gray-600 dark:text-gray-300">
          {t('nightClock.blinds')}
          <strong className="block text-lg sm:text-2xl text-gray-950 dark:text-white break-all">{clock.isBreak ? t('timer.break') : clock.small + ' / ' + clock.big}</strong>
          {clock.ante > 0 && <span>{t('logic.ante')} {clock.ante}</span>}
        </div>
        <div className="px-1 text-xs text-gray-600 dark:text-gray-300">
          {t('nightClock.next')}
          <strong className="block text-lg sm:text-2xl text-gray-950 dark:text-white break-all">{clock.nextBig ? clock.nextSmall + ' / ' + clock.nextBig : '—'}</strong>
          {clock.breakIn >= 0 && <span>{t('nightClock.breakIn', { time: formatTime(clock.breakIn) })}</span>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 items-center justify-center">
        <button type="button" className="desk-btn" disabled={scheduled || clock.finished || !clock.index} onClick={() => adjust('jump', -1)}>{t('controls.previous')}</button>
        <button type="button" data-testid="night-toggle" className="btn-primary min-h-12 rounded-xl font-semibold px-4 disabled:opacity-50" onClick={toggle} disabled={clock.finished}
          aria-pressed={live}>{t(scheduled ? 'nightClock.cancelStart' : live ? 'controls.pause' : 'controls.start')}</button>
        <button type="button" className="desk-btn" disabled={scheduled || clock.finished || clock.index + 1 >= state.levels.length} onClick={() => adjust('jump', 1)}>{t('controls.next')}</button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {[-60, 60].map(sec => <button key={sec} type="button" className="desk-btn" disabled={scheduled || clock.finished || finalTimedLevel} onClick={() => adjust('time', sec)}>{sec > 0 ? '+' : '−'}1′</button>)}
        <button type="button" className="desk-btn" onClick={() => void fullscreen()}>{t(full ? 'nightClock.shrink' : 'settings.fullscreen')}</button>
      </div>
      <p className="text-sm text-gray-700 dark:text-gray-300">{t('nightClock.planned', { time: wall(deadline), duration: formatElapsedTime(clock.total) })}</p>
      {state.targetAt && !clock.finished ? <p>{t('nightClock.target', { time: wall(state.targetAt) })}
        {delay !== 0 && ' · ' + t(delay > 0 ? 'nightClock.late' : 'nightClock.early', { n: Math.abs(delay) })}</p> : null}
      {shotLeft > 0 && <p className="text-xl font-bold break-words">{player} · {formatTime(shotLeft)}</p>}
    </div>
    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
      <button type="button" className="desk-btn" aria-expanded={editing} disabled={clock.finished} onClick={() => setEditing(!editing)}>{t(editing ? 'nightClock.close' : 'nightClock.plan')}</button>
      <select className="desk-field sm:max-w-48" aria-label={t('nightClock.audio')} value={audio}
        onChange={e => {
          const sound = e.target.value as NightClockState['audio'];
          if (sound !== 'off') initAudio();
          if (sound === 'voice') initSpeech();
          onChange({ ...state, audio: sound });
        }}>
        <option value="off">{t('nightClock.off')}</option>
        <option value="tone">{t('nightClock.tone')}</option>
        <option value="voice">{t('settings.voice')}</option>
      </select>
      {!locked && <button type="button" className="desk-btn col-span-2" onClick={() => {
        if (!window.confirm(t('nightClock.resetConfirm'))) return;
        setEditing(false);
        onChange(restartClock(state));
      }}>{t('nightClock.reset')}</button>}
    </div>
    {editing && !clock.finished && <NightSchedule key={state.timer.status + '-' + clock.index}
      state={state} timedSeconds={timedSeconds} now={now} stack={stack} onChange={onChange} onClose={() => setEditing(false)} />}
    {(!clock.finished || shotLeft > 0) && <details className="rounded-xl bg-gray-100 dark:bg-gray-900 px-3">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('nightClock.shot')}</summary>
      <p>{t('nightClock.shotHint')}</p>
      {players.length > 0 && <select className="desk-field" disabled={!!shotLeft} value={player} aria-label={t('nightClock.player')} onChange={e => setPerson(e.target.value)}>
        {players.map(p => <option key={p}>{p}</option>)}
      </select>}
      <div className="flex flex-wrap gap-2 py-3">
        <button type="button" className="desk-btn" onClick={() => {
          activate();
          const at = Date.now();
          setNow(at);
          onChange({ ...state, shot: shotLeft ? undefined : { player: selected, endAt: at + 30000 } });
        }}>{t(shotLeft ? 'nightClock.cancel' : 'nightClock.startShot')}</button>
        <button type="button" className="desk-btn" disabled={!shotLeft || bank < 15} onClick={() => onChange(spendBank(state, Date.now()))}>{t('nightClock.extend', { n: bank })}</button>
      </div>
    </details>}
  </section>;
}
