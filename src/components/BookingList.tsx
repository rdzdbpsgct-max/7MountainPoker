import { useState } from 'react';
import { moneyDigits, journalCash, parseCents, reversal, type Booking, type Desk } from '../domain/logic';
import { useTranslation } from '../i18n';
import { showToast } from '../domain/toast';
import { printTicket } from '../domain/logic';

interface Props {
  desk: Desk;
  symbol: string;
  onReverse: (row: Booking) => void;
  finished?: boolean;
}

export function BookingList({ desk, symbol, onReverse, finished }: Props) {
  const { t, language } = useTranslation();
  const [count, setCount] = useState('');
  const [confirm, setConfirm] = useState('');
  const cash = journalCash(desk);
  const actual = parseCents(count);
  const money = (n: number) => (n / 100).toLocaleString(language, moneyDigits) + ' ' + symbol;
  const cancelled = new Set(desk.rows.map(r => r.original));
  return <section className="space-y-2 border-t border-gray-200 dark:border-gray-700 pt-3">
    <strong className="tabular-nums">{t('desk.expected')} · {money(cash)}</strong>
    {desk.rows.some(r => r.method === 'unknown') && <p>{t('desk.legacyHint')}</p>}
    <label className="block">{t('desk.actual')}
      <input className="desk-field" inputMode="decimal" value={count} onChange={e => setCount(e.target.value)} />
    </label>
    {count && <p role="status">{actual === undefined ? t('desk.invalid') : t('desk.diff') + ' ' + money(actual - cash)}</p>}
    <ol className="divide-y divide-gray-200 dark:divide-gray-700">
      {[...desk.rows].reverse().map((row, i) => {
        const no = desk.rows.length - i;
        const source = row.original ? ' ↩ #' + (desk.rows.findIndex(r => r.id === row.original) + 1) : '';
        const title = '#' + no + source + ' · ' + t(`desk.${row.kind}`) + ' ' + row.name;
        const amount = money(row.amount) + ' · ' + t(`desk.${row.method}`);
        const time = row.at ? new Date(row.at).toLocaleString(language) : '';
        const canCancel = row.kind !== 'cancel' && !cancelled.has(row.id) && (finished ? row.kind === 'prize' : row.kind !== 'prize');
        return <li key={row.id} className="py-2 break-words">
          <div className="flex flex-wrap justify-between gap-1"><b>{title}</b><span className="tabular-nums">{amount}</span></div>
          <div className="flex flex-wrap items-center gap-2">
            <small className="mr-auto">{time}</small>
            <button type="button" className="desk-btn" onClick={() => { if (!printTicket([t('desk.receipt'), desk.tournament, title, amount, time, row.id, row.entry])) showToast(t('desk.printError')); }}>{t('desk.receipt')}</button>
            {canCancel && <button type="button" className="desk-btn" onClick={() => setConfirm(confirm === row.id ? '' : row.id)}>{t('desk.cancel')}</button>}
          </div>
          {canCancel && confirm === row.id && <button type="button" className="desk-primary" onClick={() => {
            const next = reversal(desk, row.id);
            if (next) onReverse(next);
            setConfirm('');
          }}>{t('desk.reverse')} #{no} · {money(-row.amount)}</button>}
        </li>;
      })}
    </ol>
  </section>;
}
