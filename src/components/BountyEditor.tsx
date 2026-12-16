import type { BountyConfig, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { useTranslation } from '../i18n';
import { cents, fromCents } from '../domain/logic';
import { NumberStepper } from './NumberStepper';

interface Props {
  bounty: BountyConfig;
  onChange: (bounty: BountyConfig) => void;
  currency?: Currency;
}

const MYSTERY_PRESETS: number[][] = [
  [1, 2, 3, 5, 5, 10],
  [2, 2, 5, 5, 10, 20],
  [5, 5, 10, 10, 25, 50],
];

export function BountyEditor({ bounty, onChange, currency }: Props) {
  const { t, language } = useTranslation();
  const sym = CURRENCY_SYMBOLS[currency ?? 'EUR'];

  const toggle = () => {
    onChange({ ...bounty, enabled: !bounty.enabled });
  };

  const setType = (type: 'fixed' | 'mystery') => {
    onChange({
      ...bounty,
      type,
      amount: type === 'fixed' ? Math.max(1, bounty.amount) : bounty.amount,
      mysteryPool: type === 'mystery' && !bounty.mysteryPool ? [1, 2, 3, 5, 5, 10] : bounty.mysteryPool,
    });
  };

  const addPoolAmount = () => {
    const pool = bounty.mysteryPool ?? [];
    onChange({ ...bounty, mysteryPool: [...pool, Math.max(1, bounty.amount)] });
  };

  const removePoolEntry = (index: number) => {
    const pool = bounty.mysteryPool ?? [];
    onChange({ ...bounty, mysteryPool: pool.filter((_, i) => i !== index) });
  };

  const updatePoolEntry = (index: number, value: number) => {
    const pool = [...(bounty.mysteryPool ?? [])];
    pool[index] = Math.max(1, value);
    onChange({ ...bounty, mysteryPool: pool });
  };

  const applyPreset = (preset: number[]) => {
    onChange({ ...bounty, mysteryPool: [...preset] });
  };

  const poolTotal = fromCents((bounty.mysteryPool ?? []).reduce((sum, v) => sum + cents(v), 0));
  const entryLabel = bounty.type === 'mystery' ? t('bountyEditor.entryFee') : t('bountyEditor.perKnockout');
  const minEntry = bounty.type === 'mystery' ? 0 : 1;

  return (
    <div className="space-y-3">
      {/* Toggle */}
      <button
        onClick={toggle}
        aria-pressed={bounty.enabled}
        className={`min-h-11 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
          bounty.enabled
            ? 'bg-accent-700 text-white'
            : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400'
        }`}
      >
        {bounty.enabled ? t('bountyEditor.enabled') : t('bountyEditor.disabled')}
      </button>

      {/* Settings (only when enabled) */}
      {bounty.enabled && (
        <div className="space-y-3 pl-2 border-l-2" style={{ borderColor: 'var(--accent-700)' }}>
          {/* Type toggle: Fixed / Mystery */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-700 dark:text-gray-300">{t('bountyEditor.type')}</label>
            <div className="flex rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700/40">
              <button
                aria-pressed={bounty.type === 'fixed'}
                onClick={() => setType('fixed')}
                className={`min-h-11 px-3 py-1.5 text-xs font-medium transition-colors ${
                  bounty.type === 'fixed'
                    ? 'bg-accent-700 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {t('bountyEditor.fixed')}
              </button>
              <button
                aria-pressed={bounty.type === 'mystery'}
                onClick={() => setType('mystery')}
                className={`min-h-11 px-3 py-1.5 text-xs font-medium transition-colors ${
                  bounty.type === 'mystery'
                    ? 'bg-accent-700 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {t('bountyEditor.mystery')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-700 dark:text-gray-300">{entryLabel}</span>
            <NumberStepper
              label={entryLabel}
              value={bounty.amount}
              onChange={(v) => onChange({ ...bounty, amount: Math.max(minEntry, v) })}
              min={minEntry}
              step={1}
            />
            <span className="text-gray-500 dark:text-gray-400 text-xs">{sym}</span>
          </div>

          {/* Mystery bounty pool */}
          {bounty.type === 'mystery' && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('bountyEditor.pool')}</label>

              {/* Pool entries */}
              <div className="space-y-1.5">
                {(bounty.mysteryPool ?? []).map((amount, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <NumberStepper
                      label={`${t('bountyEditor.pool')} ${i + 1}`}
                      value={amount}
                      onChange={(v) => updatePoolEntry(i, v)}
                      min={1}
                      step={1}
                    />
                    <span className="text-gray-500 dark:text-gray-400 text-xs">{sym}</span>
                    <button
                      aria-label={t('bountyEditor.removePrize', { n: i + 1 })}
                      onClick={() => removePoolEntry(i)}
                      className="min-w-11 min-h-11 ml-1 px-2 py-1 text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 text-xs font-medium transition-colors"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>

              {/* Add amount button */}
              <button
                onClick={addPoolAmount}
                className="min-h-11 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg text-xs font-medium transition-colors border border-gray-200 dark:border-gray-700/40"
              >
                + {t('bountyEditor.addAmount')}
              </button>

              {/* Pool total */}
              {(bounty.mysteryPool ?? []).length > 0 && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t('bountyEditor.prizeTotal', { total: poolTotal.toLocaleString(language), symbol: sym })}
                </p>
              )}

              {/* Quick presets */}
              <div className="space-y-1">
                <label className="text-xs text-gray-500 dark:text-gray-400">{t('bountyEditor.poolPreset')}</label>
                <div className="flex flex-wrap gap-1.5">
                  {MYSTERY_PRESETS.map((preset, i) => (
                    <button
                      key={i}
                      onClick={() => applyPreset(preset)}
                      className="min-h-11 px-2 py-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded text-xs transition-colors border border-gray-200 dark:border-gray-700/40"
                    >
                      [{preset.join(', ')}]
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <p className="text-xs text-gray-500 dark:text-gray-400">
            {bounty.type === 'mystery' ? t('bountyEditor.mysteryHelp') : t('bountyEditor.description')}
          </p>
        </div>
      )}
    </div>
  );
}
