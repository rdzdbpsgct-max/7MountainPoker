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

  return (
    <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="wizard-step-title" className="max-h-full overflow-y-auto overscroll-contain bg-white/95 dark:bg-gray-900/95 border border-gray-200 dark:border-gray-700/50 rounded-2xl p-4 sm:p-8 max-w-lg w-full shadow-2xl shadow-gray-300/40 dark:shadow-black/40 animate-scale-in">
        {/* Step indicator dots */}
        <p className="sr-only" aria-live="polite">{t('wizard.stepOf', { n: stepIndex + 1, total: STEPS.length })}</p>
        <div className="flex justify-center gap-2 mb-6" aria-hidden="true">
          {STEPS.map((s, i) => (
            <div
              key={s}
              className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                i > stepIndex ? 'bg-gray-300 dark:bg-gray-600' : ''
              }`}
              style={i === stepIndex
                ? { backgroundColor: 'var(--accent-500)', boxShadow: '0 0 6px color-mix(in srgb, var(--accent-500) 50%, transparent)' }
                : i < stepIndex
                ? { backgroundColor: 'color-mix(in srgb, var(--accent-500) 40%, transparent)' }
                : undefined
              }
            />
          ))}
        </div>

        {/* Step content */}
        <div className="min-h-[260px] flex flex-col items-center justify-center animate-fade-in" key={step}>
          {step === 'welcome' && (
            <div className="text-center space-y-4">
              <h2 id="wizard-step-title" data-dialog-focus tabIndex={-1} className="text-3xl font-bold text-gray-900 dark:text-white">{t('wizard.welcome')}</h2>
              <p className="text-gray-600 dark:text-gray-300 text-lg">{t('wizard.welcomeDesc')}</p>
              <div className="flex justify-center pt-4">
                <LanguageSwitcher />
              </div>
              <button type="button" data-testid="wizard-quick-eight" className="w-full min-h-11 rounded-xl px-4 py-3 btn-accent-gradient text-white"
                onClick={() => handleComplete(true, 8)}>
                <span className="block font-bold">{t('start.eight')}</span>
                <span className="block text-sm mt-1">{t('start.terms', {
                  fee: buyIn.toLocaleString(language) + ' ' + CURRENCY_SYMBOLS[currency],
                  chips: startingChips.toLocaleString(language),
                })}</span>
              </button>
            </div>
          )}

          {step === 'players' && (
            <div className="text-center space-y-6">
              <h2 id="wizard-step-title" data-dialog-focus tabIndex={-1} className="text-2xl font-bold text-gray-900 dark:text-white">{t('wizard.players')}</h2>
              <div className="flex justify-center">
                <NumberStepper
                  label={t('wizard.players')}
                  value={playerCount}
                  onChange={(v) => setPlayerCount(Math.max(2, Math.min(DEFAULT_FIELD_LIMIT, Math.round(v))))}
                  min={2}
                  max={DEFAULT_FIELD_LIMIT}
                  step={1}
                  inputClassName="w-20 text-center text-2xl"
                />
              </div>
              <p className="text-gray-600 dark:text-gray-300 text-sm">
                {t('section.playerCount', { n: playerCount })}
                {playerCount > SINGLE_TABLE_LIMIT && ' · ' + t('desk.autoTables', { n: suggestedTableCount(playerCount) })}
              </p>
            </div>
          )}

          {step === 'buyIn' && (
            <div className="text-center space-y-6">
              <h2 id="wizard-step-title" data-dialog-focus tabIndex={-1} className="text-2xl font-bold text-gray-900 dark:text-white">{t('wizard.buyInStep')}</h2>
              <div className="flex flex-col items-center gap-4">
                <div className="flex flex-wrap justify-center items-center gap-2">
                  <label className="text-sm text-gray-600 dark:text-gray-300 w-full sm:w-24 sm:text-right">{t('app.buyIn')}</label>
                  <NumberStepper
                    label={t('app.buyIn')}
                    value={buyIn}
                    onChange={(v) => setBuyIn(Math.max(1, v))}
                    min={1}
                    step={1}
                    inputClassName="w-20 text-center"
                  />
                  <span className="text-gray-600 dark:text-gray-300 text-sm">{CURRENCY_SYMBOLS[currency]}</span>
                </div>
                <div className="flex flex-wrap justify-center items-center gap-2">
                  <span className="text-sm text-gray-600 dark:text-gray-300 w-full sm:w-24 sm:text-right">{t('wizard.currency')}</span>
                  <div role="radiogroup" aria-label={t('wizard.currency')} className="flex flex-wrap justify-center rounded-lg overflow-hidden border border-gray-300 dark:border-gray-600/60">
                    {CURRENCIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={currency === c}
                        onClick={() => setCurrency(c)}
                        className={`min-w-11 min-h-11 px-2 text-sm font-medium transition-colors ${currency === c ? 'bg-accent-700 text-white' : 'bg-white dark:bg-gray-800/80 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                      >
                        {CURRENCY_SYMBOLS[c]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap justify-center items-center gap-2">
                  <label className="text-sm text-gray-600 dark:text-gray-300 w-full sm:w-24 sm:text-right">{t('app.startingChips')}</label>
                  <NumberStepper
                    label={t('app.startingChips')}
                    value={startingChips}
                    onChange={(raw) => setStartingChips(snapSpinnerValue(raw, startingChips, 1000))}
                    min={1}
                    step={1000}
                    inputClassName="w-24 text-center"
                  />
                  <span className="text-gray-600 dark:text-gray-300 text-sm">{t('unit.chips')}</span>
                </div>
              </div>
            </div>
          )}

          {step === 'blindSpeed' && (
            <div className="text-center space-y-6 w-full">
              <h2 id="wizard-step-title" data-dialog-focus tabIndex={-1} className="text-2xl font-bold text-gray-900 dark:text-white">{t('wizard.blindSpeed')}</h2>
              <div className="flex flex-col gap-3">
                {speeds.map((s) => {
                  const estimate = estimates.find((e) => e.speed === s.key);
                  const isSelected = speed === s.key;
                  return (
                    <button
                      key={s.key}
                      onClick={() => setSpeed(s.key)}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-between px-5 py-4 rounded-xl text-left transition-all duration-200 ${
                        isSelected
                          ? 'border-2 text-gray-900 dark:text-white shadow-lg'
                          : 'bg-gray-100 dark:bg-gray-800/60 border-2 border-gray-200 dark:border-gray-700/40 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600/70'
                      }`}
                      style={isSelected ? { backgroundColor: 'color-mix(in srgb, var(--accent-700) 30%, transparent)', borderColor: 'color-mix(in srgb, var(--accent-500) 60%, transparent)', boxShadow: '0 10px 15px -3px color-mix(in srgb, var(--accent-900) 20%, transparent)' } : undefined}
                    >
                      <div>
                        <span className="text-lg font-semibold">{s.label}</span>
                        <span className="text-sm text-gray-700 dark:text-gray-200 ml-2">{s.desc}</span>
                      </div>
                      {estimate && (
                        <span className={`text-sm font-medium ${isSelected ? '' : 'text-gray-600 dark:text-gray-300'}`} style={isSelected ? { color: 'var(--accent-text)' } : undefined}>
                          {formatDuration(estimate.totalSeconds)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'review' && (
            <div className="text-center space-y-4 w-full">
              <h2 id="wizard-step-title" data-dialog-focus tabIndex={-1} className="text-2xl font-bold text-gray-900 dark:text-white">{t('wizard.review')}</h2>
              <div className="bg-gray-50 dark:bg-gray-800/60 rounded-xl p-4 space-y-2 text-left">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-300">{t('app.players')}</span>
                  <span className="text-gray-900 dark:text-white font-medium">{playerCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-300">{t('app.buyIn')}</span>
                  <span className="text-gray-900 dark:text-white font-medium">{buyIn.toLocaleString(language)} {CURRENCY_SYMBOLS[currency]}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-300">{t('app.startingChips')}</span>
                  <span className="text-gray-900 dark:text-white font-medium">{startingChips.toLocaleString(language)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-300">{t('wizard.blindSpeed')}</span>
                  <span className="text-gray-900 dark:text-white font-medium">
                    {speeds.find((s) => s.key === speed)?.label}
                  </span>
                </div>
                {(() => {
                  const estimate = estimates.find((e) => e.speed === speed);
                  return estimate ? (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600 dark:text-gray-300">{t('blindGenerator.estimated')}</span>
                      <span className="text-gray-900 dark:text-white font-medium">{formatDuration(estimate.totalSeconds)}</span>
                    </div>
                  ) : null;
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Navigation buttons */}
        <div className="flex flex-wrap gap-2 items-center justify-between mt-6 pt-4 border-t border-gray-200 dark:border-gray-700/40">
          <button
            onClick={handleSkip}
            className="min-h-11 px-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
          >
            {t('wizard.skip')}
          </button>
          <div className="flex flex-wrap gap-2">
            {!isFirst && (
              <button
                onClick={goBack}
                className="min-h-11 px-4 py-2 bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors border border-gray-200 dark:border-gray-700/40"
              >
                {t('wizard.back')}
              </button>
            )}
            {isLast ? (
              <>
                <button
                  data-testid="wizard-customize"
                  onClick={() => handleComplete(false)}
                  className="min-h-11 px-4 py-2 bg-gray-100 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg text-sm font-medium transition-colors border border-gray-200 dark:border-gray-700/40"
                >
                  {t('wizard.customize')}
                </button>
                <button
                  data-testid="wizard-start-now"
                  onClick={() => handleComplete(true)}
                  className="min-h-11 px-5 py-2 btn-accent-gradient text-white rounded-lg text-sm font-bold transition-all duration-200 active:scale-[0.97]"
                >
                  {t('wizard.startNow')}
                </button>
              </>
            ) : (
              <button
                data-testid="wizard-next"
                onClick={goNext}
                className="min-h-11 px-6 py-2 btn-accent-gradient text-white rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97]"
              >
                {isFirst ? t('start.custom') : t('wizard.next')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
