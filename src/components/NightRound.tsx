import { formatTime } from '../domain/logic';
import { useTranslation } from '../i18n';
import { beginNightRound, field, nightTables, recordReady, resetHand, type Night } from '../domain/night';
import { nightRulesIssue, nightScores, type NightGameState } from '../domain/nightGame';
import { newClock } from '../domain/nightClock';
import { AppIcon } from './AppIcon';
import { NumberStepper } from './NumberStepper';
import { NightRulesEditor } from './NightRulesEditor';
import { NightGame } from './NightGame';

interface Props {
  night: Night;
  number: number;
  timeUp: boolean;
  running: boolean;
  startIn: number;
  onChange: (night: Night) => void;
  onFinish: (game: NightGameState) => void;
  navigate: (tab: 'clock' | 'plan' | 'cases' | 'demo') => void;
}

export function NightRound({ night:n, number, timeUp, running, startIn, onChange, onFinish, navigate }: Props) {
  const { t } = useTranslation();
  const { players } = field(n);
  const issue = nightRulesIssue(players, n.rules, n.stack);
  const game = n.game;
  const tables = game ? nightTables(game) : [];
  const openTables = tables.filter(table => table.length > 1).length;
  const cutoff = game?.rules.places.reduce((last,p,i)=>p>0 ? i+1 : last,0) ?? 0;
  const previous = n.history[n.history.length-1];
  const winner = previous && nightScores(previous.game)[0]?.name;
  function start() {
    if (issue || n.game) return;
    if (running && !window.confirm(t('night.confirmClock'))) return;
    onChange(beginNightRound(n));
  }
  if (game) {
    const active = game.players.length - game.events.length;
    return <div className="space-y-3">
      <section className="night-card space-y-3">
        <h2>{t('night.roundTitle',{n:number})}</h2>
        {cutoff && active === cutoff+1 ? <p>{t('night.cutoff')}</p> : null}
        {!startIn && !timeUp && tables.length > 1 && <details open={n.view==='director'}>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('night.handoff')} · {t('night.hand',{n:n.handNumber ?? n.hand})} · {n.ready.length}/{openTables}</summary>
          <p className="text-sm">{t('night.allReady')}</p>
          <div className="my-2 grid gap-2 sm:grid-cols-2">
            {tables.map((table,i) => <button key={i} className="desk-btn text-left py-2" disabled={table.length < 2} aria-pressed={n.ready.includes(i+1)}
              onClick={() => onChange(n.ready.includes(i+1) ? {...n, ready:n.ready.filter(j => j!==i+1)} : recordReady(n,i+1,n.hand))}>
              {n.ready.includes(i+1) && '✓ '}{t('night.ready',{n:i+1})}
              <small className="block wrap-anywhere">{table.join(' · ')}</small>
            </button>)}
          </div>
          <button className="desk-primary" disabled={tables.some((group,i) => group.length > 1 && !n.ready.includes(i+1))}
            onClick={() => onChange(resetHand(n))}>{t('night.nextHand')}</button>
        </details>}
        {startIn > 0 ? <button className="desk-btn w-full" onClick={()=>navigate('clock')}>
          {t('night.startIn',{time:formatTime(startIn)})}
        </button> : <NightGame game={game} timeUp={timeUp} onChange={next =>
          onChange(next.events === game.events ? {...n,game:next} : resetHand({...n,game:next}))} onFinish={onFinish}/>}
      </section>
      <button className="desk-btn" onClick={() => {
        if (window.confirm(t('night.resetAsk'))) onChange(resetHand({ ...n, game:null,
          clock:{ ...newClock(n.clock.levels),audio:n.clock.audio } }));
      }}>{t('night.reset')}</button>
    </div>;
  }
  return <section className="night-card space-y-4">
    <div className="flex items-center justify-between flex-wrap gap-2">
      <h2>{t('night.roundTitle',{n:number})}</h2>
      <button className="desk-btn inline-flex items-center gap-2" onClick={() => navigate('plan')}>
        <AppIcon name="users" size={18}/>{t('night.people',{n:players.length})}</button>
    </div>
    {players.length < 2 && <div className="space-y-3">
      <p>{t('night.need')}</p>
      <button className="desk-primary" onClick={() => navigate('plan')}>{t('night.roster')}</button>
      {n.guests.length===0 && <button className="desk-btn w-full" data-testid="night-sample"
        onClick={() => onChange({...n,guests:Array.from({length:Math.min(8,n.capacity)},(_,i)=>({
          name:t('logic.defaultPlayerName',{n:i+1}), answer:'here' as const}))})}>{t('night.sample',{n:Math.min(8,n.capacity)})}</button>}
    </div>}
    {players.length > 0 && <p className="text-sm wrap-anywhere text-gray-600 dark:text-gray-300">{players.map(p=>p.name).join(' · ')}</p>}
    <NightRulesEditor rules={n.rules} players={players} onChange={rules => onChange({...n,rules})}/>
    {winner && players.some(p => p.name===winner) && <button className="desk-btn text-sm"
      onClick={() => onChange({...n,rules:{...n.rules,champion:winner,championBonus:n.rules.championBonus||2}})}>
      {t('night.previousWinner')} · {winner}</button>}
    <div className="flex items-center justify-between flex-wrap gap-2">{t('night.stack')}
      <NumberStepper label={t('night.stack')} value={n.stack} onChange={v => onChange({...n,stack:Math.round(v)})}
        min={1} max={1000000000} step={1000} inputClassName="w-24"/></div>
    {n.rules.format==='timed' && <div className="flex items-center justify-between flex-wrap gap-2">{t('night.duration')}
      <NumberStepper label={t('night.duration')} value={n.timeLimit ?? n.minutes} onChange={v => onChange({...n,timeLimit:Math.round(v)})}
        min={1} max={1440} step={5}/></div>}
    <label className="flex items-center gap-2 min-h-11">
      <input type="checkbox" checked={n.shuffle} onChange={e => onChange({...n,shuffle:e.target.checked})}/>{t('night.shuffle')}
    </label>
    <div className="flex gap-2 flex-wrap">
      <button className="desk-btn" onClick={() => navigate('clock')}>{t('night.blinds')}</button>
      <button className="desk-btn" onClick={() => navigate('cases')}>{t('night.useCase')}</button>
      <button className="desk-btn" onClick={() => navigate('demo')}>{t('night.demo')}</button>
    </div>
    <p className="text-sm text-gray-600 dark:text-gray-300">{t('night.clockHint')}</p>
    {issue && players.length >= 2 && <p role="alert">{t(issue)}</p>}
    <button className="desk-primary" data-testid="night-start" disabled={!!issue} onClick={start}>{t('night.playNow')}</button>
    <details>
      <summary className="min-h-11 py-3 cursor-pointer">{t('night.guide')}</summary>
      <p>{t('night.guideText')}</p><h3 className="mt-4 font-bold">{t('night.ranking')}</h3><p>{t('night.hands')}</p>
    </details>
  </section>;
}
