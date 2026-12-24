import { lazy, Suspense, useCallback, useMemo } from 'react';
import type { TournamentConfig } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import type { AppFeature } from '../domain/entitlements';
import {
  stripAnteFromLevels,
  applyDefaultAntes,
  checkBlindChipCompatibility,
  computeBlindStructureSummary,
  openingSummary,
} from '../domain/logic';
import { useTranslation } from '../i18n';
import { ConfigEditor } from './ConfigEditor';
import { PayoutEditor } from './PayoutEditor';
import { RebuyEditor } from './RebuyEditor';
import { AddOnEditor } from './AddOnEditor';
import { BountyEditor } from './BountyEditor';
import { ChipEditor } from './ChipEditor';
import { StackSplitPreview } from './StackSplitPreview';
import { BlindGenerator } from './BlindGenerator';
import { CollapsibleSection } from './CollapsibleSection';
import { CollapsibleSubSection } from './CollapsibleSubSection';
import { NumberStepper } from './NumberStepper';

const ChipCase = lazy(() => import('./ChipCase').then(m => ({ default: m.ChipCase })));

interface Props {
  payoutIssues: import('../domain/startValidation').StartIssue[];
  config: TournamentConfig;
  setConfig: React.Dispatch<React.SetStateAction<TournamentConfig>>;
  canUseMultiTable?: boolean | undefined;
  onOpenFeatureGate?: ((feature: AppFeature) => void) | undefined;
}

