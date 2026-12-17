import type { PayoutConfig, PayoutMode, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { moneyDigits, validatePayoutConfig, defaultPayoutForPlayerCount } from '../domain/logic';
import { PAYOUT_TEMPLATES } from '../domain/logic';
import { useTranslation } from '../i18n';
import { NumberStepper } from './NumberStepper';
import { CollapsibleSubSection } from './CollapsibleSubSection';
import type { PrizePoolBreakdown } from '../domain/logic';

interface Props {
  issues?: import('../domain/startValidation').StartIssue[] | undefined;
  payout: PayoutConfig;
  onChange: (payout: PayoutConfig) => void;
  maxPlaces?: number | undefined;
  prizePool?: number | undefined;
  currency?: Currency | undefined;
  playerCount?: number | undefined;
  /** Gross pool → house fee → added money → guarantee (for the preview line) */
  breakdown?: PrizePoolBreakdown | undefined;
}

type MoneyField = 'rakePercent' | 'rakePerEntry' | 'addedMoney' | 'guarantee';

export function PayoutEditor({ issues, payout, onChange, maxPlaces = 20, prizePool, currency, playerCount, breakdown }: Props) {
  const { t, language } = useTranslation();
  const countErrors = issues?.filter(issue => issue.payoutTarget === 'count').map(issue => issue.message) ?? [];
  const errors = issues?.filter(issue => issue.payoutTarget === 'values').map(issue => issue.message)
    ?? validatePayoutConfig(payout, maxPlaces, t, prizePool);

  const currencySymbol = currency ? CURRENCY_SYMBOLS[currency] : '€';

  const setMode = (mode: PayoutMode) => {
    const updated = { ...payout, mode };
    onChange({ ...updated, manualSplit: true });
  };

  const updateEntry = (index: number, value: number) => {
    const entries = payout.entries.map((e, i) =>
      i === index ? { ...e, value } : e,
    );
    const updated = { ...payout, entries };
    onChange({ ...updated, manualSplit: true });
  };

  const addPlace = () => {
    if (payout.entries.length >= maxPlaces) return;
    const nextPlace = payout.entries.length + 1;
    const updated = {
      ...payout,
      entries: [...payout.entries, { place: nextPlace, value: 0 }],
    };
    onChange({ ...updated, manualSplit: true });
  };

  const removeLastPlace = () => {
    if (payout.entries.length <= 1) return;
    const updated = {
      ...payout,
      entries: payout.entries.slice(0, -1),
    };
    onChange({ ...updated, manualSplit: true });
  };

  const setPlaceCount = (count: number) => {
    const clamped = Math.max(1, Math.min(maxPlaces, count));
    let entries = [...payout.entries];
    if (clamped > entries.length) {
      for (let i = entries.length; i < clamped; i++) {
        entries.push({ place: i + 1, value: 0 });
      }
    } else {
      entries = entries.slice(0, clamped);
    }
    const updated = { ...payout, entries };
    onChange({ ...updated, manualSplit: true });
  };

  const applyAutoSplit = () => {
    if (!playerCount) return;
    // Keep house fee / guarantee settings when the split is replaced
    const autoConfig = { ...payout, ...defaultPayoutForPlayerCount(playerCount) };
    onChange({ ...autoConfig, manualSplit: false });
  };

  const applyTemplate = (templateId: string) => {
    const tpl = PAYOUT_TEMPLATES.find(t => t.id === templateId);
    if (!tpl) return;
    const updated: PayoutConfig = { ...payout, mode: 'percent', entries: [...tpl.entries] };
    onChange({ ...updated, manualSplit: true });
  };

  const setMoney = (field: MoneyField, value: number) => {
    const updated: PayoutConfig = { ...payout };
    if (value > 0) updated[field] = value;
    else delete updated[field];
    onChange(updated);
  };

  const moneyActive = (payout.rakePercent ?? 0) > 0 || (payout.rakePerEntry ?? 0) > 0
    || (payout.addedMoney ?? 0) > 0 || (payout.guarantee ?? 0) > 0;
  const fmt = (n: number) => `${n.toLocaleString(language, n % 1 === 0 ? {} : moneyDigits)} ${currencySymbol}`;

  return (
    <div className="space-y-3">
      {/* Mode toggle + Auto + Template */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setMode('percent')}
          className={`min-h-11 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            payout.mode === 'percent'
              ? 'bg-accent-700 text-white'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        >
          {t('payoutEditor.percent')}
        </button>
        <button
          onClick={() => setMode('euro')}
          className={`min-h-11 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            payout.mode === 'euro'
              ? 'bg-accent-700 text-white'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        >
          {currencySymbol}
        </button>

        {/* Auto-split button */}
        {playerCount != null && playerCount > 0 && (
          <button
            onClick={applyAutoSplit}
            className="min-h-11 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
          >
            {t('payoutEditor.automatic')}
          </button>
        )}

        {/* Template dropdown */}
        <select
          data-testid="payout-template"
          aria-label={t('payout.template')}
          value=""
          onChange={(e) => applyTemplate(e.target.value)}
          className="min-h-11 max-w-full px-2 py-1.5 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:border-[var(--accent-500)] focus:ring-2 focus:ring-[var(--accent-ring)] transition-all duration-200"
        >
          <option value="">{t('payout.template')}</option>
          {PAYOUT_TEMPLATES.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>{t(tpl.label as Parameters<typeof t>[0])}</option>
          ))}
        </select>
      </div>

      {/* Place count */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('payoutEditor.paidPlaces')}</label>
        <NumberStepper
          inputId="setup-payout-count"
          errorId={countErrors.length ? 'setup-payout-count-error' : undefined}
          label={t('payoutEditor.paidPlaces')}
          value={payout.entries.length}
          onChange={(v) => setPlaceCount(v)}
          min={1}
          max={maxPlaces}
          step={1}
          inputClassName="w-16"
        />
      </div>

      {countErrors.length > 0 && (
        <p id="setup-payout-count-error" role="alert" className="text-sm text-red-700 dark:text-red-300">
          {countErrors.join(' ')}
        </p>
      )}

      {/* Entries */}
      <div className="space-y-2">
        {payout.entries.map((entry, i) => (
          <div key={i} data-testid="payout-entry" className="flex flex-wrap items-center gap-2">
            <span className="text-gray-500 dark:text-gray-400 text-sm w-16">{t('payoutEditor.placeN', { n: entry.place })}</span>
            <NumberStepper
              inputId={'setup-payout-value-' + i}
              errorId={errors.length ? 'setup-payout-values-error' : undefined}
              label={t('payoutEditor.placeN', { n: entry.place })}
              value={entry.value}
              onChange={(v) => updateEntry(i, v)}
              min={0}
              step={payout.mode === 'percent' ? 5 : 1}
              inputClassName="w-24"
            />
            <span className="text-gray-500 dark:text-gray-400 text-sm">
              {payout.mode === 'percent' ? '%' : currencySymbol}
            </span>
            {/* Live preview for percent mode */}
            {payout.mode === 'percent' && prizePool != null && prizePool > 0 && (
              <span className="text-gray-500 dark:text-gray-400 text-xs ml-1">
                → {(entry.value / 100 * prizePool).toLocaleString(language, moneyDigits)} {currencySymbol}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Validation */}
      {errors.length > 0 && (
        <div id="setup-payout-values-error" role="alert" aria-live="polite" className="bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg p-2">
          {errors.map((e, i) => (
            <p key={i} className="text-red-700 dark:text-red-400 text-xs">{e}</p>
          ))}
        </div>
      )}

      {/* Quick actions */}
      <div className="flex gap-2">
        <button
          onClick={addPlace}
          disabled={payout.entries.length >= maxPlaces}
          className="min-h-11 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 rounded-lg text-xs font-medium transition-colors disabled:opacity-30"
        >
          {t('payoutEditor.addPlace')}
        </button>
        <button
          onClick={removeLastPlace}
          disabled={payout.entries.length <= 1}
          className="min-h-11 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 rounded-lg text-xs font-medium transition-colors disabled:opacity-30"
        >
          {t('payoutEditor.removePlace')}
        </button>
      </div>

      {/* House fee, added money, guarantee */}
      <CollapsibleSubSection
        title={t('payoutEditor.moneyTitle')}
        defaultOpen={moneyActive}
        {...(moneyActive ? { summary: t('payoutEditor.moneyActive') } : {})}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="payout-money">
          {([
            ['rakePercent', t('payoutEditor.rakePercent'), '%', 1, 50],
            ['rakePerEntry', t('payoutEditor.rakePerEntry'), currencySymbol, 1, 1000],
            ['addedMoney', t('payoutEditor.addedMoney'), currencySymbol, 5, 100000],
            ['guarantee', t('payoutEditor.guarantee'), currencySymbol, 10, 1000000],
          ] as const).map(([field, label, unit, step, max]) => (
            <div key={field} className="space-y-1">
              <span className="block text-xs text-gray-500 dark:text-gray-400">{label}</span>
              <div className="flex items-center gap-2">
                <NumberStepper
                  value={payout[field] ?? 0}
                  onChange={(v) => setMoney(field, v)}
                  min={0}
                  max={max}
                  step={step}
                  inputClassName="w-24"
                  label={label}
                />
                <span className="text-gray-500 dark:text-gray-400 text-sm">{unit}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{t('payoutEditor.moneyHint')}</p>
        {breakdown && breakdown.gross > 0 && moneyActive && (
          <p className="text-xs text-gray-700 dark:text-gray-300 mt-2 tabular-nums" data-testid="payout-breakdown">
            {t('payoutEditor.breakdownGross')} {fmt(breakdown.gross)}
            {breakdown.rake > 0 && <> − {t('payoutEditor.breakdownRake')} {fmt(breakdown.rake)}</>}
            {breakdown.addedMoney > 0 && <> + {t('payoutEditor.breakdownAdded')} {fmt(breakdown.addedMoney)}</>}
            {breakdown.guaranteeTopUp > 0 && <> + {t('payoutEditor.breakdownTopUp')} {fmt(breakdown.guaranteeTopUp)}</>}
            {' '}= <strong>{t('payoutEditor.breakdownNet')} {fmt(breakdown.net)}</strong>
          </p>
        )}
      </CollapsibleSubSection>

      {/* Sum display for percent + live total */}
      {payout.mode === 'percent' && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {t('payoutEditor.sum')} {payout.entries.reduce((s, e) => s + e.value, 0)}%
          {prizePool != null && prizePool > 0 && (
            <span className="ml-3">{t('payout.total')}: {prizePool.toLocaleString(language, moneyDigits)} {currencySymbol}</span>
          )}
        </p>
      )}
    </div>
  );
}
