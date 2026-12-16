import { useState } from 'react';
import { generateId, occupiedTables, readyForNextHand, releaseHand } from '../domain/logic';
import type { TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';

interface Props {
  paused: boolean;
  config: TournamentConfig;
  index: number;
  onChange: (config: TournamentConfig) => void;
}

export function RulesDesk({ paused, config, index, onChange }: Props) {
  const { t, language } = useTranslation();
  const [reason, setReason] = useState('');
  const [text, setText] = useState('');
  const desk = config.desk!;
  const notes = desk.notes ?? [];
  const checked = desk.chipsChecked ?? [];
  const club = desk.rules === 'club';
  return <section className="space-y-3">
    <label className="block">{t('desk.profile')}
      <select className="desk-field" value={club ? 'club' : 'home'} onChange={e => {
        const club = e.target.value === 'club';
        onChange({ ...config, desk: { ...desk, rules: club ? 'club' : 'home', manualTables: club } });
      }}>
        <option value="home">{t('desk.home')}</option><option value="club">{t('desk.club')}</option>
      </select>
    </label>
    <p>{t(club ? 'desk.clubHint' : 'desk.homeHint')}</p>
    {paused && desk.hand && !readyForNextHand(config) && <details className="rounded-lg border border-amber-500 p-2">
      <summary className="min-h-11 cursor-pointer py-3">{t('desk.exception')} · {t('desk.round')} {desk.hand.round}</summary>
      <p>{t('desk.wait')} {occupiedTables(config.tables).filter(table => !desk.hand!.ready.includes(table.id)).map(table => table.name).join(', ')}</p>
      <label className="block my-2">{t('desk.reason')}
        <input className="desk-field" value={reason} maxLength={250} onChange={e => setReason(e.target.value)} />
      </label>
      <button className="desk-primary" disabled={!reason.trim()} onClick={() => {
        onChange(releaseHand(config, reason, t('desk.exception')));
        setReason('');
      }}>{t('desk.authorize')}</button>
    </details>}
    <h3 className="font-bold">{t('desk.checks')}</h3>
    {[-1, -2, ...config.chips.denominations.map(d => d.value)].map(value =>
      <label key={value} className="min-h-11 flex gap-2 items-center">
        <input type="checkbox" checked={checked.includes(value)} onChange={e => onChange({ ...config, desk: { ...desk,
          chipsChecked: e.target.checked ? [...checked, value] : checked.filter(v => v !== value) } })} />
        {value === -1 ? t('desk.button') : value === -2 ? t('desk.blinds') : t('desk.color') + ' · ' + value}
      </label>)}
    <button className="desk-btn" onClick={() => onChange({ ...config, desk: { ...desk, chipsChecked: [] } })}>{t('desk.reset')}</button>
    <label className="block">{t('desk.private')}
      <textarea className="desk-field" value={text} onChange={e => setText(e.target.value)} maxLength={500} />
    </label>
    <button className="desk-primary" disabled={!text.trim()} onClick={() => {
      onChange({ ...config, desk: { ...desk, notes: [...notes, { id: generateId(), at: Date.now(), text: '#' + (index + 1) + ' · ' + text.trim() }] } });
      setText('');
    }}>{t('desk.note')}</button>
    {[...notes].reverse().map(n => <div key={n.id} className="space-y-1">
      <small>{new Date(n.at).toLocaleString(language)}</small>
      <p className={n.cancelled ? 'line-through break-words' : 'break-words'}>{n.text}</p>
      {!n.cancelled && <button className="desk-btn" onClick={() => onChange({ ...config, desk: { ...desk,
        notes: notes.map(item => item === n ? { ...n, cancelled: true } : item) } })}>{t('desk.retract')}</button>}
    </div>)}
  </section>;
}
