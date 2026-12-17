import { moneyDigits } from '../domain/logic';
import { useState } from 'react';
import { admission, computeEntryPaymentCents, findPlayerSeat, freeSeats, isLateRegistrationOpen,
  isPlayerNameTaken, previewPlayerNames, register, type Registration } from '../domain/logic';
import type { TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';

interface Props {
  query: string;
  onQuery: (value: string) => void;
  config: TournamentConfig;
  index: number;
  symbol: string;
  onChange: (config: TournamentConfig) => void;
}

const statuses = ['registered','present','waiting'] as const;

export function RegistrationDesk({ query, onQuery, config, index, symbol, onChange }: Props) {
  const { t, language } = useTranslation();
  const [input, setInput] = useState('');
  const [id, setId] = useState('');
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState(false);
  const desk = config.desk!;
  const free = freeSeats(config);
  const { names, duplicates } = previewPlayerNames(input);
  const accepted = names.filter(name => !isPlayerNameTaken(name, config.players) &&
    !desk.queue.some(q => q.name.toLowerCase() === name.toLowerCase())).slice(0, 500 - desk.queue.length);
  const candidate = admission(config, id, index, false);
  const player = candidate !== config ? candidate.players.find(p => p.id === id) : undefined;
  const place = player && findPlayerSeat(candidate.tables ?? [], id);
  const seat = place ? place.table.name + ' · #' + place.seat.seatNumber : t('desk.single');
  const due = player && (computeEntryPaymentCents(player, config).due / 100).toLocaleString(language, moneyDigits);
  const open = isLateRegistrationOpen(config, index, config.levels);
  const update = (queue: Registration[]) => onChange({ ...config, desk: { ...desk, queue } });
  const matches = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());
  return <section className="space-y-3">
    <strong>{t('desk.free')} {free} · {t('desk.queue')} {desk.queue.length}</strong>
    {!open && <p>{t('desk.closed')}</p>}
    <label className="block">{t('desk.names')}
      <textarea className="desk-field" rows={3} maxLength={30000} value={input} onChange={e => setInput(e.target.value)} />
    </label>
    <label className="block">{t('desk.file')}
      <input type="file" accept=".csv,.txt,text/csv,text/plain" className="desk-field" onChange={async e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
          if (file.size > 60000) throw new Error();
          const names = (await file.text()).split(/\r?\n/).map(line => line.split(/[;,\t]/)[0]!.trim().replace(/^"|"$/g,''));
          if (/^(name|spieler|player)$/i.test(names[0] ?? '')) names.shift();
          setInput(names.join('\n'));
          setError(false);
        } catch { setError(true); }
      }} />
    </label>
    {error && <p role="alert">{t('desk.fileError')}</p>}
    {input && <>
      <p className="break-words">{t('desk.preview')} · {accepted.join(', ')}</p>
      <p>{t('desk.excluded')} {names.length - accepted.length + duplicates.length}</p>
      <button className="desk-primary" disabled={!accepted.length} onClick={() => {
        onChange(register(config, accepted, free ? 'registered' : 'waiting'));
        setInput('');
      }}>{t('desk.add')} ({accepted.length})</button>
    </>}
    <input type="search" className="desk-field" aria-label={t('desk.byName')} placeholder={t('desk.byName')} value={query} onChange={e => { setId(''); onQuery(e.target.value); }} />
    {desk.queue.filter(q => matches(q.name)).map(q => <div key={q.id} className="space-y-2 border-t border-gray-200 dark:border-gray-700 pt-2">
      <strong className="break-words">{q.name}</strong>
      <div className="flex flex-wrap gap-2 items-center">
        <select className="desk-field flex-1 basis-36" aria-label={q.name} value={q.status} onChange={e =>
          update(desk.queue.map(item => item === q ? { ...q, status: e.target.value as Registration['status'] } : item))}>
          {statuses.map(status => <option key={status} value={status}>{t(`desk.${status}`)}</option>)}
        </select>
        <button className="desk-btn" disabled={!free || !open || q.status === 'registered'} onClick={() => { setPaid(false); setId(q.id); }}>{t('desk.assign')}</button>
        <button className="desk-btn" onClick={() => update(desk.queue.filter(item => item !== q))}>{t('desk.remove')}</button>
      </div>
      {q.id === id && player && <div className="rounded-lg p-3 bg-gray-100 dark:bg-gray-800">
        <p>{player.name} · {seat} · {config.startingChips.toLocaleString(language)} {t('desk.chips')} · {due} {symbol}</p>
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} />{t('desk.cashPaid')}</label>
        <button className="desk-primary break-words" onClick={() => {
          onChange(paid ? admission(config, id, index, true) : candidate);
          setId('');
        }}>{t('desk.admit')} · {player.name} · {seat} · {due} {symbol} · {t(paid ? 'desk.cash' : 'desk.open')}</button>
        <button className="desk-btn mt-1" onClick={() => setId('')}>{t('app.cancel')}</button>
      </div>}
    </div>)}
    {config.players.filter(p => matches(p.name)).map(p => <p key={p.id} className="break-words">{p.name} · {t(p.status === 'active' ? 'desk.seated' : 'desk.out')}</p>)}
  </section>;
}
