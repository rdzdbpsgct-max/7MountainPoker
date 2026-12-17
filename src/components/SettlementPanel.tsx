import { useMemo, useState, useSyncExternalStore } from 'react';
import type { Currency, TournamentResult } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { BookingList } from './BookingList';
import { moneyDigits, getCached, saveAtomically, setCachedItem, generateId, recordPrize, cents, type Booking } from '../domain/logic';
import { BANK_ID, computeSettlement, formatSettlementAsText, type SettlementMode } from '../domain/logic';
import { useTranslation } from '../i18n';
import { showToast } from '../domain/toast';

// The storage cache updates before IndexedDB commits. Keep the confirmed
// result available across tab changes and block another write to that game.
const pending = new Map<string, { confirmed: TournamentResult }>();
const subscribers = new Set<() => void>();
function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}
function notify() {
  subscribers.forEach(listener => listener());
}

interface Props {
  result: TournamentResult;
  currency?: Currency | undefined;
}

/** "Who pays whom" — minimal transfers or cash-box payouts for a finished tournament. */
export function SettlementPanel({ result: initial, currency }: Props) {
  const snapshot = useSyncExternalStore(subscribe, () => initial.desk
    ? pending.get(initial.id) ?? getCached('history').find(r => r.id === initial.id) ?? initial
    : initial);
  const busy = !('id' in snapshot);
  const result = busy ? snapshot.confirmed : snapshot;
  const [method, setMethod] = useState<'cash' | 'digital'>('cash');
  const [error, setError] = useState(false);
  const persist = async (row: Booking) => {
    if (busy || pending.has(result.id)) return;
    const next = recordPrize(result, row);
    if (next === result) { setError(true); return; }
    pending.set(result.id, { confirmed: result });
    notify();
    setError(false);
    try {
      await saveAtomically(() => {
        if (getCached('history').find(r => r.id === result.id) !== result) throw new Error('Stale result');
        setCachedItem('history', next, false);
      });
    } catch {
      setError(true);
      showToast(t('desk.retry'));
    } finally {
      pending.delete(result.id);
      notify();
    }
  };
  const { t, language } = useTranslation();
  const [choice, setChoice] = useState<SettlementMode>();
  const sym = CURRENCY_SYMBOLS[currency ?? result.currency ?? 'EUR'];
  const settlement = useMemo(() => computeSettlement(result, choice), [result, choice]);
  const { mode, payments } = settlement;
  const confirmed = payments !== null || (choice !== undefined && mode !== 'recorded');
  const bankLabel = t('settle.bank');
  const label = (name: string) => (name === BANK_ID ? bankLabel : name);
  const money = (n: number) => `${n.toLocaleString(language, moneyDigits)} ${sym}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatSettlementAsText(settlement, {
        title: `${t('settle.title')} – ${result.name || t('app.title')}`,
        currencySymbol: sym, locale: language,
        bankLabel,
        noTransfers: t('settle.none'),
      }));
      showToast(t('settle.copied'));
    } catch {
      showToast(t('clipboard.copyFailed'));
    }
  };

  const sortedBalances = result.players.map((p) => ({ name: p.name, net: p.netBalance })).sort((a, b) => b.net - a.net);

  return (
    <div className="space-y-4 print:hidden" data-private="" data-testid="settlement-panel">
      {result.desk && <details>
        <summary className="min-h-11 cursor-pointer font-semibold">{t('desk.journal')} · {t('desk.prize')}</summary>
        <fieldset aria-busy={busy} disabled={busy} className="space-y-2 min-w-0">
          <label>{t('desk.method')}<select className="desk-field" value={method} onChange={e => setMethod(e.target.value as typeof method)}>
            <option value="cash">{t('desk.cash')}</option><option value="digital">{t('desk.digital')}</option>
          </select></label>
          {settlement.balances.map((balance, i) => {
            const player = result.players[i];
            const id = player?.ledgerId;
            if (!id || mode === 'cashBox') return null;
            const total = cents(player.netBalance) + cents(player.paidAmount ?? 0);
            if (total <= 0) return null;
            // Keep the paid row in place so a second tap cannot hit the next winner.
            const paid = balance.net <= 0;
            return <button key={id} disabled={paid} className="desk-primary break-words" onClick={() => void persist({
              id: generateId(), at: Date.now(), kind: 'prize', method, entry: '', person: id,
              name: balance.name, amount: -cents(balance.net),
            })}>
              <span className="block">{t(paid ? 'desk.disbursed' : 'desk.pay')}</span>
              {t('desk.rank', { n: player.place })} · {balance.name} · {money(paid ? total / 100 : balance.net)}
              {!paid && ' · ' + t(method === 'digital' ? 'desk.digital' : 'desk.cash')}
            </button>;
          })}
          {busy && <p role="status">{t('desk.saving')}</p>}
          {error && <p role="alert">{t('desk.retry')}</p>}
          <BookingList finished desk={result.desk} symbol={sym} onReverse={row => void persist(row)} />
        </fieldset>
      </details>}
      {!payments && (
        <p className="text-sm text-amber-800 dark:text-amber-300" data-testid="settle-unknown">
          {t(mode === 'recorded' ? 'settle.incomplete' : 'settle.unknown')}
        </p>
      )}
      {mode !== 'recorded' && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('settle.modeLabel')}>
          {(['direct', 'cashBox'] as const).map((m) => {
            const selected = confirmed && mode === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setChoice(m)}
                data-testid={`settle-mode-${m}`}
                className={`min-h-11 px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${
                  selected
                    ? 'text-white border-transparent'
                    : 'bg-white dark:bg-gray-800/80 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700/60'
                }`}
                style={selected ? { backgroundColor: 'var(--accent-700)' } : undefined}
              >
                {t(m === 'direct' ? 'settle.modeDirect' : 'settle.modeCashBox')}
              </button>
            );
          })}
        </div>
      )}
      {payments && mode !== 'cashBox' && (
        <p className="text-sm font-medium tabular-nums text-gray-800 dark:text-gray-200" data-testid="settle-payments">
          {t('settle.paymentSummary', { paid: money(payments.paid), open: money(payments.open) })}
        </p>
      )}
      {confirmed && (
        <p className="text-xs text-gray-600 dark:text-gray-400">
          {t(mode === 'recorded' ? 'settle.recordedHint' : mode === 'direct' ? 'settle.modeDirectHint' : 'settle.modeCashBoxHint')}
        </p>
      )}

      <ul hidden={!confirmed} className="space-y-1.5" aria-label={t('settle.transfers')}>
        {confirmed && settlement.transfers.length === 0 && (
          <li className="text-sm text-gray-500 dark:text-gray-400">{t('settle.none')}</li>
        )}
        {confirmed && settlement.transfers.map((tr, i) => (
          <li
            key={`${tr.from}-${tr.to}-${i}`}
            data-testid="settle-transfer"
            className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800/60 text-sm"
          >
            <span className="min-w-0 truncate text-gray-900 dark:text-white">
              <strong>{label(tr.from)}</strong>
              <span aria-hidden="true"> → </span>
              <span className="sr-only"> {t('settle.paysTo')} </span>
              <strong>{label(tr.to)}</strong>
            </span>
            <span className="font-mono tabular-nums font-semibold text-gray-900 dark:text-white shrink-0">{money(tr.amount)}</span>
          </li>
        ))}
      </ul>

      {(result.rake ?? 0) > 0 || (result.addedMoney ?? 0) > 0 || (result.guaranteeTopUp ?? 0) > 0 ? (
        <p className="text-xs text-gray-600 dark:text-gray-400">
          {(result.rake ?? 0) > 0 && <span className="mr-3">{t('settle.rake', { amount: money(result.rake ?? 0) })}</span>}
          {(result.addedMoney ?? 0) > 0 && <span className="mr-3">{t('settle.added', { amount: money(result.addedMoney ?? 0) })}</span>}
          {(result.guaranteeTopUp ?? 0) > 0 && <span>{t('settle.topUp', { amount: money(result.guaranteeTopUp ?? 0) })}</span>}
        </p>
      ) : null}

      <details className="text-sm">
        <summary className="cursor-pointer text-gray-600 dark:text-gray-400 min-h-11 flex items-center">{t('settle.balances')}</summary>
        <ul className="mt-1 space-y-0.5">
          {sortedBalances.map((b) => (
            <li key={b.name} className="flex justify-between px-3 py-1 text-gray-800 dark:text-gray-200">
              <span className="truncate">{b.name}</span>
              <span className={`font-mono tabular-nums ${b.net > 0 ? 'text-emerald-700 dark:text-emerald-400' : b.net < 0 ? 'text-red-700 dark:text-red-400' : ''}`}>
                {b.net > 0 ? '+' : ''}{money(b.net)}
              </span>
            </li>
          ))}
        </ul>
      </details>

      <button
        type="button"
        onClick={() => { void copy(); }}
        data-testid="settle-copy"
        disabled={!confirmed}
        className="min-h-11 w-full px-4 py-2 rounded-lg text-sm font-medium text-white btn-accent-gradient disabled:opacity-50"
      >
        📋 {t('settle.copy')}
      </button>
    </div>
  );
}
