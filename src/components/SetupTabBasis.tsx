import { NightLaunchButtons } from './NightLaunchButtons';
import { AppIcon } from './AppIcon';
import { usePlayerProfiles } from '../hooks/usePlayerProfiles';
import { StartPreview } from './StartPreview';
import type { StartIssue } from '../domain/startValidation';
import { showToast } from '../domain/toast';
import { MAX_IMPORT_BYTES } from '../domain/importValidation';
import { Fragment, useEffect, useCallback, useState } from 'react';
import type { TournamentConfig, TournamentCheckpoint, League, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import {
  DEFAULT_FIELD_LIMIT, SINGLE_TABLE_LIMIT, suggestedTableCount, formatTime,
  loadTemplates, templateDraft, nextGame, latestDay, loadGameDays, freshTournament, saveAtomically, saveLeague, extractLeagueConfig,
  snapSpinnerValue,
  defaultPayoutForPlayerCount,
  loadLeagues,
  parseLeagueFile,
  importLeague,
  getBuiltInPresets,
  estimatePlayedLevels,
  estimateDuration,
  formatDuration,
  type TournamentPreset,
  defaultPlayers,
  defaultConfig,
  loadTournamentHistory,
} from '../domain/logic';
import { useTranslation } from '../i18n';
import { shouldShowBackupReminder, snoozeBackupReminder } from '../domain/dataSafety';
import { getCached } from '../domain/storage';
import { CollapsibleSection } from './CollapsibleSection';
import { NumberStepper } from './NumberStepper';

// Keep the expanded controls together even when the new launch options or
// a late font swap push the last row below a landscape phone's viewport.
function revealControls(element: HTMLDivElement | null) {
  if (!element) return;
  const reveal = () => element.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  reveal();
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reveal);
  observer?.observe(element);
  return () => observer?.disconnect();
}

interface QuickStart {
  league?: string | undefined;
  preset: string | null;
  players: number;
}

interface Props {
  quick: QuickStart;
  setQuick: (quick: QuickStart) => void;
  config: TournamentConfig;
  setConfig: React.Dispatch<React.SetStateAction<TournamentConfig>>;
  pendingCheckpoint: TournamentCheckpoint | null;
  onRestoreCheckpoint: (continueClock?: boolean) => void;
  onDismissCheckpoint: () => void;
  onSwitchToGame: (candidate?: TournamentConfig) => void;
  onConfirm: (title: string, message: string, confirmLabel: string, onConfirm: () => void) => void;
  issues: StartIssue[];
  onFix: (issue: StartIssue) => void;
  onOpenBackup: () => void;
}

