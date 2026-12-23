import { StartRules } from './StartRules';
import type { StartIssue } from '../domain/startValidation';
import { useMemo, lazy, Suspense } from 'react';
import type { TournamentConfig, Settings } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { useTranslation } from '../i18n';
import { sentryDsn, vercelMonitoring } from '../monitoring/policy';
import { SINGLE_TABLE_LIMIT, suggestedTableCount, openingSummary, computeBlindStructureSummary, estimatePlayedLevels, estimateDuration, formatBlindStructureAsCSV } from '../domain/logic';
import { LoadingFallback } from './LoadingFallback';
import { SetupAudioSection } from './SetupAudioSection';
const SetupQRCode = lazy(() => import('./SetupQRCode').then(m => ({ default: m.SetupQRCode })));

interface Props {
  config: TournamentConfig;
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  onShowCustomAudio: () => void;
  issues: StartIssue[];
  onFix: (issue: Omit<StartIssue, 'message'>) => void;
  onSwitchToGame: () => void;
  onTabChange: (tab: number) => void;
}

export function SetupTabReview({ config, settings, onSettingsChange, onShowCustomAudio, issues, onFix, onSwitchToGame, onTabChange }: Props) {
  const { t, language } = useTranslation();
  const plan = useMemo(() => openingSummary(config), [config]);
  const cs = CURRENCY_SYMBOLS[config.currency ?? 'EUR'];

  const blindSummary = useMemo(() => {
    const s = computeBlindStructureSummary(config.levels);
    return t('config.summary', { levels: s.levelCount, breaks: s.breakCount, min: s.avgMinutes });
  }, [config.levels, t]);

  const duration = useMemo(() => {
    if (plan.count < 2) return '—';
    const playedLevels = estimatePlayedLevels(config.levels, plan.count, config.startingChips);
    const seconds = estimateDuration(playedLevels);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    if (hours > 0) return `~${hours}h ${minutes}m`;
    return `~${minutes}m`;
  }, [config.levels, plan.count, config.startingChips]);

  const automatic = !config.tables?.length && plan.count > SINGLE_TABLE_LIMIT;
  const tables = config.tables?.length || (automatic ? suggestedTableCount(plan.count) : 1);
  const money = (value: number) => value.toLocaleString(language === 'de' ? 'de-DE' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + cs;
  const canStart = issues.length === 0;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
        {t('setup.reviewTitle' as Parameters<typeof t>[0])}
      </h2>

      {!canStart && (
        <section aria-labelledby="start-errors" className="bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 rounded-xl p-3 text-red-800 dark:text-red-200">
          <h3 id="start-errors" className="font-semibold text-sm">{t('setup.reviewErrors')}</h3>
          {issues.map((issue, i) => (
            <button key={i} type="button" onClick={() => onFix(issue)}
              className="flex w-full items-center justify-between min-h-11 gap-2 py-2 text-sm text-left wrap-anywhere">
              <span>{issue.message}</span><span aria-hidden="true">→</span>
            </button>
          ))}
        </section>
      )}

      {/* Summary card */}
      <div className="bg-gray-100/80 dark:bg-gray-800/40 backdrop-blur-sm border border-gray-200 dark:border-gray-700/40 rounded-xl p-4 space-y-1">
        <Row label={t('setup.reviewName' as Parameters<typeof t>[0])} value={config.name || '\u2014'} onClick={() => onTabChange(0)} />
        <Row label={t('setup.reviewBuyIn' as Parameters<typeof t>[0])} value={money(config.buyIn)} onClick={() => onTabChange(0)} />
        <Row label={t('setup.reviewPlayers' as Parameters<typeof t>[0])} value={String(plan.count)} onClick={() => onTabChange(1)} />
        <Row label={t('setup.reviewTables' as Parameters<typeof t>[0])} value={automatic ? t('desk.autoTables', { n: tables }) : config.tables?.length ? `${tables} · ${t('setup.places', { n: plan.seats ?? 0 })}` : String(tables)} onClick={() => onTabChange(1)} />
        <Row label={t('setup.reviewLevels' as Parameters<typeof t>[0])} value={blindSummary} onClick={() => onTabChange(2)} />
        <Row label={t('setup.reviewDuration' as Parameters<typeof t>[0])} value={duration} onClick={() => onTabChange(2)} />
        <Row label={t('setup.reviewSound' as Parameters<typeof t>[0])} value={settings.soundEnabled || settings.voiceEnabled ? '\u2713' : '\u2014'} onClick={() => document.getElementById('setup-audio')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700/40 p-4">
        <StartRules config={config} />
        <button type="button" className="min-h-11 text-sm font-semibold text-[var(--accent-text)]" onClick={() => onFix({ field: 'payout', payoutTarget: 'count' })}>
          {t('start.editRules')} →
        </button>
      </div>

      <section aria-labelledby="opening-ledger" className="rounded-xl border border-gray-200 dark:border-gray-700/40 p-4">
        <h3 id="opening-ledger" className="font-semibold text-gray-900 dark:text-white">{t('setup.startLedger')}</h3>
        <Row label={t('setup.entryFees')} value={money(plan.gross)} onClick={() => onTabChange(0)} />
        {config.bounty.enabled && <Row label={t('setup.bountyFees')} value={money(plan.bounties)} onClick={() => onTabChange(2)} />}
        <div className="flex items-center justify-between gap-2 min-h-11 font-semibold text-sm text-[var(--accent-text)]">
          <span>{t('setup.initialCash')}</span>
          <span className="tabular-nums">{money(plan.collect)}</span>
        </div>
        <div className="border-t border-gray-200 dark:border-gray-700">
          {plan.rake > 0 && <Row label={t('setup.fee')} value={money(-plan.rake)} onClick={() => onTabChange(2)} />}
          {plan.contribution > 0 && <Row label={t('setup.payoutBoost')} value={money(plan.contribution)} onClick={() => onTabChange(2)} />}
          <Row label={t('setup.reviewPrizepool')} value={money(plan.net)} onClick={() => onTabChange(2)} />
        </div>
      </section>

      {/* Start button */}
      <button
        onClick={onSwitchToGame}
        disabled={!canStart}
        className={`w-full py-4 text-xl font-bold rounded-xl transition-all duration-200 active:scale-[0.98] ${
          !canStart ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed' : 'text-white'
        }`}
        style={canStart ? {
          background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))',
          boxShadow: '0 10px 15px -3px var(--accent-900)',
        } : undefined}
      >
        {t('app.startTournament')}
        {!canStart && (
          <span className="block text-sm font-normal mt-0.5 opacity-70">
            ({t('setup.validationIssues' as Parameters<typeof t>[0], { n: issues.length })})
          </span>
        )}
      </button>

      {/* Audio & announcements incl. sound test — checked right before starting */}
      <SetupAudioSection settings={settings} onSettingsChange={onSettingsChange} onShowCustomAudio={onShowCustomAudio} />

      <details className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 text-sm text-gray-800 dark:text-gray-100">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('start.tools')}</summary>
        {/* Print + QR */}
        <div className="space-y-2">
          <button
            onClick={() => window.print()}
            className="w-full min-h-11 px-4 py-2 bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors border border-gray-200 dark:border-gray-700/40 no-print"
          >
            {t('print.button')}
          </button>
          <button
            onClick={() => {
              const csv = formatBlindStructureAsCSV(config.levels);
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'blind-structure.csv';
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="w-full min-h-11 px-4 py-2 bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors border border-gray-200 dark:border-gray-700/40 no-print"
          >
            {t('setup.exportBlinds')}
          </button>
        </div>
        <Suspense fallback={<LoadingFallback />}>
          <SetupQRCode />
        </Suspense>

      </details>

      <details className="text-sm text-gray-700 dark:text-gray-200">
        <summary className="min-h-11 cursor-pointer py-3">{t('footer.privacy')}</summary>
        <div className="space-y-2 pb-3">
          <p>{t('privacy.local')}</p>
          <p>{t('privacy.host')}</p>
          <p>{t('privacy.sharing')}</p>
          {!vercelMonitoring && !sentryDsn && <p>{t('privacy.noMonitoring')}</p>}
          <p>{t('privacy.pair')}</p>
          <p>{t('privacy.audience')}</p>
          {vercelMonitoring && <p>{t('privacy.vercel')}</p>}
          {sentryDsn && <p>{t('privacy.errors')}</p>}
          <p>{t('privacy.scope')}</p>
          <a href="https://7mountain-poker.vercel.app/datenschutz" target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 underline">
            {t('privacy.external')}
          </a>
        </div>
      </details>

      {/* Legal footer links */}
      <div className="flex items-center justify-center gap-4 text-xs text-gray-600 dark:text-gray-400 pt-4 pb-2 no-print">
        <a href="https://7mountain-poker.vercel.app/impressum" target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
          {t('footer.impressum')}
        </a>
      </div>
    </div>
  );
}

function Row({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full min-h-11 flex justify-between gap-2 items-center py-2 px-2 -mx-2 rounded-lg hover:bg-gray-200/50 dark:hover:bg-gray-700/30 transition-colors text-left group"
    >
      <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
      <span className="text-sm text-gray-800 dark:text-gray-200 font-medium flex items-center gap-1 text-right wrap-anywhere tabular-nums">
        {value}
        <svg className="w-3.5 h-3.5 text-gray-600 dark:text-gray-400 group-hover:text-[var(--accent-500)] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </span>
    </button>
  );
}
