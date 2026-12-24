import { useEffect, useRef, useState } from 'react';
import { NightClient, type GuestStatus } from '../domain/nightChannel';
import { parseNightInvite, portalName, type NightView, type PortalAction } from '../domain/nightPortal';
import { formatElapsedTime, formatTime } from '../domain/format';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useWakeLock } from '../hooks/useWakeLock';
import { useTranslation } from '../i18n';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';

interface Props {
  hash: string;
}

function time(seconds: number) {
  return seconds >= 3600 ? formatElapsedTime(seconds) : formatTime(seconds);
}

function GuestClock({ data }: { data: NightView }) {
  const { t } = useTranslation();
  const c = data.clock;
  return <section className="space-y-4 rounded-2xl border border-gray-200 bg-white px-2 py-5 text-center dark:border-gray-700 dark:bg-gray-900">
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-bold text-(--accent-text) sm:text-lg">
      <span>{c.isBreak ? t('timer.break') : t('logic.levelN', { n: c.level })}</span>
      <span>{c.startIn > 0 ? t('nightPortal.countdown', { time: time(c.startIn) })
        : t(c.finished ? 'timer.finished' : c.running ? 'timer.running' : 'timer.paused')}</span>
      {data.total > 0 && <span>{t('remote.players')} {data.active} / {data.total}</span>}
    </div>
    <p role="timer" className="font-timer text-[clamp(2rem,min(13vw,26dvh),11rem)] font-bold leading-none tracking-tight">{time(c.seconds)}</p>
    <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2 font-bold tabular-nums">
      {!c.isBreak && <p className="wrap-anywhere text-2xl sm:text-4xl">{c.small} / {c.big}
        {c.ante > 0 && <span className="block text-base">{t('timer.ante')} {c.ante}</span>}
      </p>}
      {!c.finished && c.nextBig > 0 && <p className="wrap-anywhere text-lg text-gray-600 dark:text-gray-300 sm:text-2xl">
        {t('timer.next')} {c.nextSmall} / {c.nextBig}
      </p>}
    </div>
    {!c.finished && c.breakIn >= 0 && <p className="tabular-nums">{t('nightPortal.untilBreak', { time: time(c.breakIn) })}</p>}
  </section>;
}

function PlayerTools({ data, send }: { data: NightView; send: (action: PortalAction) => void }) {
  const { t } = useTranslation();
  const [alias, setAlias] = useState(data.reply?.name ?? '');
  const { personal, reply, clock } = data;
  const hand = data.handNumber ?? data.hand;
  const name = personal?.name ?? alias.trim();
  if (data.role === 'assistant') return <button type="button" className="desk-primary" disabled={clock.finished || clock.startIn > 0}
    onClick={() => send({ kind: clock.running ? 'pause' : 'start' })}>
    {t(clock.running ? 'remote.pause' : 'remote.play')}
  </button>;
  if (data.role === 'table') return data.hand === 0
    ? <p>{t('nightPortal.unavailable')}</p>
    : <button type="button" className="desk-primary" disabled={data.ready}
      onClick={() => send({ kind: 'ready', hand: data.hand })}>
      {data.ready ? t('nightPortal.sent', { hand }) : t('nightPortal.ready', { table: data.table, hand })}
    </button>;
  return <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900">
    {personal && <div className="space-y-1 rounded-xl bg-gray-100 p-3 dark:bg-gray-800">
      <h2 className="wrap-anywhere text-xl font-bold">{personal.name}</h2>
      {personal.table > 0 && <p className="font-bold text-(--accent-text)">{t('nightPortal.seat', { table: personal.table, seat: personal.seat })}</p>}
      {personal.score && <p>{t('nightPortal.position', { n: personal.rank })} · {t('nightPortal.stats', {
        points: personal.score.points, wins: personal.score.wins, kos: personal.score.knockouts,
      })}</p>}
    </div>}
    <h2 className="font-bold">{t('nightPortal.rsvp')}</h2>
    {!personal && <label className="block text-sm">{t('nightPortal.alias')}
      <input value={alias} maxLength={40} autoComplete="off" disabled={reply?.status === 'pending'}
        className="desk-field" onChange={e => setAlias(e.target.value)} />
    </label>}
    {alias && !portalName(name) && <p role="alert">{t('nightPortal.noName')}</p>}
    <p className="text-sm text-gray-600 dark:text-gray-300">{t('nightPortal.replyHint')}</p>
    <div className="flex flex-wrap gap-2">
      {(['yes', 'maybe', 'no'] as const).map(answer => <button key={answer} type="button" className="desk-btn grow"
        disabled={!portalName(name) || reply?.status === 'pending'}
        aria-pressed={reply?.status === 'accepted' && reply.name === name && reply.answer === answer}
        onClick={() => send({ kind: 'reply', name, answer })}>{t(`nightPortal.${answer}`)}</button>)}
    </div>
    {reply && <p role="status" className="wrap-anywhere font-semibold">
      <bdi>{reply.name}</bdi> · {t(`nightPortal.${reply.answer}`)} · {t(`nightPortal.${reply.status}`)}
    </p>}
  </section>;
}

