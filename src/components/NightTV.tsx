import { useEffect, useState } from 'react';
import { formatElapsedTime, formatTime } from '../domain/format';
import { NIGHT_TV_CHANNEL, nightScreenValid, type NightScreen, type Profile } from '../domain/nightDisplay';
import { useWakeLock } from '../hooks/useWakeLock';
import { useTranslation } from '../i18n';
import { BrandLogo } from './BrandLogo';

interface Props { source?: NightScreen | undefined; onClose?: (() => void) | undefined }

const profiles: Profile[] = ['welcome','board','clockOnly','seatPlan','final'];

export function NightTV({ source, onClose }: Props) {
  const { t, language } = useTranslation();
  const [profile, setProfile] = useState<Profile | null>(() => {
    try {
      const value = sessionStorage.getItem('poker-timer-night-profile');
      return profiles.find(p => p === value) ?? null;
    } catch { return null; }
  });
  const [live, setLive] = useState<NightScreen>();
  const [offset, setOffset] = useState(0);
  const d = source ?? live;
  useWakeLock(true);

  useEffect(() => {
    const interval = setInterval(() => setOffset(i => i + 1), 8000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    if (source || typeof BroadcastChannel !== 'function') return;
    const channel = new BroadcastChannel(NIGHT_TV_CHANNEL);
    let stale: number;
    channel.onmessage = ({ data }) => {
      if (data === 'closed') setLive(undefined);
      if (!nightScreenValid(data)) return;
      setLive(data);
      window.clearTimeout(stale);
      stale = window.setTimeout(() => setLive(undefined), 6500);
    };
    channel.postMessage('ready');
    return () => { clearTimeout(stale); channel.close(); };
  }, [source]);
  const c = d?.clock;
  const selected = profile ?? (d?.playing || c?.running ? 'board' : d?.podium.length ? 'final' : 'welcome');
  const pages = Math.ceil((d?.scores.length ?? 0) / 6) || 1;
  const start = (offset % pages) * 6;
  const tables = Math.ceil((d?.tables.length ?? 0) / 4) || 1;
  const table = (offset % tables) * 4;
  return <main className="dark fixed inset-0 z-50 overflow-y-auto bg-gray-950 p-4 text-white md:p-8 text-center">
    <header className="flex items-center justify-between flex-wrap gap-2">
      <BrandLogo className="text-xl" onDark />
      <div className="flex flex-wrap items-center gap-2">
        <select className="desk-field w-auto! mt-0!" value={profile ?? ''} aria-label={t('night.tvSelect')}
          onChange={e => {
            setProfile(e.target.value as Profile || null);
            try { sessionStorage.setItem('poker-timer-night-profile', e.target.value); } catch { /* Memory only. */ }
          }}>
          <option value="">{t('night.auto')}</option>
          {profiles.map(p => <option value={p} key={p}>{t(('night.'+p) as 'night.board')}</option>)}
        </select>
        {document.fullscreenEnabled && <button className="desk-btn" onClick={() => {
          void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined);
        }}>{t('night.fullscreen')}</button>}
        {onClose && <button className="desk-btn" onClick={onClose}>{t('night.close')}</button>}
      </div>
    </header>
    {!d || !c ? <p className="mt-24 text-2xl">{t('night.tvWait')}</p> : <div className="mx-auto max-w-[105rem] space-y-6 py-6 wrap-anywhere">
      <h1 className="text-3xl font-extrabold md:text-5xl">{d.title || t('night.entry')}</h1>
      {selected === 'welcome' ? <section className="rounded-3xl bg-gray-900 py-14 px-6 space-y-5 text-2xl">
        <h2 className="text-brand font-extrabold text-5xl">{t('night.welcome')}</h2>
        {d.date && <p>{new Date(d.date + ':00Z').toLocaleString(language,{dateStyle:'long',timeStyle:'short',timeZone:'UTC'})}</p>}
        {c.startIn > 0 && <p className="font-timer text-4xl">{t('night.startIn',{time:formatElapsedTime(c.startIn)})}</p>}
        <p>{t('night.people',{n:d.total})}</p>
        {d.priorWinner && <p>{t('night.newest')} · {d.priorWinner}</p>}
        {d.leader && <p>{t('night.standings')} · {d.leader.name}</p>}
      </section> : selected === 'final' ? <section>
        <h2 className="text-3xl font-bold text-brand">{t('night.final')}</h2>
        {!d.podium.length && <p>{t('night.empty')}</p>}
        <ol className="grid gap-3 md:grid-cols-3 items-end pt-8">
          {d.podium.map((name,i) => <li key={name} className={'rounded-3xl bg-gray-900 p-6 text-4xl font-semibold motion-safe:animate-fade-in '+(i===0?'md:col-start-2 text-brand md:py-20':i===1?'md:col-start-1 md:row-start-1 md:py-14':'')}>
            <b className="block text-6xl mb-5">{i+1}</b>{name}</li>)}
        </ol>
        {d.leader && <p className="mt-10 text-2xl">{t('night.standings')} · {d.leader.name} · {t('nightGame.points',{n:d.leader.points})}</p>}
      </section> : selected === 'seatPlan' ? <div className="grid sm:grid-cols-2 gap-4 text-left">
        {d.tables.slice(table,table+4).map((group,i) => <section key={i} className="rounded-2xl bg-gray-900 p-4 space-y-1">
          <h2 className="text-2xl text-brand font-bold">{t('night.table',{n:table+i+1})}</h2>
          {group.map((name,j) => <p className="text-xl" key={name}>{j+1}. {name}</p>)}
        </section>)}
        {!d.tables.length && <p>{t('night.empty')}</p>}
      </div> : <section className={'grid items-center gap-6 '+(selected==='board' && d.scores.length ? 'lg:grid-cols-[1.7fr_1fr]' : '')}>
        <div className="rounded-3xl bg-gray-900 p-4 md:p-9 space-y-5 [container-type:inline-size]">
          <p className="text-brand text-[4.5cqw] font-bold">{c.finished ? t('nightClock.done')
            : c.startIn ? t('night.startIn',{time:formatElapsedTime(c.startIn)})
              : (c.isBreak ? t('timer.break') : t('night.levels',{level:c.level}))+' · '+t(c.running?'night.clockLive':'night.clockPaused')}</p>
          <div role="timer" className={'font-timer font-extrabold leading-none ' + (c.seconds >= 3600 ? 'text-[min(18cqw,26vh)]' : 'text-[min(26cqw,26vh)]')}>
            {c.seconds >= 3600 ? formatElapsedTime(c.seconds) : formatTime(c.seconds)}
          </div>
          {!c.isBreak && <p className="text-[7cqw] font-bold">{c.small} / {c.big}{c.ante > 0 && ' + '+c.ante}</p>}
          <div className="flex flex-wrap justify-around gap-3 border-t border-gray-700 pt-4 text-[clamp(16px,3cqw,38px)]">
            {!c.finished && !!c.nextBig && <span>{t('night.nextBlind')} · {c.nextSmall} / {c.nextBig}</span>}
            {!c.finished && c.breakIn >= 0 && <span>{t('night.breakIn',{time:formatTime(c.breakIn)})}</span>}
            {!!d.total && <span>{t('night.players',{n:d.active,total:d.total})}</span>}
          </div>
        </div>
        {selected==='board' && d.scores.length > 0 && <div>
          <h2 className="text-brand font-bold text-2xl mb-4">{t('night.standings')}</h2>
          {d.scores.slice(start,start+6).map(s => <div key={s.name} className="flex gap-2 justify-between text-xl md:text-2xl py-3 border-t border-gray-700">
            <b>{s.rank}. {s.name}</b><span>{s.points} · {t('nightGame.kos',{n:s.knockouts})}</span></div>)}
          {!!d.last.length && <p className="text-gray-300 mt-6">{t('night.lastOut')} · {d.last.join(' · ')}</p>}
        </div>}
      </section>}
      {d.notice && <div className="bg-brand rounded-xl px-5 py-3 text-gray-950 text-2xl font-bold">{d.notice}</div>}
    </div>}
  </main>;
}
