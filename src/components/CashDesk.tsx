import { useState } from 'react';
import { moneyDigits, book, booking, computeEntryPaymentCents, parseCents, type Booking } from '../domain/logic';
import type { TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';
import { BookingList } from './BookingList';

interface Props {
  config: TournamentConfig;
  symbol: string;
  committed: boolean;
  onChange: (config: TournamentConfig) => void;
}

const kinds = ['deposit','refund','float','sponsor'] as const;

export function CashDesk({ config, symbol, onChange, committed }: Props) {
  const { t, language } = useTranslation();
  const [kind, setKind] = useState<typeof kinds[number]>('deposit');
  const [method, setMethod] = useState<'cash' | 'digital'>('cash');
  const [input, setInput] = useState('');
  const [id, setId] = useState('');
  const [error, setError] = useState(false);
  const person = kind === 'deposit' || kind === 'refund';
  const player = person ? config.players.find(p => p.id === id) ?? config.players[0] : undefined;
  const paid = player && computeEntryPaymentCents(player, config);
  const amount = parseCents(input);
  const apply = (row: Booking) => {
    const next = book(config, row);
    setError(next === config);
    if (next !== config) {
      onChange(next);
      setInput('');
    }
  };
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-2">
      <label>{t('desk.kind')}<select className="desk-field" value={kind} onChange={e => setKind(e.target.value as typeof kind)}>
        {kinds.map(k => <option key={k} value={k}>{t(`desk.${k}`)}</option>)}
      </select></label>
      <label>{t('desk.method')}<select className="desk-field" disabled={kind === 'float'} value={kind === 'float' ? 'cash' : method} onChange={e => setMethod(e.target.value as typeof method)}>
        <option value="cash">{t('desk.cash')}</option><option value="digital">{t('desk.digital')}</option>
      </select></label>
    </div>
    {paid && <>
      <label className="block">{t('desk.entry')}<select className="desk-field" value={player?.id} onChange={e => setId(e.target.value)}>
        {config.players.map((p, i) => <option value={p.id} key={p.id}>#{i + 1} · {p.name}</option>)}
      </select></label>
      <p className="tabular-nums">{t('desk.paid')} {(paid.paid / 100).toLocaleString(language, moneyDigits)} {symbol} · {t('desk.open')} {(paid.open / 100).toLocaleString(language, moneyDigits)} {symbol}</p>
    </>}
    <label className="block">{t('desk.amount')} ({symbol})
      <input className="desk-field" inputMode="decimal" value={input} onChange={e => { setInput(e.target.value); setError(false); }} />
    </label>
    {input && !amount && <p role="alert">{t('desk.invalid')}</p>}
    <button className="desk-primary" disabled={!amount || !committed} onClick={() => amount && apply(booking(kind, amount, kind === 'float' ? 'cash' : method, player))}>{t('desk.book')}</button>
    {error && <p role="alert">{t('desk.rejected')}</p>}
    {committed && <BookingList desk={config.desk!} symbol={symbol} onReverse={apply} />}
  </div>;
}
