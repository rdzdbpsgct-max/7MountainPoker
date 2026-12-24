import { useState } from 'react';
import { getCached, loadLeagues, saveAtomically, saveGameDay, csvSafe, downloadExport } from '../domain/logic';
import { nightDay, nightStandings, type Night, type Round, type Standing } from '../domain/night';
import { nightScores } from '../domain/nightGame';
import { useTranslation } from '../i18n';
import { NightReplay } from './NightReplay';
import { NightShare } from './NightShare';
import { AppIcon } from './AppIcon';

function LeagueTransfer({ round }: { round: Round }) {
  const { t } = useTranslation();
  const leagues = loadLeagues();
  const [target,setTarget] = useState('');
  const [state,setState] = useState<'idle'|'busy'|'failed'|'saved'>('idle');
  if (!leagues.length) return null;
  const league = leagues.find(l => l.id===target);
  const duplicate = () => getCached('gameDays').some(d => d.id==='night-'+round.id);
  if (state==='saved' || (state!=='busy' && duplicate())) return <p role="status">{t('night.recorded')}</p>;
  return <div className="space-y-2 border-t border-gray-200 dark:border-gray-700 py-3">
    <p className="text-sm">{t('night.leagueTip')}</p>
    <select value={target} onChange={e=>setTarget(e.target.value)} aria-label={t('night.leagueChoose')} className="desk-field">
      <option disabled value="">{t('night.leagueChoose')}</option>
      {leagues.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
    </select>
    <button className="desk-btn" disabled={!league || state==='busy'} onClick={async () => {
      if (!league || duplicate() || !window.confirm(t('night.leagueConfirm',{name:league.name}))) return;
      setState('busy');
      try {
        await saveAtomically(() => saveGameDay(nightDay(round,league)));
        setState('saved');
      } catch { setState('failed'); }
    }}>{t('night.league')}</button>
    {state==='failed' && <p role="alert">{t('night.failed')}</p>}
  </div>;
}

function Scores({ rows }: { rows: (Standing & {rank:number})[] }) {
  const { t } = useTranslation();
  return <ol className="divide-y divide-gray-200 dark:divide-gray-700">
    {rows.map(r => <li key={r.name} className="flex gap-3 justify-between py-3 items-center">
      <b className="font-timer text-[var(--accent-text)]">{r.rank}.</b>
      <div className="flex-1 min-w-0 wrap-anywhere"><strong>{r.name}</strong>
        <p className="text-xs text-gray-600 dark:text-gray-300">{t('night.rounds',{n:r.appearances})} · {t('night.wins',{n:r.wins})} · {t('nightGame.kos',{n:r.knockouts})}</p>
      </div>
      {r.points > 0 && <strong>{t('nightGame.points',{n:r.points})}</strong>}
    </li>)}
  </ol>;
}

interface Props { night: Night; start: () => void; demo: () => void }

export function NightResults({ night:n, start, demo }: Props) {
  const { t, language } = useTranslation();
  const [period,setPeriod] = useState<'current'|'month'|'currentSeason'|'overall'>('current');
  const [selected,setSelected] = useState('');
  const [imageError,setImageError] = useState(false);
  const now = new Date();
  const rounds = n.history.filter(r => {
    if (period==='month') {
      const day=new Date(r.date);
      return now.getFullYear()===day.getFullYear() && now.getMonth()===day.getMonth();
    }
    return period==='current' ? r.event===n.event : period==='currentSeason' ? r.season===n.season : true;
  });
  const chosen = rounds.find(r=>r.id===selected) ?? rounds[rounds.length-1];
  const games = rounds.map(r=>r.game);
  const rows = nightStandings(games);
  const teams = nightStandings(games,true);
  const live = period==='current' && n.game ? nightStandings([...games,n.game]) : null;
  const heading = period==='current' ? n.title || t('night.standings') : t(('night.'+period) as 'night.overall');
  const kos = Math.max(0,...rows.map(r=>r.knockouts));
  const streak = Math.max(0,...rows.map(r=>r.streak));
  const text = [heading,...rows.map(row=> row.rank+'. '+row.name+' · '+t('nightGame.points',{n:row.points})+' · '+t('night.wins',{n:row.wins}))].join('\n');

  async function picture() {
    try {
      await document.fonts.ready;
      const canvas=document.createElement('canvas');
      const count = Math.min(10,rows.length);
      canvas.width=1080;
      canvas.height=310+count*94;
      const ctx=canvas.getContext('2d');
      if (!ctx) throw Error();
      const mark=new Image();
      mark.src=import.meta.env.BASE_URL+'brand-mark.svg';
      await mark.decode();
      ctx.fillStyle='#080e18'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(mark,52,55,66,60);
      ctx.fillStyle='#32daa0'; ctx.font='800 52px "Bricolage Grotesque", sans-serif';
      ctx.fillText(t('app.title'),138,104);
      ctx.fillStyle='#ffffff'; ctx.fillText(heading,58,200,966);
      ctx.font='600 40px "Instrument Sans", sans-serif';
      rows.slice(0,count).forEach((row,i) => {
        const y=302+i*94;
        ctx.fillStyle=row.rank===1?'#32daa0':'#ffffff';
        ctx.fillText(row.rank+'. '+row.name,58,y,638);
        ctx.textAlign='right';ctx.fillText(t('nightGame.points',{n:row.points}),1024,y,304);ctx.textAlign='left';
      });
      const link=document.createElement('a');
      link.href=canvas.toDataURL();link.download='7Mountain.png';link.click();setImageError(false);
    } catch { setImageError(true); }
  }
  return <div className="space-y-4">
    <section className="night-card space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2>{t('night.standings')}</h2>
        <select className="desk-field sm:max-w-64" aria-label={t('night.period')} value={period}
          onChange={e=>{setPeriod(e.target.value as typeof period);setSelected('');}}>
          {(['current','month','currentSeason','overall'] as const).map(p =>
            <option key={p} value={p} disabled={p==='currentSeason'&&!n.season}>{t(('night.'+p) as 'night.overall')}{p==='currentSeason'&&n.season?' · '+n.season:''}</option>)}
        </select>
      </div>
      {live && <><p className="text-sm font-bold">{t('night.live')}</p><Scores rows={live}/></>}
      {!rows.length && !live && <div className="space-y-3"><p>{t('night.empty')}</p>
        <button className="desk-btn" onClick={demo}>{t('night.demo')}</button></div>}
      {rows.length>0 && <>
        <div className="bg-gray-950 text-white rounded-2xl p-4 text-center motion-safe:animate-fade-in">
          <div className="text-brand flex items-center justify-center gap-2 font-semibold">
            <AppIcon name="trophy" />{t(period==='current'?'night.winner':'night.seasonWinner')}
          </div>
          <p className="text-3xl font-display font-extrabold mt-1 wrap-anywhere">{rows.filter(r=>r.rank===1).map(r=>r.name).join(" · ")}</p>
          <p className="text-gray-300">{t('nightGame.points',{n:rows[0]!.points})} · {t('night.wins',{n:rows[0]!.wins})}</p>
        </div>
        <p className="text-sm">{t('night.breakdown')}</p>
        <Scores rows={rows}/>
        {!!teams.length && <><h3 className="font-bold">{t('night.teams')}</h3><Scores rows={teams}/></>}
        <h3 className="font-bold">{t('night.trophies')}</h3>
        <div className="grid gap-2 sm:grid-cols-2 text-sm wrap-anywhere">
          {!!kos && <p className="night-award">{t('night.king')} · {kos}<strong className="block">{rows.filter(r=>r.knockouts===kos).map(r=>r.name).join(' · ')}</strong></p>}
          {streak>1 && <p className="night-award">{t('night.streak')} · {streak}<strong className="block">{rows.filter(r=>r.streak===streak).map(r=>r.name).join(' · ')}</strong></p>}
          {rounds.map((r,i) => {
            const winner=nightScores(r.game)[0]!;
            return <p key={r.id} className="night-award">{t('night.roundTitle',{n:i+1})} · {winner.prize||t('night.trophy')}<strong className="block">{winner.name}</strong></p>;
          })}
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <NightShare text={text} label={t('night.share')}/>
          <button className="desk-btn" onClick={picture}>{t('night.image')}</button>
          <button className="desk-btn" onClick={()=>downloadExport({
            content: [t('night.csvColumns'), ...rows.map(r=>[r.rank,csvSafe(r.name),r.points,r.wins,r.knockouts,r.appearances].join(','))].join('\r\n'),
            filename:'7Mountain.csv',mimeType:'text/csv;charset=utf-8'
          })}>{t('night.csv')}</button>
        </div>
        {imageError && <p role="alert">{t('night.badImage')}</p>}
      </>}
      <button className="desk-primary" onClick={start}>{t(n.game?'night.play':'night.next')}</button>
    </section>
    {chosen && <section className="night-card space-y-4">
      <h2>{t('night.archive')}</h2>
      <select aria-label={t('night.archive')} className="desk-field" value={chosen.id}
        onChange={e=>setSelected(e.target.value)}>
        {rounds.map((r,i)=><option key={r.id} value={r.id}>{i+1}. {r.title} · {new Date(r.date).toLocaleString(language)} · {t(('nightGame.'+r.game.rules.format) as 'nightGame.classic')}</option>)}
      </select>
      <NightReplay key={chosen.id} game={chosen.game}/>
      <LeagueTransfer key={'transfer-'+chosen.id} round={chosen}/>
    </section>}
  </div>;
}