type Profile = 'live' | 'clock' | 'scoreboard';

function Connected({ data, send, profile, setProfile }: {
  data: NightView;
  send: (action: PortalAction) => void;
  profile: Profile;
  setProfile: (value: Profile) => void;
}) {
  const { t, language } = useTranslation();
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [error, setError] = useState(false);
  // A public display must never fall back to personal controls without user input.
  const view = profile === 'scoreboard' && !data.scores.length ? 'clock' : profile;
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  async function toggleFullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setError(true); }
  }
  return <>
    <div role="group" aria-label={t('nightPortal.profile')} className="flex flex-wrap justify-center gap-2">
      {(['live', 'clock', 'scoreboard'] as const).map(key => (key !== 'scoreboard' || data.scores.length > 0) &&
        <button key={key} type="button" className="desk-btn" aria-pressed={key === view} onClick={() => setProfile(key)}>
          {t(`nightPortal.${key}`)}
        </button>)}
      {document.fullscreenEnabled && <button type="button" className="desk-btn" onClick={() => void toggleFullScreen()}>
        {t(full ? 'nightPortal.window' : 'nightPortal.fullscreen')}
      </button>}
    </div>
    {error && <p role="status">{t('nightPortal.noFull')}</p>}
    {view !== 'clock' && (data.title || data.date) && <div className="text-center">
      {data.title && <h2 className="wrap-anywhere text-xl font-bold">{data.title}</h2>}
      {data.date && <time dateTime={data.date}>{new Date(data.date + ':00Z').toLocaleString(language === 'de' ? 'de-DE' : 'en-GB', {
        dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
      })}</time>}
    </div>}
    {view !== 'scoreboard' && <GuestClock data={data} />}
    {view === 'live' && <PlayerTools data={data} send={send} />}
    {view !== 'clock' && data.scores.length > 0 && <section>
      <h2 className="mb-2 text-xl font-bold">{t('nightPortal.scoreboard')}</h2>
      <ol className="space-y-1">
        {data.scores.map((s, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 tabular-nums dark:bg-gray-900">
          <strong className="wrap-anywhere">{s.rank}. <bdi>{s.name}</bdi></strong>
          <span>{t('nightPortal.stats', { points: s.points, wins: s.wins, kos: s.knockouts })}</span>
        </li>)}
      </ol>
    </section>}
  </>;
}

export function NightGuest({ hash }: Props) {
  const { t } = useTranslation();
  const invite = parseNightInvite(hash);
  const client = useRef<NightClient | null>(null);
  const [status, setStatus] = useState<GuestStatus | null>(null);
  const [profile, setProfile] = useState<Profile>('live');
  const online = useOnlineStatus();
  useWakeLock(status?.phase === 'connected');
  useEffect(() => {
    const leave = () => {
      client.current?.destroy();
      client.current = null;
      setStatus(null);
    };
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); client.current?.destroy(); };
  }, []);

  function disconnect() {
    client.current?.destroy();
    client.current = null;
    setStatus(null);
  }
  return <main className="min-h-dvh bg-gray-50 px-3 py-5 text-gray-900 dark:bg-gray-950 dark:text-gray-50">
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BrandLogo className="text-lg" />
        <LanguageSwitcher />
      </div>
      <h1 className="text-center text-xl font-extrabold">{t('nightPortal.title')}</h1>
      {!invite ? <p role="alert">{t('remote.newInvite')}</p>
        : !status ? <section className="mx-auto max-w-md space-y-4 rounded-2xl bg-white p-5 dark:bg-gray-900">
          <p>{t('nightPortal.welcome')}</p>
          <p className="text-sm text-gray-600 dark:text-gray-300">{t('spectator.network')}</p>
          {!online && <p role="status">{t('app.offlineNotice')}</p>}
          <button type="button" className="desk-primary" disabled={!online} onClick={() => {
            setStatus({ phase: 'connecting' });
            client.current = new NightClient(invite, setStatus);
          }}>{t('nightPortal.join')}</button>
        </section> : status.view ? <Connected data={status.view} profile={profile} setProfile={setProfile} send={action => { void client.current?.submit(action); }} />
        : status.phase === 'denied' ? <p role="alert">{t('nightPortal.removed')}</p>
        : status.phase === 'error' ? <>
          <p role="alert">{t('remote.error')}</p>
          <button type="button" className="desk-primary" disabled={!online} onClick={() => client.current?.retry()}>{t('remote.retry')}</button>
        </> : status.phase === 'confirming' ? <div role="status" className="space-y-4 text-center">
          <p>{t('nightPortal.waiting')}</p>
          <code className="block text-3xl font-bold tracking-widest">{status.code}</code>
        </div> : <p role="status" className="text-center">{t(status.phase === 'reconnecting' ? 'remote.reconnecting' : 'remote.connecting')}</p>}
      {status && status.phase !== 'denied' &&
        <button type="button" className="desk-btn w-full" onClick={disconnect}>{t('remote.disconnect')}</button>}
    </div>
  </main>;
}