export function SetupTabStructure({
  payoutIssues,
  config,
  setConfig,
}: Props) {
  const { t, language } = useTranslation();
  const payoutBreakdown = useMemo(
    () => (config.players.length > 0
      ? openingSummary(config)
      : undefined),
    [config],
  );

  // --- Section summaries ---
  const chipsSummary = useMemo(() => {
    if (!config.chips.enabled) return t('section.chipsDisabled');
    const count = config.chips.denominations.length;
    const colorUp = config.chips.colorUpEnabled ? `, ${t('section.colorUpActive')}` : '';
    return `${count} Chips${colorUp}`;
  }, [config.chips, t]);

  const payoutSummary = useMemo(() => {
    const mode = config.payout.mode === 'percent' ? t('payoutEditor.percent') : CURRENCY_SYMBOLS[config.currency ?? 'EUR'];
    return t('section.payoutSummary', { places: config.payout.entries.length, mode });
  }, [config.payout, config.currency, t]);

  const formatSummary = useMemo(() => {
    const sym = CURRENCY_SYMBOLS[config.currency ?? 'EUR'];
    const parts: string[] = [];
    if (config.rebuy.enabled) parts.push('Rebuy');
    if (config.addOn.enabled) parts.push('Add-On');
    if (config.bounty.enabled) parts.push(t('section.bountyLabel', { amount: config.bounty.amount.toLocaleString(language), symbol: sym }));
    if (config.lateRegistration?.enabled) parts.push(t('lateReg.short'));
    return parts.length > 0 ? parts.join(', ') : t('section.allDisabled');
  }, [config.rebuy, config.addOn, config.bounty, config.lateRegistration, config.currency, t, language]);

  const blindSummary = useMemo(() => {
    const s = computeBlindStructureSummary(config.levels);
    return t('config.summary', { levels: s.levelCount, breaks: s.breakCount, min: s.avgMinutes });
  }, [config.levels, t]);

  const toggleAnte = useCallback(() => {
    setConfig((prev) => {
      const newAnteEnabled = !prev.anteEnabled;
      return {
        ...prev,
        anteEnabled: newAnteEnabled,
        levels: newAnteEnabled
          ? applyDefaultAntes(prev.levels, prev.anteMode)
          : stripAnteFromLevels(prev.levels),
      };
    });
  }, [setConfig]);

  const blindChipConflicts = useMemo(() => {
    if (!config.chips.enabled) return [];
    return checkBlindChipCompatibility(config.levels, config.chips.denominations);
  }, [config.levels, config.chips]);

  return (
    <div className="space-y-4">
      {/* Blind-Struktur (Generator + Ante Toggle + Level-Tabelle) */}
      <CollapsibleSection id="setup-blinds" title={t('app.blindStructure')} summary={blindSummary} data-tour="blind-generator">
        <div className="space-y-4">
          <BlindGenerator
            startingChips={config.startingChips}
            anteEnabled={config.anteEnabled}
            anteMode={config.anteMode}
            playerCount={config.players.length}
            chipConfig={config.chips}
            onApply={(levels) =>
              setConfig((prev) => ({ ...prev, levels }))
            }
          />
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={toggleAnte}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                config.anteEnabled
                  ? 'text-white'
                  : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400'
              }`}
              style={config.anteEnabled ? { backgroundColor: 'var(--accent-700)' } : undefined}
            >
              {config.anteEnabled ? t('app.withAnte') : t('app.withoutAnte')}
            </button>
            {config.anteEnabled && (
              <div className="flex rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700/40">
                <button
                  onClick={() => setConfig((prev) => ({
                    ...prev,
                    anteMode: 'standard',
                    levels: applyDefaultAntes(prev.levels, 'standard'),
                  }))}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    config.anteMode === 'standard'
                      ? 'text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                  style={config.anteMode === 'standard' ? { backgroundColor: 'var(--accent-700)' } : undefined}
                >
                  {t('app.anteStandard')}
                </button>
                <button
                  onClick={() => setConfig((prev) => ({
                    ...prev,
                    anteMode: 'bigBlindAnte',
                    levels: applyDefaultAntes(prev.levels, 'bigBlindAnte'),
                  }))}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    config.anteMode === 'bigBlindAnte'
                      ? 'text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                  style={config.anteMode === 'bigBlindAnte' ? { backgroundColor: 'var(--accent-700)' } : undefined}
                >
                  {t('app.anteBBA')}
                </button>
              </div>
            )}
          </div>
          <CollapsibleSubSection title={t('config.levelTable')} summary={blindSummary} defaultOpen={false}>
            <ConfigEditor
              config={config}
              onChange={setConfig}
              anteEnabled={config.anteEnabled}
            />
          </CollapsibleSubSection>
          {/* Estimated Schedule */}
          {config.levels.length > 0 && (() => {
            const totalSeconds = config.levels.reduce((sum, l) => sum + l.durationSeconds, 0);
            const totalMinutes = Math.floor(totalSeconds / 60);
            const hours = Math.floor(totalMinutes / 60);
            const mins = totalMinutes % 60;
            const playLevels = config.levels.filter(l => l.type === 'level').length;
            const breaks = config.levels.filter(l => l.type === 'break').length;
            return (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                <span>{t('schedule.totalDuration')}: <strong className="text-gray-700 dark:text-gray-300">{hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}</strong></span>
                <span>{playLevels} {t('schedule.levels')}</span>
                <span>{breaks} {t('schedule.breaks')}</span>
              </div>
            );
          })()}
        </div>
      </CollapsibleSection>

      {/* Auszahlung */}
      <CollapsibleSection id="setup-payout" title={t('app.payout')} summary={payoutSummary} defaultOpen={false}>
        <PayoutEditor
          issues={payoutIssues}
          payout={config.payout}
          onChange={(payout) => setConfig((prev) => ({ ...prev, payout }))}
          maxPlaces={Math.max(config.players.length, 20)}
          prizePool={payoutBreakdown?.net}
          breakdown={payoutBreakdown}
          currency={config.currency}
          playerCount={config.players.length || undefined}
        />
      </CollapsibleSection>

      {/* Turnier-Format: Rebuy + Add-On + Bounty (collapsed by default) */}
      <CollapsibleSection id="setup-format" title={t('app.tournamentFormat')} summary={formatSummary} defaultOpen={false}>
        <div className="space-y-4">
          {/* Rebuy */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              {t('app.rebuy')}
            </h3>
            <RebuyEditor
              rebuy={config.rebuy}
              onChange={(rebuy) => setConfig((prev) => ({
                ...prev,
                rebuy,
                // Auto-disable add-on when rebuy is turned off
                addOn: !rebuy.enabled ? { ...prev.addOn, enabled: false } : prev.addOn,
              }))}
              buyIn={config.buyIn}
              startingChips={config.startingChips}
              currency={config.currency}
            />
          </div>
          {/* Add-On */}
          <div className="border-t border-gray-300 dark:border-gray-700/50 pt-4">
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              {t('app.addOn')}
            </h3>
            <AddOnEditor
              addOn={config.addOn}
              onChange={(addOn) => setConfig((prev) => ({ ...prev, addOn }))}
              buyIn={config.buyIn}
              startingChips={config.startingChips}
              rebuyEnabled={config.rebuy.enabled}
              onEnableRebuy={() =>
                setConfig((prev) => ({
                  ...prev,
                  rebuy: { ...prev.rebuy, enabled: true },
                }))
              }
              currency={config.currency}
            />
          </div>
          {/* Bounty */}
          <div className="border-t border-gray-300 dark:border-gray-700/50 pt-4">
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              {t('app.bounty')}
            </h3>
            <BountyEditor
              bounty={config.bounty}
              onChange={(bounty) => setConfig((prev) => ({ ...prev, bounty }))}
              currency={config.currency}
            />
          </div>
          {/* Late Registration */}
          <div className="border-t border-gray-300 dark:border-gray-700/50 pt-4">
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              {t('lateReg.title')}
            </h3>
            <div className="space-y-3">
              <button
                onClick={() => setConfig((prev) => ({
                  ...prev,
                  lateRegistration: {
                    enabled: !prev.lateRegistration?.enabled,
                    levelLimit: prev.lateRegistration?.levelLimit ?? 4,
                  },
                }))}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  config.lateRegistration?.enabled
                    ? 'text-white'
                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400'
                }`}
                style={config.lateRegistration?.enabled ? { backgroundColor: 'var(--accent-700)' } : undefined}
              >
                {config.lateRegistration?.enabled ? t('lateReg.enabled') : t('lateReg.disabled')}
              </button>
              {config.lateRegistration?.enabled && (
                <div className="flex items-center gap-2 pl-2 border-l-2" style={{ borderColor: 'var(--accent-700)' }}>
                  <label className="text-sm text-gray-700 dark:text-gray-300">{t('lateReg.untilLevel')}</label>
                  <NumberStepper
                    label={t('lateReg.untilLevel')}
                    value={config.lateRegistration.levelLimit}
                    onChange={(v) => setConfig((prev) => ({
                      ...prev,
                      lateRegistration: { ...prev.lateRegistration!, levelLimit: Math.max(1, v) },
                    }))}
                    min={1}
                    max={20}
                    step={1}
                    inputClassName="w-16"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* Chip-Werte (collapsed by default) */}
      <CollapsibleSection id="setup-chips" title={t('app.chips')} summary={chipsSummary} defaultOpen={false}>
        <ChipEditor
          chips={config.chips}
          onChange={(chips) => setConfig((prev) => ({ ...prev, chips }))}
          levels={config.levels}
        />
        {config.chips.enabled && (
          <StackSplitPreview
            startingChips={config.startingChips}
            denominations={config.chips.denominations}
            playerCount={config.players.length}
          />
        )}
        <details className="mt-3">
          <summary className="desk-btn flex items-center cursor-pointer">{t('night.cases')}</summary>
          <Suspense fallback={null}><ChipCase players={Math.max(2, config.players.length)}
            initialStack={config.startingChips} onApply={startingChips => setConfig(prev => ({ ...prev, startingChips }))} /></Suspense>
        </details>
        {/* Chip-Blind compatibility warning */}
        {blindChipConflicts.length > 0 && (
          <div className="mt-2 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700/40 rounded-lg">
            <p className="text-amber-700 dark:text-amber-300 text-xs font-medium">
              {t('app.chipBlindConflict', { values: blindChipConflicts.join(', ') })}
            </p>
            <p className="text-amber-600 dark:text-amber-400/60 text-xs mt-1">
              {t('app.chipBlindConflictHint')}
            </p>
          </div>
        )}
      </CollapsibleSection>

    </div>
  );
}
