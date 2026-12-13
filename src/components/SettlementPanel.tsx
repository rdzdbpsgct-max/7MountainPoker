import { useMemo, useState } from 'react';
import type { Currency, TournamentResult } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { BANK_ID, computeSettlement, formatSettlementAsText, type SettlementMode } from '../domain/logic';
import { useTranslation } from '../i18n';
import { showToast } from '../domain/toast';

interface Props {
  result: TournamentResult;
  currency?: Currency | undefined;
}

/** "Who pays whom" — minimal transfers or cash-box payouts for a finished tournament. */
export function SettlementPanel({ result, currency }: Props) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<SettlementMode>();
  const sym = CURRENCY_SYMBOLS[currency ?? result.currency ?? 'EUR'];
  const settlement = useMemo(() => computeSettlement(result, choice), [result, choice]);
  const { mode, payments } = settlement;
  const confirmed = payments !== null || (choice !== undefined && mode !== 'recorded');
  const bankLabel = t('settle.bank');
  const label = (name: string) => (name === BANK_ID ? bankLabel : name);
  const money = (n: number) => `${n.toFixed(2)} ${sym}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatSettlementAsText(settlement, {
        title: `${t('settle.title')} – ${result.name || t('app.title')}`,
        currencySymbol: sym,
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
    <div className="space-y-4" data-testid="settlement-panel">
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
