import { useState } from 'react';
import { findPlayerSeat, moneyDigits, book, booking, computeEntryPaymentCents, parseCents, type Booking } from '../domain/logic';
import type { TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';
import { BookingList } from './BookingList';

interface Props {
  query: string;
  onQuery: (value: string) => void;
  config: TournamentConfig;
  symbol: string;
  committed: boolean;
  id: string;
  onEntry: (value: string) => void;
  onChange: (config: TournamentConfig) => void;
}

const kinds = ['deposit','refund','float','sponsor'] as const;

export function CashDesk({ query, onQuery, id, onEntry, config, symbol, onChange, committed }: Props) {
  const { t, language } = useTranslation();
  const [kind, setKind] = useState<typeof kinds[number]>('deposit');
  const [method, setMethod] = useState<'cash' | 'digital'>('cash');
  const [draft, setDraft] = useState<{ entry: string | undefined; text: string }>();
  const [error, setError] = useState(false);
  const person = kind === 'deposit' || kind === 'refund';
  const entries = config.players.map((p, index) => {
    const seat = findPlayerSeat(config.tables ?? [], p.id);
    const location = seat ? ' · ' + seat.table.name + ' #' + seat.seat.seatNumber : '';
    return { player: p, label: '#' + (index + 1) + ' · ' + p.name + location };
  }).filter(item => item.label.toLowerCase().includes(query.trim().toLowerCase()));
  const player = person ? (id ? entries.find(item => item.player.id === id) : entries[0])?.player : undefined;
  // A change from another device can alter the first table search hit.
  // Discard the draft before showing a different entry under the same query.
  if (draft && draft.entry !== player?.id) setDraft(undefined);
  const input = draft?.text ?? '';
  const reset = () => { setDraft(undefined); setError(false); };
  const paid = player && computeEntryPaymentCents(player, config);
  const amount = parseCents(input);
  const apply = (row: Booking) => {
    const next = book(config, row);
    setError(next === config);
    if (next !== config) {
      onChange(next);
      setDraft(undefined);
    }
  };
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-2">
      <label>{t('desk.kind')}<select className="desk-field" value={kind} onChange={e => { reset(); setKind(e.target.value as typeof kind); }}>
        {kinds.map(k => <option key={k} value={k}>{t(`desk.${k}`)}</option>)}
      </select></label>
      <label>{t('desk.method')}<select className="desk-field" disabled={kind === 'float'} value={kind === 'float' ? 'cash' : method} onChange={e => setMethod(e.target.value as typeof method)}>
        <option value="cash">{t('desk.cash')}</option><option value="digital">{t('desk.digital')}</option>
      </select></label>
    </div>
    {person && <>
      <input type="search" className="desk-field" aria-label={t('desk.search')} placeholder={t('desk.search')}
        value={query} onChange={e => { reset(); onEntry(''); onQuery(e.target.value); }} />
      <label className="block">{t('desk.entry')}<select className="desk-field" value={player?.id ?? ''}
        disabled={!entries.length} onChange={e => { reset(); onEntry(e.target.value); }}>
        {!player && <option value="" disabled>{t('desk.noEntry')}</option>}
        {entries.map(item => <option value={item.player.id} key={item.player.id}>{item.label}</option>)}
      </select></label>
      {paid && <p className="tabular-nums">{t('desk.paid')} {(paid.paid / 100).toLocaleString(language, moneyDigits)} {symbol} · {t('desk.open')} {(paid.open / 100).toLocaleString(language, moneyDigits)} {symbol}</p>}
    </>}
    <label className="block">{t('desk.amount')} ({symbol})
      <input className="desk-field" inputMode="decimal" value={input} onChange={e => { setDraft({ entry: player?.id, text: e.target.value }); setError(false); }} />
    </label>
    {input && !amount && <p role="alert">{t('desk.invalid')}</p>}
    <button className="desk-primary" disabled={!amount || !committed || (person && !player)} onClick={() => amount && apply(booking(kind, amount, kind === 'float' ? 'cash' : method, player))}>{t('desk.book')}</button>
    {error && <p role="alert">{t('desk.rejected')}</p>}
    <BookingList committed={committed} desk={config.desk!} symbol={symbol} onReverse={apply} />
  </div>;
}
