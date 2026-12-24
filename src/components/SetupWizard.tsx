import { useState, useMemo, useCallback } from 'react';
import type { TournamentConfig, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import type { BlindSpeed } from '../domain/logic';
import {
  DEFAULT_FIELD_LIMIT, SINGLE_TABLE_LIMIT, suggestedTableCount,
  defaultConfig,
  defaultPlayers,
  defaultPayoutForPlayerCount,
  generateBlindStructure,
  estimateAllDurations,
  markWizardCompleted,
  snapSpinnerValue,
} from '../domain/logic';
import { useTranslation } from '../i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { NightLaunchButtons } from './NightLaunchButtons';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NumberStepper } from './NumberStepper';

type WizardStep = 'welcome' | 'players' | 'buyIn' | 'blindSpeed' | 'review';

const STEPS: WizardStep[] = ['welcome', 'players', 'buyIn', 'blindSpeed', 'review'];
const CURRENCIES: Currency[] = ['EUR', 'USD', 'GBP', 'CHF', 'SEK'];

interface Props {
  /** startNow = true starts the tournament right away; false opens the setup for fine-tuning. */
  onComplete: (config: TournamentConfig, startNow: boolean) => void;
  onSkip: () => void;
}

export function SetupWizard({ onComplete, onSkip }: Props) {
  const { t, language } = useTranslation();
  const [step, setStep] = useState<WizardStep>('welcome');
  const [playerCount, setPlayerCount] = useState(6);
  const [buyIn, setBuyIn] = useState(10);
  const [startingChips, setStartingChips] = useState(20000);
  const [speed, setSpeed] = useState<BlindSpeed>('normal');
  const [currency, setCurrency] = useState<Currency>('EUR');

  const stepIndex = STEPS.indexOf(step);
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  const goNext = useCallback(() => {
    if (!isLast) setStep(STEPS[stepIndex + 1]!);
  }, [stepIndex, isLast]);

  const goBack = useCallback(() => {
    if (!isFirst) setStep(STEPS[stepIndex - 1]!);
  }, [stepIndex, isFirst]);

  // Duration estimates
  const estimates = useMemo(
    () => estimateAllDurations(startingChips, false, playerCount),
    [startingChips, playerCount],
  );

  const formatDuration = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.round((totalSeconds % 3600) / 60);
    return t('blindGenerator.duration', { h, m });
  };

  const handleComplete = useCallback((startNow: boolean, seats = playerCount) => {
    const base = defaultConfig();
    const levels = generateBlindStructure({ startingChips, speed, anteEnabled: false });
    const players = defaultPlayers(seats, t);
    const config: TournamentConfig = {
      ...base,
      buyIn,
      currency,
      startingChips,
      levels,
      players,
      payout: defaultPayoutForPlayerCount(seats),
      rebuy: { ...base.rebuy, rebuyCost: buyIn, rebuyChips: startingChips },
      addOn: { ...base.addOn, cost: buyIn, chips: startingChips },
    };
    markWizardCompleted();
    onComplete(config, startNow);
  }, [startingChips, speed, playerCount, buyIn, currency, t, onComplete]);

  const handleSkip = useCallback(() => {
    markWizardCompleted();
    onSkip();
  }, [onSkip]);

  const dialogRef = useDialogA11y(handleSkip, { isolate: true, step });

  const speeds: { key: BlindSpeed; label: string; desc: string }[] = [
    { key: 'fast', label: t('blindGenerator.fast'), desc: t('blindGenerator.fastDesc') },
    { key: 'normal', label: t('blindGenerator.normal'), desc: t('blindGenerator.normalDesc') },
    { key: 'slow', label: t('blindGenerator.slow'), desc: t('blindGenerator.slowDesc') },
  ];

  const selectedEstimate = estimates.find((e) => e.speed === speed);
  const title = {
    welcome: t('wizard.welcome'),
    players: t('wizard.players'),
    buyIn: t('wizard.buyInStep'),
    blindSpeed: t('wizard.blindSpeed'),
    review: t('wizard.review'),
  }[step];
  const playIcon = (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="currentColor" className="shrink-0">
      <path d="M4 3Q4 1 6 2L18 9Q20 10 18 11L6 18Q4 19 4 17Z" />
    </svg>
  );
  const skipButton = (
    <button
      type="button"
      onClick={handleSkip}
      className="min-h-11 rounded-lg px-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
    >
      {t('wizard.skip')}
    </button>
  );
  const secondaryButton = 'min-h-11 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/60 hover:bg-gray-50 dark:hover:bg-gray-800 hover:border-[var(--accent-500)] dark:hover:border-[var(--accent-500)] transition-colors font-semibold';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/55 dark:bg-black/70 backdrop-blur-md">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wizard-step-title"
        className="w-full max-w-[34rem] max-h-[98dvh] overflow-y-auto rounded-3xl border border-white/30 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-2xl shadow-black/30 animate-scale-in"
      >
        <div className={isFirst ? 'sr-only' : 'px-4 pt-3 sm:px-7 sm:pt-4 [@media(max-height:500px)]:pt-1'}>
          <div className="flex items-center justify-between">
            <p aria-live="polite" className="text-sm font-bold text-amber-800 dark:text-[#eeb558]">
              {t('wizard.stepOf', { n: stepIndex + 1, total: STEPS.length })}
            </p>
            {!isFirst && skipButton}
          </div>
          <div className="mt-1 flex gap-1.5" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s} className={`h-1 flex-1 rounded-full ${i <= stepIndex
                ? 'bg-[var(--accent-500)]'
                : 'bg-gray-200 dark:bg-gray-700'}`} />
            ))}
          </div>
        </div>

        <div key={step} className="animate-fade-in">
          {step === 'welcome' && (
            <>
              <div className="relative isolate overflow-hidden bg-gray-950 px-5 pt-6 pb-9 sm:px-8 sm:pt-8 sm:pb-11 [@media(max-height:500px)]:py-3">
                {/* Fade out the empty monitor in the website illustration, keeping the mountains and chips. */}
                <div className="absolute right-0 top-0 -z-20 h-full min-w-full aspect-[1961/802]">
                  <img
                    src={import.meta.env.BASE_URL + 'table-night.webp'}
                    alt=""
                    className="w-full [mask-image:linear-gradient(to_bottom,black_5%,transparent_21%),linear-gradient(to_left,black_8%,transparent_16%),linear-gradient(to_top,black_4%,transparent_20%)]"
                  />
                </div>
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-gray-950 via-gray-950/70 to-transparent" />
                <BrandLogo onDark className="text-xl sm:text-2xl" />
                <h2
                  id="wizard-step-title"
                  data-dialog-focus
                  tabIndex={-1}
                  className="mt-9 outline-hidden! text-3xl min-[360px]:text-4xl sm:text-5xl font-extrabold tracking-[-0.05em] text-white [@media(max-height:500px)]:mt-2 [@media(max-height:500px)]:text-3xl"
                >
                  {title}
                </h2>
                <p className="mt-2 max-w-[76%] text-pretty leading-snug text-gray-200 sm:text-lg [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:text-base">
                  {t('wizard.welcomeDesc')}
                </p>
              </div>

              <div className="px-4 py-5 sm:px-8 sm:py-6 [@media(max-height:500px)]:py-3">
                <button
                  type="button"
                  data-testid="wizard-quick-eight"
                  className="btn-primary w-full min-h-11 rounded-xl px-2 py-3 [@media(max-height:500px)]:py-2"
                  onClick={() => handleComplete(true, 8)}
                >
                  <span className="flex items-center justify-center gap-2 font-bold sm:text-lg">
                    {playIcon}
                    {t('start.eight')}
                  </span>
                  <span className="block text-sm mt-0.5 font-medium">
                    {t('start.terms', {
                      fee: buyIn.toLocaleString(language) + ' ' + CURRENCY_SYMBOLS[currency],
                      chips: startingChips.toLocaleString(language),
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="wizard-next"
                  onClick={goNext}
                  className={`${secondaryButton} mt-3 flex w-full items-center justify-center gap-2 py-3 [@media(max-height:500px)]:mt-2 [@media(max-height:500px)]:py-2`}
                >
                  {t('start.custom')}
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12h16m-7-7 7 7-7 7" />
                  </svg>
                </button>
                <div className="mt-3"><NightLaunchButtons /></div>
                <div className="mt-5 flex items-center justify-between gap-2 [@media(max-height:500px)]:mt-2">
                  <LanguageSwitcher />
                  {skipButton}
                </div>
              </div>
            </>
          )}

          {!isFirst && (
            <div className="px-4 py-6 sm:px-7 [@media(max-height:500px)]:py-3">
              <h2
                id="wizard-step-title"
                data-dialog-focus
                tabIndex={-1}
                className="text-center text-2xl sm:text-3xl font-extrabold tracking-tight text-balance outline-hidden! [@media(max-height:500px)]:text-2xl"
              >
                {title}
              </h2>

              {step === 'players' && (
                <div className="my-12 flex flex-col items-center gap-4 [@media(max-height:500px)]:my-4">
                  <NumberStepper
                    label={t('wizard.players')}
                    value={playerCount}
                    onChange={(v) => setPlayerCount(Math.max(2, Math.min(DEFAULT_FIELD_LIMIT, Math.round(v))))}
                    min={2}
                    max={DEFAULT_FIELD_LIMIT}
                    step={1}
                    inputClassName="w-24 text-center text-2xl! font-bold"
                  />
                  <p className="text-gray-600 dark:text-gray-300 text-center">
                    {t('section.playerCount', { n: playerCount })}
                    {playerCount > SINGLE_TABLE_LIMIT && ' · ' + t('desk.autoTables', { n: suggestedTableCount(playerCount) })}
                  </p>
                </div>
              )}

              {step === 'buyIn' && (
                <div className="mt-5 [@media(max-height:500px)]:mt-3 mx-auto w-fit max-w-full grid items-center justify-items-center gap-x-4 gap-y-1.5 sm:grid-cols-[auto_auto] sm:gap-y-4 sm:justify-items-start text-sm font-medium">
                  <label htmlFor="wizard-buy-in">{t('app.buyIn')}</label>
                  <div className="flex items-center gap-2">
                    <NumberStepper
                      inputId="wizard-buy-in"
                      label={t('app.buyIn')}
                      value={buyIn}
                      onChange={(v) => setBuyIn(Math.max(0, v))}
                      min={0}
                      step={1}
                      inputClassName="w-24 text-center"
                    />
                    <span className="text-gray-600 dark:text-gray-300">{CURRENCY_SYMBOLS[currency]}</span>
                  </div>
                  <span className="mt-2 sm:mt-0">{t('wizard.currency')}</span>
                  <div role="radiogroup" aria-label={t('wizard.currency')} className="flex flex-wrap justify-center rounded-xl overflow-hidden border border-gray-300 dark:border-gray-600">
                    {CURRENCIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={currency === c}
                        onClick={() => setCurrency(c)}
                        className="switch-option px-2 aria-checked:bg-[var(--accent-400)]/15 aria-checked:text-[var(--accent-text)]"
                      >
                        {CURRENCY_SYMBOLS[c]}
                      </button>
                    ))}
                  </div>
                  <label htmlFor="wizard-chips" className="mt-2 sm:mt-0">{t('app.startingChips')}</label>
                  <div className="flex items-center gap-2">
                    <NumberStepper
                      inputId="wizard-chips"
                      label={t('app.startingChips')}
                      value={startingChips}
                      onChange={(raw) => setStartingChips(snapSpinnerValue(raw, startingChips, 1000))}
                      min={1}
                      step={1000}
                      inputClassName="w-24 text-center"
                    />
                    <span className="text-gray-600 dark:text-gray-300">{t('unit.chips')}</span>
                  </div>
                </div>
              )}

              {step === 'blindSpeed' && (
                <div className="mt-5 grid gap-2 [@media(max-height:500px)]:mt-3">
                  {speeds.map((s) => {
                    const estimate = estimates.find((e) => e.speed === s.key);
                    const isSelected = speed === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setSpeed(s.key)}
                        aria-pressed={isSelected}
                        className={`min-h-11 flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3 [@media(max-height:500px)]:py-2 rounded-xl text-left border transition-colors ${isSelected
                          ? 'border-[var(--accent-500)] bg-[var(--accent-500)]/10'
                          : 'border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
                      >
                        <span className="flex items-center gap-3">
                          <span aria-hidden="true" className={`size-4 rounded-full border ${isSelected ? 'border-[5px] border-[var(--accent-text)]' : 'border-gray-400'}`} />
                          <span className="sm:flex sm:items-center sm:gap-3">
                            <span className="block font-bold">{s.label}</span>
                            <span className="block text-sm text-gray-600 dark:text-gray-300">{s.desc}</span>
                          </span>
                        </span>
                        {estimate && (
                          <span className={`text-right text-sm tabular-nums ${isSelected ? 'text-[var(--accent-text)] font-bold' : 'text-gray-600 dark:text-gray-300'}`}>
                            {formatDuration(estimate.totalSeconds)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 'review' && (
                <dl className="mt-5 [@media(max-height:500px)]:mt-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 px-4 py-1 text-sm sm:text-base divide-y divide-gray-200 dark:divide-gray-700">
                  {[
                    [t('app.players'), playerCount],
                    [t('app.buyIn'), buyIn.toLocaleString(language) + ' ' + CURRENCY_SYMBOLS[currency]],
                    [t('app.startingChips'), startingChips.toLocaleString(language)],
                    [t('wizard.blindSpeed'), speeds.find((s) => s.key === speed)?.label],
                    [t('blindGenerator.estimated'), selectedEstimate && formatDuration(selectedEstimate.totalSeconds)],
                  ].map(([label, value]) => value != null && (
                    <div className="flex justify-between gap-2 py-2 [@media(max-height:500px)]:py-1" key={label}>
                      <dt className="text-gray-600 dark:text-gray-300">{label}</dt>
                      <dd className="text-right font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="mt-6 flex items-center justify-between flex-wrap gap-2 text-sm [@media(max-height:500px)]:mt-3">
                <button type="button" onClick={goBack} className={`${secondaryButton} px-4 py-2`}>
                  {t('wizard.back')}
                </button>
                {isLast ? (
                  <>
                    <button
                      type="button"
                      data-testid="wizard-customize"
                      onClick={() => handleComplete(false)}
                      className={`${secondaryButton} px-4 py-2 sm:ml-auto`}
                    >
                      {t('wizard.customize')}
                    </button>
                    <button
                      type="button"
                      data-testid="wizard-start-now"
                      onClick={() => handleComplete(true)}
                      className="min-h-11 w-full sm:w-auto flex justify-center items-center gap-2 px-5 py-2 btn-primary rounded-xl"
                    >
                      {playIcon}
                      {t('wizard.startNow')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="wizard-next"
                    onClick={goNext}
                    className="min-h-11 px-6 py-2 btn-primary rounded-xl"
                  >
                    {t('wizard.next')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
