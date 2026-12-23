import { useState, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Player, PayoutConfig, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { cents, fromCents, dealBudget, missingStackNames, moneyDigits, computeEvenChop, computeChipChop, computeIcmChop } from '../domain/logic';
import type { DealShare } from '../domain/logic';
import { useTranslation } from '../i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { NumberStepper } from './NumberStepper';

type DealMethod = 'icm' | 'chip' | 'even';

interface Props {
  onClose: () => void;
  players: Player[];
  payout: PayoutConfig;
  prizePool: number;
  progressive?: ReadonlyMap<string, { headCents: number }> | null | undefined;
  currency?: Currency | undefined;
  onAcceptDeal: (payouts: Map<string, number>, method: string) => void;
}

export function DealMaker({ onClose, players, payout, prizePool: pool, progressive, currency, onAcceptDeal }: Props) {
  const { t, language } = useTranslation();
  const dialogRef = useDialogA11y(onClose);
  const sym = CURRENCY_SYMBOLS[currency ?? 'EUR'];

  const activePlayers = useMemo(
    () => players.filter((p) => p.status === 'active'),
    [players],
  );

  const [selectedMethod, setMethod] = useState<DealMethod>('icm');
  const [manualAmounts, setManualAmounts] = useState<number[] | null>(null);
  const [icmAmounts, setIcmAmounts] = useState<number[] | null>(null);

  const { payouts: payoutAmounts, remaining: prizePool, reserved } = useMemo(
    () => dealBudget(payout, pool, activePlayers.length),
    [payout, pool, activePlayers.length],
  );

  const stacks = useMemo(() => activePlayers.map((p) => p.chips ?? 0), [activePlayers]);
  const missing = missingStackNames(activePlayers, stacks);
  const method = missing.length ? 'even' : selectedMethod;

  // Sync computation for even/chip methods
  const computedAmounts = useMemo((): number[] | null => {
    if (method === 'even') {
      return computeEvenChop(activePlayers.length, prizePool).map((s) => s.amount);
    }
    if (method === 'chip') {
      return computeChipChop(stacks, prizePool).map((s) => s.amount);
    }
    return icmAmounts;
  }, [method, activePlayers.length, prizePool, stacks, icmAmounts]);

  // Reset manual overrides when method changes
  const handleMethodChange = useCallback((m: DealMethod) => {
    setManualAmounts(null);
    setIcmAmounts(null);
    setMethod(m);
  }, []);

  // Async ICM computation
  useEffect(() => {
    if (method !== 'icm' || payoutAmounts.length === 0) return;
    let cancelled = false;
    void computeIcmChop(stacks, payoutAmounts).then((shares: DealShare[]) => {
      if (!cancelled) {
        setIcmAmounts(shares.map((s) => s.amount));
      }
    });
    return () => { cancelled = true; };
  }, [method, stacks, payoutAmounts]);

  // Derive computing state from whether ICM result is pending
  const computing = method === 'icm' && payoutAmounts.length > 0 && !icmAmounts;

  // Effective amounts: manual > computed > zeros
  const amounts = manualAmounts ?? computedAmounts ?? activePlayers.map(() => 0);

  const handleAmountChange = useCallback((index: number, value: number) => {
    setManualAmounts((prev) => {
      const base = prev ?? computedAmounts ?? activePlayers.map(() => 0);
      const next = [...base];
      next[index] = Math.max(0, Math.round(value * 100) / 100);
      return next;
    });
  }, [computedAmounts, activePlayers]);

  const total = amounts.reduce((sum, amount) => sum + cents(amount), 0);
  const totalRounded = fromCents(total);
  const isValid = amounts.length === activePlayers.length && activePlayers.length >= 2 && total === cents(prizePool);

  const handleConfirm = useCallback(() => {
    if (!isValid) return;
    const payoutMap = new Map<string, number>();
    activePlayers.forEach((p, i) => {
      payoutMap.set(p.id, amounts[i]!);
    });
    onAcceptDeal(payoutMap, method);
  }, [isValid, activePlayers, amounts, method, onAcceptDeal]);

  const methodTabs: { key: DealMethod; label: string }[] = [
    { key: 'icm', label: t('deal.icmChop') },
    { key: 'chip', label: t('deal.chipChop') },
    { key: 'even', label: t('deal.evenChop') },
  ];

  const content = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('deal.title')}
        className="relative z-10 w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700/40 shadow-2xl"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700/40 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-t-2xl">
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('deal.title')}</h2>
          <button
            onClick={onClose}
            className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Description */}
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('deal.description')}
          </p>

          {/* Method tabs */}
          <div className="flex gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800/60">
            {methodTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => handleMethodChange(tab.key)}
                aria-pressed={method === tab.key}
                disabled={tab.key !== 'even' && missing.length > 0}
                className={`flex-1 min-h-11 px-1 py-2 rounded-lg text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:line-through ${
                  method === tab.key
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {missing.length > 0 && (
            <p role="status" className="text-sm break-words text-amber-800 dark:text-amber-300">
              {t('deal.missingStacks', { names: missing.join(', ') })}
            </p>
          )}

          {/* Prize pool info */}
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800/60 text-sm">
            <span className="text-gray-500 dark:text-gray-400">{t('deal.remaining')}:</span>
            <span className="font-semibold text-gray-900 dark:text-gray-100">
              {prizePool.toLocaleString(language, moneyDigits)} {sym}
            </span>
          </div>

          {reserved > 0 && <p className="text-sm text-gray-700 dark:text-gray-300">
            {t('deal.reserved', { amount: reserved.toLocaleString(language, moneyDigits) + ' ' + sym })}
          </p>}

          {progressive && <p className="text-sm text-amber-800 dark:text-amber-300">{t('pko.deal')}</p>}
          {/* Player amounts */}
          {computing ? (
            <div className="text-center py-4 text-sm text-gray-500 dark:text-gray-400">
              ...
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                {t('deal.adjustHint')}
              </p>
              <div className="space-y-1.5">
                {activePlayers.map((player, i) => (
                  <div key={player.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="w-full sm:w-28 break-words text-sm text-gray-700 dark:text-gray-300">
                      {player.name}
                      {progressive && <span className="block text-xs text-amber-800 dark:text-amber-300">
                        {t('pko.head', { amount: fromCents(progressive.get(player.id)!.headCents).toLocaleString(language, moneyDigits) + ' ' + sym })}
                      </span>}
                    </span>
                    <div className="min-w-0">
                      <NumberStepper
                        label={player.name}
                        value={amounts[i]!}
                        onChange={(v) => handleAmountChange(i, v)}
                        min={0}
                        step={0.01}
                        inputClassName="w-24"
                      />
                    </div>
                    <span className="text-right text-sm font-mono text-gray-500 dark:text-gray-400">
                      {sym}{amounts[i]!.toLocaleString(language, moneyDigits)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Total */}
              <div className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold ${
                isValid
                  ? 'bg-gray-50 dark:bg-gray-800/60 text-gray-900 dark:text-gray-100'
                  : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700/40 text-red-700 dark:text-red-300'
              }`}>
                <span>{t('deal.total')}</span>
                <span>{totalRounded.toLocaleString(language, moneyDigits)} {sym}</span>
              </div>
              {!isValid && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {t('deal.invalidTotal')}
                </p>
              )}
            </div>
          )}

          {/* Confirm button */}
          <button
            onClick={handleConfirm}
            disabled={!isValid || computing}
            className="w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-b from-[var(--accent-500)] to-[var(--accent-600)] hover:from-[var(--accent-600)] hover:to-[var(--accent-700)] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg active:scale-[0.97] transition-all"
          >
            {t('deal.confirm')}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
