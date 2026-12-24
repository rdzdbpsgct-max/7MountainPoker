import { lazy, Suspense, useState, useLayoutEffect, useEffect, useMemo, useRef } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import { getCached, saveAtomically, setCached, formatTime } from '../domain/logic';
import type { TournamentConfig } from '../domain/types';
import { field, finishNightRound, legalName, newNight, nightStandings, nightTables, recordReady, replyFromDevice, validNight, type Night } from '../domain/night';
import { NIGHT_TV_CHANNEL, type NightScreen } from '../domain/nightDisplay';
import { clockView, pauseClock, resumeClock, restartClock } from '../domain/nightClock';
import { nightDemo, nightScores, type NightGameState } from '../domain/nightGame';
import type { NightStart } from '../hooks/nightLaunch';
import { useRefSync } from '../hooks/useRefSync';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeSwitcher } from './ThemeSwitcher';
import { NightClock } from './NightClock';
import { NightRoster } from './NightRoster';
import { NightRound } from './NightRound';
import { NightPortal } from './NightPortal';
import { NightTV } from './NightTV';
import { NightReplay } from './NightReplay';
import { NightResults } from './NightResults';
import { ChipCase } from './ChipCase';
import { AppIcon } from './AppIcon';

const HelpCenter = lazy(() => import('./HelpCenter').then(m => ({ default: m.HelpCenter })));

interface Props { start: NightStart; setup: TournamentConfig; onExit: () => void }

const tabs = ['plan','play','clock','results','cases','display','portal'] as const;
type Tab = typeof tabs[number] | 'demo';

function openNight(start: NightStart): Night | null {
  const saved = getCached('night');
  if (saved && !validNight(saved)) return null;
  const night = saved && saved.timeLimit === undefined ? { ...saved, timeLimit: saved.minutes } : saved ?? newNight();
  if (start!=='instant' || night.game || night.clock.timer.status==='running') return night;
  return { ...night, clock: night.clock.timer.remainingSeconds ? resumeClock(night.clock) : restartClock(night.clock,true) };
}

export function NightHome({ start, setup, onExit }: Props) {
  const { t }=useTranslation();
  const [initial] = useState(()=>openNight(start));
  if (!initial) return <main className="night-card"><p role="alert">{t('night.invalid')}</p>
    <button className="desk-btn" onClick={onExit}>{t('night.back')}</button></main>;
  return <Host initial={initial} start={start} setup={setup} onExit={onExit}/>;
}