export function SetupTabBasis({
  quick,
  setQuick,
  config,
  setConfig,
  pendingCheckpoint,
  onRestoreCheckpoint,
  onDismissCheckpoint,
  onSwitchToGame,
  onConfirm,
  issues,
  onFix,
  onOpenBackup,
}: Props) {
  const { t, language } = useTranslation();

  // Load leagues for the dropdown (refresh when component mounts)
  const [leagues, setLeagues] = useState<League[]>(() => loadLeagues());

  const [templates, setTemplates] = useState(loadTemplates);
  useEffect(() => {
    const refresh = () => setTemplates(loadTemplates());
    window.addEventListener('poker-timer-templates', refresh);
    return () => window.removeEventListener('poker-timer-templates', refresh);
  }, []);
  const days = usePlayerProfiles().days(loadGameDays());
  const recent = leagues.flatMap(league => {
    const day = latestDay(league, days);
    return day && day.participants.length >= 2 ? [{ league, day }] : [];
  }).sort((a, b) => b.day.date.localeCompare(a.day.date));
  const target = recent.find(r => r.league.id === (quick.league || config.leagueId)) ?? recent[0];
  const assigned = leagues.find(l => l.id === config.leagueId);
  const saveDefaults = async (league: League) => {
    try {
      await saveAtomically(() => saveLeague({ ...league, defaultConfig: extractLeagueConfig(config) }));
      setLeagues(loadLeagues());
      showToast(t('home.saved'));
    } catch { showToast(t('home.failed')); }
  };
  const favorites = templates.filter(template => template.favorite);
  const [preview, setPreview] = useState<{ title: string; config: TournamentConfig; fallback: boolean } | null>(null);
  const showDraft = (title: string, draft: TournamentConfig, fallback = false) => {
    setPreview({ title, config: freshTournament(draft), fallback });
  };
  // Backup reminder: league game days or a few tournaments, no real backup for 14 days.
  // "Later" only snoozes — it never counts as a backup.
  const [showBackupReminder, setShowBackupReminder] = useState(() =>
    shouldShowBackupReminder(loadTournamentHistory().length, getCached('gameDays').length),
  );
  const snoozeReminder = useCallback(() => {
    snoozeBackupReminder();
    setShowBackupReminder(false);
  }, []);

  const { preset: expandedPresetId, players: quickStartPlayers } = quick;
  const rosterSize = config.players.filter(p => !p.originalPlayerId).length;
  function presetDuration(preset: TournamentPreset) {
    const count = expandedPresetId === preset.id || rosterSize < 2 ? quickStartPlayers : rosterSize;
    const { levels, startingChips } = preset.config;
    return formatDuration(estimateDuration(estimatePlayedLevels(levels, count, startingChips)));
  }

  // League import handler
  const handleImportLeagueInSetup = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > MAX_IMPORT_BYTES) { showToast(t('backup.tooLarge')); return; }
      try {
        const text = await file.text();
        const data = parseLeagueFile(text);
        if (!data) { showToast(t('league.invalidFile')); return; }
        if (!window.confirm(t('import.confirm', { name: data.league.name, results: data.results.length, days: data.gameDays?.length ?? 0 }))) return;
        const imported = await importLeague(data);
        setLeagues(loadLeagues());
        setConfig((prev) => {
          if (imported.defaultConfig) {
            return {
              ...prev,
              ...imported.defaultConfig,
              players: prev.players,
              dealerIndex: prev.dealerIndex,
              tables: prev.tables,
              leagueId: imported.id,
            };
          }
          return { ...prev, leagueId: imported.id };
        });
      } catch { showToast(t('league.invalidFile')); }
    };
    input.click();
  }, [setConfig, t]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Checkpoint recovery banner */}
      {pendingCheckpoint && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-600/50 rounded-xl p-4 space-y-2 shadow-lg shadow-amber-200/30 dark:shadow-amber-900/20 backdrop-blur-sm animate-fade-in">
          <p className="text-amber-700 dark:text-amber-300 text-sm font-medium">{t('checkpoint.found')}</p>
          <p className="text-gray-600 dark:text-gray-400 text-xs">
            {t('checkpoint.details', {
              name: pendingCheckpoint.config.name || t('app.title'),
              date: new Date(pendingCheckpoint.savedAt).toLocaleString(language),
            })}
          </p>
          <p data-testid="saved-timer" className="font-semibold tabular-nums text-gray-800 dark:text-gray-100">
            {t('start.savedTimer', {
              level: pendingCheckpoint.timer.currentLevelIndex + 1,
              time: formatTime(pendingCheckpoint.timer.remainingSeconds),
              n: pendingCheckpoint.config.players.filter(player => player.status === 'active').length,
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onRestoreCheckpoint(false)}
              className="min-h-11 px-4 py-2 btn-primary rounded-xl text-sm transition-all duration-200 active:scale-[0.97]"
            >
              {t('checkpoint.restore')}
            </button>
            {pendingCheckpoint.timer.wasRunning && (
              <button
                onClick={() => onRestoreCheckpoint(true)}
                className="min-h-11 px-4 py-2 rounded-lg text-sm font-medium border-2 border-amber-400 dark:border-amber-600/60 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/30"
                title={t('checkpoint.continueClockHint')}
              >
                ⏱ {t('checkpoint.continueClock')}
              </button>
            )}
            <button
              onClick={() => onConfirm(t('setup.discardCheckpoint'), t('setup.cannotRecover'), t('checkpoint.dismiss'), onDismissCheckpoint)}
              className="min-h-11 px-4 py-2 bg-white dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors border border-gray-200 dark:border-gray-700/40"
            >
              {t('checkpoint.dismiss')}
            </button>
          </div>
        </div>
      )}

      {/* Backup reminder banner */}
      {showBackupReminder && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-300 dark:border-blue-600/40 rounded-xl p-4 space-y-2 shadow-md animate-fade-in">
          <p className="text-blue-700 dark:text-blue-300 text-sm font-medium">{t('backup.reminderTitle')}</p>
          <p className="text-gray-600 dark:text-gray-400 text-xs">{t('backup.reminderDetail')}</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => { setShowBackupReminder(false); onOpenBackup(); }}
              className="min-h-11 px-4 py-2 text-sm font-semibold rounded-lg btn-primary"
            >
              💾 {t('backup.reminderAction')}
            </button>
            <button
              onClick={snoozeReminder}
              className="min-h-11 px-4 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors border border-gray-300 dark:border-gray-700/40"
            >
              {t('common.later')}
            </button>
          </div>
        </div>
      )}

      {pendingCheckpoint && <p className="text-sm text-gray-700 dark:text-gray-200">{t('start.safeDraft')}</p>}
      {(favorites.length > 0 || target) && <section aria-labelledby="repeat-heading" className="space-y-2">
        <h2 id="repeat-heading" className="text-xl md:text-2xl font-bold text-gray-900 dark:text-gray-50">{t('start.repeat')}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
        {favorites.map(template =>
          <button key={template.id} className="desk-btn min-w-0 wrap-anywhere text-left flex justify-between items-center gap-2"
            onClick={() => {
              const draft = templateDraft(template.config);
              if (draft) showDraft(template.name, draft);
              else showToast(t('templates.invalidFile'));
            }}>
            <span>★ {template.name}</span><AppIcon name="arrow" />
          </button>)}
        {recent.length > 1 && <select className="desk-field max-w-full text-gray-800 dark:text-gray-100 sm:max-w-60" aria-label={t('home.pick')}
          value={target?.league.id} onChange={e => setQuick({ ...quick, league: e.target.value })}>
          {recent.map(({ league }) => <option key={league.id} value={league.id}>{league.name}</option>)}
        </select>}
        {target && <button className="desk-btn min-w-0 wrap-anywhere text-left" data-testid="next-game"
          onClick={() => {
            const draft = nextGame(target.league, days);
            if (draft) showDraft(target.league.name, draft, !target.league.defaultConfig);
            else showToast(t('home.badRoster'));
          }}>{t('home.next')} · {target.league.name}</button>}
        </div>
      </section>}
      {preview && <StartPreview {...preview}
        onClose={() => setPreview(null)}
        onLoad={() => { setConfig(preview.config); setPreview(null); }}
        onStart={() => { setPreview(null); onSwitchToGame(preview.config); }}
      />}
      {/* Quick Start Presets */}
      <div className="space-y-3" data-tour="presets">
        <h2 className="relative isolate overflow-hidden rounded-xl bg-gray-950 px-4 py-3 md:px-6 md:py-5 text-2xl md:text-3xl tracking-[-0.04em] font-extrabold text-white [@media(max-height:500px)]:py-1">
          <img aria-hidden="true" src={import.meta.env.BASE_URL + 'table-night.webp'} alt=""
            className="absolute -z-10 top-0 right-0 min-w-[44rem] md:min-w-[58rem] w-full" />
          <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-gray-950 via-gray-950/75 via-40% to-transparent md:via-25% md:to-70%" />
          {t('preset.title')}
        </h2>
        <NightLaunchButtons />
        <div className="grid gap-2 md:grid-cols-3 md:gap-3">
          {getBuiltInPresets().map((preset) => (
            <Fragment key={preset.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-1 md:grid-rows-[1fr_auto] items-stretch bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl transition-colors hover:border-[var(--accent-500)] has-aria-expanded:border-[var(--accent-500)]">
                <button
                  onClick={() => {
                    onConfirm(
                      t('confirm.presetOverwrite.title'),
                      t('confirm.presetOverwrite.message'),
                      t('confirm.presetOverwrite.confirm'),
                      () => {
                        setConfig((prev) => ({
                          ...prev,
                          ...preset.config,
                          players: prev.players,
                          dealerIndex: prev.dealerIndex,
                          tables: prev.tables,
                          leagueId: prev.leagueId,
                        }));
                      },
                    );
                  }}
                  title={t('setup.withPlayers', { name: t(preset.nameKey as Parameters<typeof t>[0]) })}
                  className="w-full min-h-11 max-md:rounded-l-2xl md:rounded-t-2xl px-3 py-2 md:p-4 [@media(max-height:500px)]:py-1 text-left hover:bg-[color-mix(in_srgb,var(--accent-500)_8%,transparent)] transition-all duration-200 group"
                >
                  <span className="flex items-center gap-2 font-display font-bold text-base md:text-xl tracking-tight text-gray-900 dark:text-gray-50 group-hover:text-[var(--accent-text)]">
                    <span className="text-[var(--accent-text)]">
                      <AppIcon name={preset.id === 'turbo' ? 'bolt' : preset.id === 'standard' ? 'clock' : 'stack'} size={19} />
                    </span>
                    {t(preset.nameKey as Parameters<typeof t>[0])}
                  </span>
                  <span className="block text-xs md:text-[13px] md:mt-1 text-balance leading-snug text-gray-600 dark:text-gray-400">
                    {t(preset.descKey as Parameters<typeof t>[0], { duration: presetDuration(preset) })}
                  </span>
                </button>
                <div className="flex border-l md:border-l-0 md:border-t border-gray-200 dark:border-gray-700">
                  <button
                    onClick={() => setQuick({ ...quick, preset: expandedPresetId === preset.id ? null : preset.id })}
                    aria-label={`${t('setup.quickStart')} · ${t('setup.withGuests', { name: t(preset.nameKey as Parameters<typeof t>[0]) })}`}
                    aria-expanded={expandedPresetId === preset.id}
                    className="w-full min-h-11 max-md:rounded-r-2xl md:rounded-b-2xl px-2 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[var(--accent-text)] hover:bg-[color-mix(in_srgb,var(--accent-500)_8%,transparent)] transition-all duration-200 flex items-center justify-center gap-1"
                    data-testid={`quick-start-toggle-${preset.id}`}
                  >
                    {t('setup.quickStart')}
                    <svg className={`w-3 h-3 transition-transform ${expandedPresetId === preset.id ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                  </button>
                </div>
              </div>
              {expandedPresetId === preset.id && (
                <div ref={revealControls} className="col-span-full md:order-last grid sm:grid-cols-[1fr_auto] items-center gap-2 border border-gray-200 dark:border-gray-700 p-3 rounded-xl bg-white dark:bg-gray-900">
                  <div className="flex items-center flex-wrap justify-between sm:justify-start gap-2">
                    <span className="text-sm text-gray-700 dark:text-gray-300">{t('setup.quickStartPlayers')}</span>
                    <NumberStepper label={t('setup.quickStartPlayers')} value={quickStartPlayers} onChange={players => setQuick({ ...quick, players })} min={2} max={DEFAULT_FIELD_LIMIT} step={1} inputClassName="w-14" />
                  </div>
                  <button
                    onClick={() => onSwitchToGame({
                      ...defaultConfig(),
                      ...preset.config,
                      players: defaultPlayers(quickStartPlayers, t),
                      dealerIndex: 0,
                      payout: defaultPayoutForPlayerCount(quickStartPlayers),
                      currency: config.currency,
                    })}
                    className="w-full min-h-11 px-5 py-1.5 btn-primary text-sm rounded-lg active:scale-[0.97] transition-all"
                    data-testid={`quick-start-go-${preset.id}`}
                  >
                    {t('setup.quickStartGo')}
                  </button>
                  <p className="col-span-full text-xs text-gray-600 dark:text-gray-300">{t('setup.guestsNotice')}
                    {quickStartPlayers > SINGLE_TABLE_LIMIT && ' ' + t('desk.autoTables', { n: suggestedTableCount(quickStartPlayers) })}</p>
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-gray-50">{t('setup.adjust')}</h2>
        <button
          type="button"
          className="min-h-11 w-full flex items-center justify-between gap-2 px-4 py-3 text-left rounded-xl text-sm bg-[color-mix(in_srgb,var(--accent-400)_7%,transparent)] hover:bg-[color-mix(in_srgb,var(--accent-400)_12%,transparent)] border border-[var(--accent-ring)] text-gray-800 dark:text-gray-100"
          onClick={() => issues[0] ? onFix(issues[0]) : onSwitchToGame()}
        >
          <span>
            <span className="block font-semibold text-[var(--accent-text)]">{issues[0] ? t('setup.nextStep') : t('setup.readyShort')}</span>
            {issues[0]?.message ?? t(pendingCheckpoint ? 'setup.newGameStart' : 'app.startTournament')}
          </span>
          <AppIcon name="arrow" />
        </button>
      </div>

      {/* Name, buy-in and starting chips */}
      <CollapsibleSection id="setup-basics" title={t('app.tournamentBasics')}>
        <div className="space-y-3">
          <input
            type="text"
            value={config.name}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, name: e.target.value }))
            }
            maxLength={100}
            placeholder={t('app.tournamentNamePlaceholder')}
            aria-label={t('app.tournamentName')}
            className="w-full min-h-11 px-3 py-2 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:border-[var(--accent-500)] focus:ring-2 focus:ring-[var(--accent-ring)] transition-all duration-200"
          />
          <div className="flex items-center gap-4 md:gap-8 flex-wrap">
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="text-sm font-medium text-gray-600 dark:text-gray-400">{t('app.buyIn')}</label>
              <NumberStepper
                value={config.buyIn}
                onChange={(newBuyIn) => {
                  setConfig((prev) => ({
                    ...prev,
                    buyIn: newBuyIn,
                    rebuy: {
                      ...prev.rebuy,
                      rebuyCost: prev.rebuy.rebuyCost === prev.buyIn ? newBuyIn : prev.rebuy.rebuyCost,
                    },
                    addOn: {
                      ...prev.addOn,
                      cost: prev.addOn.cost === prev.buyIn ? newBuyIn : prev.addOn.cost,
                    },
                  }));
                }}
                min={0}
                step={1}
                inputClassName="w-16"
                label={t('app.buyIn')}
              />
              <select
                value={config.currency}
                onChange={(e) => setConfig((prev) => ({ ...prev, currency: e.target.value as Currency }))}
                className="min-h-11 px-2 py-1 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:border-[var(--accent-500)] focus:ring-2 focus:ring-[var(--accent-ring)] transition-all duration-200"
                aria-label={t('setup.currency')}
              >
                {(Object.keys(CURRENCY_SYMBOLS) as Currency[]).map((c) => (
                  <option key={c} value={c}>{CURRENCY_SYMBOLS[c]} {c}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="text-sm font-medium text-gray-600 dark:text-gray-400">{t('app.startingChips')}</label>
              <NumberStepper
                inputId="setup-starting-chips"
                value={config.startingChips}
                onChange={(raw) => {
                  setConfig((prev) => {
                    const newChips = snapSpinnerValue(raw, prev.startingChips, 1000);
                    return {
                      ...prev,
                      startingChips: newChips,
                      rebuy: {
                        ...prev.rebuy,
                        rebuyChips: prev.rebuy.rebuyChips === prev.startingChips ? newChips : prev.rebuy.rebuyChips,
                      },
                      addOn: {
                        ...prev.addOn,
                        chips: prev.addOn.chips === prev.startingChips ? newChips : prev.addOn.chips,
                      },
                    };
                  });
                }}
                min={1}
                step={1000}
                inputClassName="w-24"
                label={t('app.startingChips')}
              />
              <span className="text-gray-600 dark:text-gray-400 text-sm">{t('unit.chips')}</span>
            </div>
          </div>
          {/* League dropdown + import */}
          <div id="setup-league" className="flex items-center gap-2 flex-wrap">
            <label className="text-sm font-medium text-gray-600 dark:text-gray-400">{t('league.assignLeague')}</label>
            <select
              aria-label={t('league.assignLeague')}
              value={config.leagueId ?? ''}
              onChange={(e) => {
                const leagueId = e.target.value || undefined;
                setQuick({ ...quick, league: undefined });
                setConfig((prev) => {
                  if (!leagueId) return { ...prev, leagueId: undefined };
                  const selectedLeague = leagues.find(l => l.id === leagueId);
                  if (selectedLeague?.defaultConfig) {
                    return {
                      ...prev,
                      ...selectedLeague.defaultConfig,
                      players: prev.players,
                      dealerIndex: prev.dealerIndex,
                      tables: prev.tables,
                      leagueId,
                    };
                  }
                  return { ...prev, leagueId };
                });
              }}
              className="max-w-full min-h-11 px-3 py-1.5 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:border-[var(--accent-500)] focus:ring-2 focus:ring-[var(--accent-ring)] transition-all duration-200"
            >
              <option value="">{t('league.noLeague')}</option>
              {leagues.map((l) => (
                <option key={l.id} value={l.id}>{l.name || l.id}</option>
              ))}
            </select>
            <button
              onClick={handleImportLeagueInSetup}
              className="min-h-11 px-2 py-1.5 bg-gray-100/80 dark:bg-gray-800/60 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg text-xs font-medium transition-colors border border-gray-200 dark:border-gray-700/40"
            >
              {t('league.importFile')}
            </button>
          </div>
          {assigned && <button className="desk-btn text-sm max-w-full wrap-anywhere" onClick={() =>
            onConfirm(t('home.saveDefaults'), t('home.confirmDefaults', { name: assigned.name }), t('templates.save'),
              () => { void saveDefaults(assigned); })}>{t('home.saveDefaults')}</button>}
        </div>
      </CollapsibleSection>
    </div>
  );
}
