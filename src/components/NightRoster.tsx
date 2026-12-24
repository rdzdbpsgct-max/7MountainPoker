import { useState } from 'react';
import { useTranslation } from '../i18n';
import { field, legalName, nextNight, respond, type Attendance, type Guest, type Night } from '../domain/night';
import { nightCalendar, validNightDate } from '../domain/nightCalendar';
import { downloadExport, getCached, normalizePlayerName } from '../domain/logic';
import { NightShare } from './NightShare';
import { NumberStepper } from './NumberStepper';

interface Props {
  night: Night;
  onChange: (night: Night) => void;
  openRound: () => void;
  setup: string[];
}

export function NightRoster({ night: n, onChange, setup, openRound }: Props) {
  const { t, language } = useTranslation();
  const [names, setNames] = useState('');
  const [skipped, setSkipped] = useState(0);
  const { players, waiting } = field(n);
  const title = n.title.trim() || t('night.entry');
  const date = n.date && new Date(n.date).toLocaleString(language, {dateStyle:'medium',timeStyle:'short'});
  const ics = nightCalendar(n, title);
  const text = [title, date, n.venue, n.repeat !== 'once' && t(('night.' + n.repeat) as 'night.weekly' | 'night.monthly'),
    t('night.capacity') + ' · ' + n.capacity, n.house, t('night.reply')].filter(Boolean).join('\n');
  const change = (patch: Partial<Night>) => {
    if (patch.date && !validNightDate(patch.date)) return;
    if (patch.date !== undefined || patch.repeat !== undefined) patch.monthDay = undefined;
    if ([patch.title,patch.venue,patch.season].some(s=>s && !legalName(s,120))) return;
    onChange({ ...n, ...patch });
  };
  const register = (list: string[]) => {
    let guests = n.guests;
    const rejected: string[] = [];
    for (const raw of list) {
      const name = raw.trim();
      if (!name) continue;
      if (!legalName(name) || guests.length >= 192 || guests.some(g => normalizePlayerName(g.name) === normalizePlayerName(name))) {
        rejected.push(name);
      } else guests = respond(guests, name, 'yes');
    }
    setSkipped(rejected.length);
    setNames(rejected.join('\n'));
    change({ guests });
  };
  const regulars = getCached('players').filter(p => !n.guests.some(g => normalizePlayerName(p.name) === normalizePlayerName(g.name)));
  function update(guest: Guest, patch: Partial<Guest>) {
    if (patch.team && !legalName(patch.team,30)) return;
    change({ guests: n.guests.map(g => g === guest ? { ...g, ...patch } : g) });
  }
  return <div className="space-y-4">
    <section className="night-card space-y-3">
      <h2>{t('night.organize')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>{t('night.title')}<input className="desk-field" maxLength={80} disabled={!!n.game} value={n.title}
          onChange={e => change({title:e.target.value})} placeholder={t('night.entry')} /></label>
        <label>{t('night.date')}<input type="datetime-local" max="9999-12-31T23:59" className="desk-field" value={n.date}
          onChange={e => change({date:e.target.value})} /></label>
        <label>{t('night.venue')}<input className="desk-field" maxLength={120} value={n.venue}
          onChange={e => change({venue:e.target.value})} /></label>
        <label>{t('night.repeat')}<select className="desk-field" value={n.repeat}
          onChange={e => change({repeat:e.target.value as Night['repeat']})}>
          {(['once','weekly','monthly'] as const).map(s => <option value={s} key={s}>{t(('night.'+s) as 'night.once')}</option>)}
        </select></label>
        <label>{t('night.season')}<input className="desk-field" maxLength={40} disabled={!!n.game} value={n.season}
          onChange={e => change({season:e.target.value})} /></label>
        <div><p>{t('night.minutes')}</p>{n.game?.rules.format==='timed' ? <b>{n.minutes}</b> : <NumberStepper value={n.minutes} min={1} max={1440} step={15} label={t('night.minutes')}
          onChange={v => change({minutes:Math.round(v)})}/>}</div>
      </div>
      <label className="block">{t('night.house')}<textarea className="desk-field" maxLength={2000}
        value={n.house} onChange={e => change({house:e.target.value})}/></label>
      <details><summary className="py-3 cursor-pointer">{t('night.later')}</summary>
        <p className="whitespace-pre-line wrap-anywhere">{text}</p>
      </details>
      <div className="flex flex-wrap gap-2">
        <NightShare text={text} label={t('night.invite')} />
        <button className="desk-btn" disabled={!ics} onClick={() => ics && downloadExport({
          content:ics, mimeType:'text/calendar;charset=utf-8', filename:'7Mountain.ics' })}>{t('night.calendar')}</button>
      </div>
    </section>
    <section className="night-card space-y-3">
      <h2>{t('night.participants')}</h2>
      <label className="block">{t('night.list')}<textarea data-testid="night-names" className="desk-field" rows={3}
        maxLength={10000} placeholder={t('night.names')} value={names}
        onChange={e => { setNames(e.target.value); setSkipped(0); }}/></label>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary rounded-xl min-h-11 px-4" disabled={!names.trim()} onClick={() => register(names.split(/[\n,;]+/))}>{t('night.add')}</button>
        {setup.length > 0 && <button className="desk-btn" onClick={() => register(setup)}>{t('night.addSetup')}</button>}
        {regulars.length > 0 && <select aria-label={t('night.addClub')} className="desk-field" value=""
          onChange={e => register([e.target.value])}><option disabled value="">{t('night.addClub')}</option>
          {regulars.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}</select>}
      </div>
      {skipped > 0 && <p role="status">{t('night.skipped',{count:skipped})} {t('night.duplicate')}</p>}
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div><p>{t('night.capacity')}</p><NumberStepper value={n.capacity} min={2} max={96} label={t('night.capacity')}
          onChange={v => change({capacity:Math.round(v)})}/></div>
        <label className="inline-flex gap-2 min-h-11 items-center"><input type="checkbox" checked={n.onlyHere}
          onChange={e => change({onlyHere:e.target.checked})}/>{t('night.onlyHere')}</label>
      </div>
      <p className="font-bold" aria-live="polite">{t('night.admitted',{n:players.length,max:n.capacity})}</p>
      {n.game && <p>{t('night.rosterLocked')}</p>}
      {n.guests.map(g => <div key={g.name} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_150px_165px_auto] items-center gap-2 border-t border-gray-200 dark:border-gray-700 pt-2">
        <b className="wrap-anywhere">{g.name} {waiting.includes(g) && <small className="text-amber-700 dark:text-amber-300">{t('night.waiting')}</small>}</b>
        <select value={g.answer} aria-label={t('night.status',{name:g.name})} className="desk-field"
          onChange={e => change({guests:respond(n.guests,g.name,e.target.value as Attendance)})}>
          {(['yes','here','maybe','no'] as const).map(a => <option key={a} value={a}>{t(('night.'+a) as 'night.yes')}</option>)}
        </select>
        <input aria-label={t('night.team')+' · '+g.name} value={g.team ?? ''} maxLength={30} className="desk-field"
          placeholder={t('night.team')} onChange={e => update(g,{team:e.target.value})}/>
        <button className="desk-btn justify-self-end" aria-label={t('night.remove',{name:g.name})}
          onClick={() => change({guests:n.guests.filter(p => p !== g)})}>×</button>
      </div>)}
      <button className="desk-primary" onClick={openRound}>{t(n.game ? 'night.play' : 'night.openRound')}</button>
    </section>
    {!n.game && <button className="desk-btn" onClick={() => {
      if (window.confirm(t('night.confirmNext'))) onChange(nextNight(n));
    }}>{t('night.nextEvent')}</button>}
  </div>;
}