function Host({ initial, start, setup, onExit }: Props & {initial:Night}) {
  const { t,language } = useTranslation();
  const [n,setNight]=useState(initial);
  const [tab,setTab]=useState<Tab>(start==='instant' || (start==='resume' && !n.game && n.clock.timer.status==='running') ? 'clock' : 'play');
  const [help,setHelp]=useState(false);
  const [pending,setPending]=useState(0);
  const [tv,setTV]=useState(false);
  const [blocked,setBlocked]=useState(false);
  const [more,setMore]=useState(false);
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const saving=useRef(false);
  const retry=useRef<(() => void) | null>(null);
  const [now,setNow]=useState(Date.now);
  const [broadcast,setBroadcast]=useState(false);
  const demo = useMemo(()=>nightDemo(language),[language]);
  const [caseOpened,setCaseOpened] = useState(false);
  const playing=!!n.game;
  const heading=useRef<HTMLHeadingElement>(null);
  const timed = n.game?.rules.format==='timed' ? (n.timeLimit ?? n.minutes)*60 : 0;
  const clock=clockView(n.clock, now, timed);
  const current = useMemo(()=>n.history.filter(r=>r.event===n.event),[n.event,n.history]);
  const {players}=field(n);
  const tables=n.game ? nightTables(n.game) : players.length ? [players.map(p=>p.name)] : [];
  const active = tables.flat();
  const scores = useMemo(()=>nightStandings([...current.map(r=>r.game),...(n.game ? [n.game] : [])]),[current,n.game]);
  const last = current[current.length-1];
  const podium=last ? nightScores(last.game).slice(0,3).map(s=>s.name) : [];
  const data: NightScreen = {
    title:n.title, date:n.date, active:active.length, total:n.game?.players.length ?? active.length,
    clock, tables, hand:n.hand, handNumber:n.handNumber ?? n.hand, handOpen:!timed || !clock.finished, ready:n.ready, scores:scores.slice(0,96), playing:!!n.game, notice:n.notice,
    podium, priorWinner:podium[0]??'',leader:scores[0] && (current.length || n.game?.events.length) ? {...scores[0],name:scores.filter(r=>r.rank===1).map(r=>r.name).join(" · ")} : null,
    last:n.game?.events.slice(-5).reverse().map(e=>e.out)??[],
  };
  const shared=useRefSync(data);
  const currentState=useRefSync(n);
  useEffect(()=>{
    const interval=setInterval(()=>setNow(Date.now()),500);
    return ()=>clearInterval(interval);
  },[]);
  useEffect(()=>{
    if (!broadcast || typeof BroadcastChannel!=='function') return;
    const channel=new BroadcastChannel(NIGHT_TV_CHANNEL);
    const publish=()=>channel.postMessage(shared.current);
    const timer=setInterval(publish,500);
    channel.onmessage=({data})=>{ if(data==='ready') publish(); };
    publish();
    return ()=>{ clearInterval(timer);channel.postMessage('closed');channel.close(); };
  },[broadcast,shared]);
  useLayoutEffect(()=>{
    const failed=()=>setError(true);
    window.addEventListener('storage-persist-failed',failed);
    if (getCached('night')!==n) { retry.current=null; setCached('night',n); }
    return ()=>window.removeEventListener('storage-persist-failed',failed);
  },[n]);
  useLayoutEffect(()=>{
    window.scrollTo(0,0);
    heading.current?.focus({preventScroll:true});
  },[tab,playing]);

  function navigate(next:Tab) {
    if (next==='cases') setCaseOpened(true);
    setMore(false);
    setTab(next);
  }
  async function commit(value: Night, after?:()=>void) {
    if (saving.current) return;
    saving.current=true;
    setBusy(true);
    try {
      if (!validNight(value)) throw Error('Invalid night');
      await saveAtomically(()=>setCached('night',{...value}));
      setNow(Date.now());
      setNight(getCached('night')!);
      retry.current=null;
      setError(false);
      after?.();
    } catch {
      retry.current=()=>void commit(value,after);
      setError(true);
      window.scrollTo(0,0);
    }
    finally {saving.current=false;setBusy(false);}
  }
  function finish(game: NightGameState) {
    void commit(finishNightRound(n,game),()=>navigate('results'));
  }
  function exit() {
    if ((clock.running || clock.startIn || broadcast || n.game) && !window.confirm(t('night.exit'))) return;
    void commit(n.clock.timer.status==='running' ? {...n,clock:pauseClock(n.clock,timed)} : n,onExit);
  }
  function openTV() {
    if (typeof BroadcastChannel!=='function') {setBlocked(true);return;}
    const win=window.open(import.meta.env.BASE_URL+'#night-tv','_blank');
    setBlocked(!win);setBroadcast(!!win || broadcast);
    if (win) win.opener=null;
  }
  const shortTab = n.view==='simple' && !more && !pending && !['cases','display','portal'].includes(tab);
  const nowLive=clock.running || clock.startIn>0;
  const quickTime=clock.startIn || clock.seconds;
  const game=n.game;
  return <div className="min-h-dvh bg-gray-50 dark:bg-gray-950 text-gray-950 dark:text-gray-100 pb-10">
    <div inert={tv || busy}>
      <header className="flex items-center justify-between flex-wrap gap-2 border-b border-gray-200 dark:border-gray-800 py-2 px-3 sm:px-6 bg-white dark:bg-gray-950">
        <h1 className="text-[15px] sm:text-xl font-bold outline-none" ref={heading} tabIndex={-1}><BrandLogo /></h1>
        <div className="flex flex-wrap gap-2 items-center">
          <button className="desk-btn inline-flex items-center gap-2 text-sm" aria-label={t('night.back')} onClick={exit}>
            <span className="rotate-180"><AppIcon name="arrow" size={16}/></span><span className="hidden min-[440px]:inline">{t('night.back')}</span></button>
          <button className="desk-btn inline-grid place-items-center" aria-label={t('night.help')} onClick={()=>setHelp(true)}><AppIcon name="book" size={18}/></button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-3 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-2xl tracking-tight wrap-anywhere">{n.title||t('night.entry')}</h2>
            <p className="text-sm text-[var(--accent-text)] font-semibold">{t('night.free')}{game && ' · '+t('night.players',{n:active.length,total:game.players.length})}</p>
          </div>
          {tab!=='clock' && <div className="flex items-center gap-1">
            <button onClick={()=>navigate('clock')} className="font-timer font-bold text-xl px-2 min-h-11" aria-label={t('night.clock')+' '+formatTime(quickTime)}>{formatTime(quickTime)}</button>
            <button className="desk-btn inline-flex justify-center items-center" disabled={clock.finished}
              aria-label={t(clock.startIn?'nightClock.cancelStart':nowLive?'night.stopClock':'night.runClock')} onClick={()=>setNight({...n,clock:nowLive?pauseClock(n.clock,timed):resumeClock(n.clock)})}>
              {nowLive ? <span className="text-xl" aria-hidden="true">Ⅱ</span> : <AppIcon name="play" size={16}/>}</button>
          </div>}
        </div>
        {error && <div role="alert" className="night-card border-red-500">
          <p>{t('night.failed')}</p><button className="desk-btn" onClick={()=>retry.current ? retry.current() : void commit(n)}>{t('night.retry')}</button>
        </div>}
        <nav className="grid grid-cols-4 sm:flex sm:flex-wrap rounded-xl bg-gray-100 dark:bg-gray-900 p-1 gap-1" aria-label={t('night.navigation')}>
          {tabs.slice(0,shortTab?4:tabs.length).map(s=><button type="button" className="night-tab" key={s}
            data-testid={'night-nav-'+s} aria-current={tab===s?'page':undefined} onClick={()=>navigate(s)}>
            {t(('night.'+s) as TranslationKey)}{s==='portal' && pending>0 && ' ('+pending+')'}
          </button>)}
        </nav>
        <div className="flex items-center flex-wrap justify-between gap-2">
          {n.view==='simple' && <button className="desk-btn inline-flex items-center gap-2 text-sm" aria-expanded={!shortTab} onClick={()=>{
            if (pending) navigate('portal'); else if (!shortTab && ['cases','display','portal'].includes(tab)) navigate('play');else setMore(!more);
          }}><AppIcon name="settings" size={18}/>{t('night.tools')}</button>}
          {n.view==='director' && game && !clock.startIn && data.handOpen && <p className="text-sm font-bold">
            {t('night.roundTitle',{n:current.length+1})} · {t('night.hand',{n:n.handNumber ?? n.hand})} · {t('night.handoff')} {n.ready.length}/{tables.filter(g=>g.length>1).length}
          </p>}
        </div>
        {!!timed && clock.finished && tab!=='play' && <button className="desk-primary" onClick={()=>navigate('play')}>{t('night.timeUp')}</button>}
        <div hidden={tab!=='clock'}><NightClock key={n.event} state={n.clock} players={active} timedSeconds={timed}
          locked={!!timed} stack={game?.stack??n.stack} onChange={clock=>{if (!saving.current) setNight(prev=>({...prev,clock}));}}/></div>
        <div hidden={tab!=='plan'}><NightRoster key={n.event} night={n} onChange={setNight} openRound={()=>navigate('play')}
          setup={setup.players.map(p=>p.name).filter(name=>name.trim() && legalName(name))}/></div>
        <div hidden={tab!=='play'}><NightRound night={n} number={current.length+1} timeUp={!!timed && clock.finished}
          running={clock.running} startIn={clock.startIn} onChange={next=>{
            // A visible change to the round must survive an immediate reload.
            if (next.game?.events!==n.game?.events) void commit(next);
            else setNight(next);
          }} onFinish={finish} navigate={navigate}/></div>
        {tab==='results' && <NightResults night={n} start={()=>navigate('play')} demo={()=>navigate('demo')}/>}
        {tab==='demo' && <section className="night-card space-y-3">
          <button className="desk-btn" onClick={()=>navigate('play')}>{t('night.endDemo')}</button>
          <p>{t('night.demoTip')}</p>
          <NightReplay game={demo} autoplay/>
        </section>}
        {caseOpened && <div hidden={tab!=='cases'} className="night-card">
          {game && <p className="text-sm mb-3">{t('night.nextStack')}</p>}
          <ChipCase players={players.length} initialStack={n.stack} onApply={stack=>{setNight({...n,stack});navigate('play');}}/>
        </div>}
        {tab==='display' && <div className="night-card space-y-4">
          <h2>{t('night.tvTitle')}</h2>
          <p>{t('night.tvHint')}</p>
          <label className="block">{t('night.notice')}<input className="desk-field" maxLength={160} value={n.notice} onChange={e=>setNight({...n,notice:e.target.value.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,"")})}/></label>
          <button className="desk-primary" onClick={openTV}>{t('night.tv')}</button>
          <button className="desk-btn" onClick={()=>setTV(true)}>{t('night.overlay')}</button>
          {broadcast && <button className="desk-btn" onClick={()=>setBroadcast(false)}>{t('night.tvOff')}</button>}
          {blocked && <p role="alert">{t('night.tvBlocked')}</p>}
        </div>}
        <div hidden={tab!=='portal'} className="night-card">
          <NightPortal key={n.event} data={data} onPending={setPending}
            onReply={(name,answer)=>{
              if (saving.current) return false;
              const latest=currentState.current;
              const next=replyFromDevice(latest.guests,name,answer);
              if (next===latest.guests) return false;
              setNight(prev=>({...prev,guests:replyFromDevice(prev.guests,name,answer)}));
              return true;
            }}
            onReady={(table,hand)=>{if (!saving.current) setNight(prev=>recordReady(prev,table,hand));}}
            onControl={action=>{ if (!saving.current) setNight(prev=>{
              const view=clockView(prev.clock,Date.now(),timed);
              if (view.finished || view.startIn>0 || view.running===(action==='start')) return prev;
              return {...prev,clock:action==='start'?resumeClock(prev.clock):pauseClock(prev.clock,timed)};
            });}}/>
        </div>
        <section className="flex flex-wrap items-center justify-between gap-2">
          <details className="w-full">
            <summary className="min-h-11 py-3 text-gray-600 dark:text-gray-300 cursor-pointer text-sm">{t('night.view')} · {t(('night.'+n.view) as TranslationKey)}</summary>
            <div className="flex items-center flex-wrap gap-2">
              {(['simple','advanced','director'] as const).map(v=><button key={v} className="desk-btn" aria-pressed={n.view===v}
                onClick={()=>{setMore(false);setNight({...n,view:v});}}>{t(('night.'+v) as TranslationKey)}</button>)}
              <LanguageSwitcher/><ThemeSwitcher/>
            </div>
            <p className="mt-2 text-sm">{t('night.simpleHint')}</p>
          </details>
        </section>
      </main>
    </div>
    {tv && <NightTV source={data} onClose={()=>{ if(document.fullscreenElement) void document.exitFullscreen().catch(()=>{}); setTV(false); }}/>}
    {help && <Suspense fallback={null}><HelpCenter onClose={()=>setHelp(false)}/></Suspense>}
  </div>;
}
