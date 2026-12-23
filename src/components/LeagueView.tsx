import { usePlayerProfiles } from '../hooks/usePlayerProfiles';
import { useState, useCallback, useMemo, lazy, Suspense } from 'react';
import type { League, ExtendedLeagueStanding, LeagueCorrection, GameDay, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS, parseCurrency } from '../domain/types';
import { StatsCurrency } from './StatsCurrency';
import { showToast } from '../domain/toast';
import {
  localDate,
  loadLeagues,
  saveLeague,
  deleteLeague,
  loadGameDaysForLeague,
  loadGameDaysForSeason,
  computeExtendedStandings,
  getActiveSeason,
  seasonLabel,
  computeHeadToHeadMatrix,
  getLeaguePlayerNames,
} from '../domain/logic';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useTranslation } from '../i18n';
import { LoadingFallback } from './LoadingFallback';
import { SectionErrorBoundary } from './ErrorBoundary';
import { LeagueCreationModal } from './LeagueCreationModal';

const RecordBook = lazy(() => import('./RecordBook').then(m => ({ default: m.RecordBook })));
const Championship = lazy(() => import('./Championship').then(m => ({ default: m.Championship })));
const LeagueStandingsTable = lazy(() => import('./LeagueStandingsTable').then((m) => ({ default: m.LeagueStandingsTable })));
const LeagueGameDays = lazy(() => import('./LeagueGameDays').then((m) => ({ default: m.LeagueGameDays })));
const LeagueFinances = lazy(() => import('./LeagueFinances').then((m) => ({ default: m.LeagueFinances })));
const HeadToHeadMatrix = lazy(() => import('./HeadToHeadMatrix').then((m) => ({ default: m.HeadToHeadMatrix })));
const GameDayEditor = lazy(() => import('./GameDayEditor').then((m) => ({ default: m.GameDayEditor })));
const LeagueSettings = lazy(() => import('./LeagueSettings').then((m) => ({ default: m.LeagueSettings })));
const LeagueCharts = lazy(() => import('./LeagueCharts').then((m) => ({ default: m.LeagueCharts })));

type Tab = 'standings' | 'gameDays' | 'finances' | 'h2h' | 'charts';

interface Props {
  onStartTournament: (leagueId: string, options?: { finalDraft?: import('../domain/types').TournamentConfig | undefined; quickStart?: boolean | undefined; playerNames?: string[] | undefined }) => void;
}

export function LeagueView({ onStartTournament }: Props) {
  const { t } = useTranslation();
  const [leagues, setLeagues] = useState<League[]>(() => loadLeagues());
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(() => {
    const list = loadLeagues();
    return list.length > 0 ? list[0]!.id : null;
  });
  const [activeTab, setActiveTab] = useState<Tab>('standings');
  const [showCreationModal, setShowCreationModal] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  // Phase 2 state
  const [showGameDayEditor, setShowGameDayEditor] = useState(false);
  const [editingGameDay, setEditingGameDay] = useState<GameDay | undefined>(undefined);
  const [showSettings, setShowSettings] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const correctionRef = useDialogA11y(() => setShowCorrectionModal(false), { open: showCorrectionModal });
  const [correctionPlayer, setCorrectionPlayer] = useState('');
  const [correctionPoints, setCorrectionPoints] = useState(0);
  const [correctionReason, setCorrectionReason] = useState('');
  // Default to the active season of the selected league (the "current year" table)
  const [seasonFilter, setSeasonFilter] = useState<string | 'all'>(() => {
    const league = leagues.find((l) => l.id === selectedLeagueId);
    return (league && getActiveSeason(league)?.id) ?? 'all';
  });

  /** Select a league and reset the season filter to its active season */
  const selectLeague = useCallback((id: string | null, list: League[]) => {
    setSelectedLeagueId(id);
    const league = list.find((l) => l.id === id);
    setSeasonFilter((league && getActiveSeason(league)?.id) ?? 'all');
  }, []);

  const selectedLeague = useMemo(
    () => leagues.find((l) => l.id === selectedLeagueId) ?? null,
    [leagues, selectedLeagueId],
  );

  const profiles = usePlayerProfiles();
  const originalDays = useMemo(() => {
    void refreshKey;
    if (!selectedLeagueId) return [];
    if (seasonFilter !== 'all') {
      return loadGameDaysForSeason(selectedLeagueId, seasonFilter);
    }
    return loadGameDaysForLeague(selectedLeagueId);
  }, [selectedLeagueId, refreshKey, seasonFilter]);

  const gameDays = useMemo(() => profiles.days(originalDays), [profiles, originalDays]);
  const allDays = useMemo(() => !selectedLeagueId || seasonFilter === 'all'
    ? gameDays : profiles.days(loadGameDaysForLeague(selectedLeagueId)), [selectedLeagueId, seasonFilter, gameDays, profiles]);
  const [chosenCurrency, setChosenCurrency] = useState<Currency>();
  const currencies = useMemo(() => [...new Set(gameDays.map(day => parseCurrency(day.currency)))], [gameDays]);
  const currency = chosenCurrency && currencies.includes(chosenCurrency) ? chosenCurrency : currencies[0] ?? 'EUR';
  const currencySymbol = CURRENCY_SYMBOLS[currency];
  const financeDays = useMemo(() => gameDays.filter(day => parseCurrency(day.currency) === currency), [gameDays, currency]);

  const standings: ExtendedLeagueStanding[] = useMemo(() => {
    if (!selectedLeague) return [];
    return computeExtendedStandings(profiles.league(selectedLeague), gameDays, { financeCurrency: currency });
  }, [selectedLeague, gameDays, currency, profiles]);

  const activeSeason = useMemo(
    () => selectedLeague ? getActiveSeason(selectedLeague) : undefined,
    [selectedLeague],
  );

  const refreshData = useCallback(() => {
    setLeagues(loadLeagues());
    setRefreshKey((k) => k + 1);
  }, []);

  const handleCreateLeague = useCallback((league: League) => {
    saveLeague(league);
    const updated = loadLeagues();
    setLeagues(updated);
    selectLeague(league.id, updated);
    setShowCreationModal(false);
  }, [selectLeague]);

  const handleDeleteLeague = useCallback((id: string) => {
    deleteLeague(id);
    const updated = loadLeagues();
    setLeagues(updated);
    if (selectedLeagueId === id) {
      selectLeague(updated.length > 0 ? updated[0]!.id : null, updated);
    }
    setConfirmDeleteId(null);
    showToast(t('toast.leagueDeleted'));
  }, [selectedLeagueId, selectLeague, t]);

  const handleRenameLeague = useCallback((id: string) => {
    if (!editNameValue.trim()) return;
    const league = leagues.find((l) => l.id === id);
    if (!league) return;
    saveLeague({ ...league, name: editNameValue.trim() });
    setLeagues(loadLeagues());
    setEditingName(null);
  }, [editNameValue, leagues]);

  const handleUpdatePointSystem = useCallback((leagueId: string, place: number, points: number) => {
    const league = leagues.find((l) => l.id === leagueId);
    if (!league) return;
    const entries = league.pointSystem.entries.map((e) =>
      e.place === place ? { ...e, points } : e,
    );
    saveLeague({ ...league, pointSystem: { entries } });
    setLeagues(loadLeagues());
  }, [leagues]);

  const handleStartGameDay = useCallback(() => {
    if (!selectedLeagueId || !selectedLeague) return;
    const playerNames = getLeaguePlayerNames(selectedLeagueId);
    onStartTournament(selectedLeagueId, { playerNames: playerNames.length > 0 ? playerNames : undefined });
  }, [selectedLeagueId, selectedLeague, onStartTournament]);

  const handleQuickStartGameDay = useCallback(() => {
    if (!selectedLeagueId || !selectedLeague) return;
    const playerNames = getLeaguePlayerNames(selectedLeagueId);
    onStartTournament(selectedLeagueId, { quickStart: true, playerNames: playerNames.length > 0 ? playerNames : undefined });
  }, [selectedLeagueId, selectedLeague, onStartTournament]);

  // Corrections (Step 17)
  const handleAddCorrection = useCallback(() => {
    if (!selectedLeague || !correctionPlayer.trim()) return;
    const correction: LeagueCorrection = {
      id: `corr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerName: correctionPlayer.trim(),
      points: correctionPoints,
      reason: correctionReason.trim() || t('league.correction.manual'),
      date: localDate(),
    };
    const updated: League = {
      ...selectedLeague,
      corrections: [...(selectedLeague.corrections ?? []), correction],
    };
    saveLeague(updated);
    setLeagues(loadLeagues());
    setCorrectionPlayer('');
    setCorrectionPoints(0);
    setCorrectionReason('');
    setShowCorrectionModal(false);
  }, [selectedLeague, correctionPlayer, correctionPoints, correctionReason, t]);

  const h2hMatrix = useMemo(
    () => computeHeadToHeadMatrix(gameDays),
    [gameDays],
  );

  const tabs: { key: Tab; label: string }[] = [
    { key: 'standings', label: t('league.tabs.standings') },
    { key: 'gameDays', label: t('league.tabs.gameDays') },
    { key: 'finances', label: t('league.tabs.finances') },
    { key: 'h2h', label: t('league.tabs.h2h') },
    { key: 'charts', label: t('league.tabs.charts') },
  ];

  return (
    <div className="flex-1 min-w-0 overflow-y-auto wrap-anywhere">
      <h1 className="sr-only">{t('league.pageTitle')}</h1>
      <div className="max-w-5xl mx-auto p-4 space-y-4">
        {/* League Selector */}
        <div className="bg-white/80 dark:bg-gray-800/40 backdrop-blur-sm rounded-2xl border border-gray-200 dark:border-gray-700/40 shadow-lg shadow-gray-300/30 dark:shadow-black/20 p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex flex-wrap items-center gap-3 grow min-w-0 max-w-full [&>select]:max-w-full">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">{t('league.view.title')}</h2>
              {leagues.length > 0 && (
                <select
                  value={selectedLeagueId ?? ''}
                  onChange={(e) => selectLeague(e.target.value || null, leagues)}
                  aria-label={t('league.view.title')}
                  className="bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:outline-none min-w-0"
                >
                  {leagues.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              )}
              {/* Season Filter */}
              {selectedLeague?.seasons && selectedLeague.seasons.length > 0 && (
                <select
                  value={seasonFilter}
                  onChange={(e) => setSeasonFilter(e.target.value)}
                  aria-label={t('league.settings.allSeasons')}
                  className="bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-2 py-1.5 text-xs text-gray-700 dark:text-gray-300 focus:ring-2 focus:outline-none"
                >
                  <option value="all">{t('league.settings.allSeasons')}</option>
                  {selectedLeague.seasons.map((s) => (
                    <option key={s.id} value={s.id}>{seasonLabel(selectedLeague.seasons!, s.id)}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              {selectedLeague && (
                <>
                  <button
                    onClick={handleStartGameDay}
                    className="px-3 py-1.5 text-white rounded-lg text-sm font-medium transition-all duration-200 shadow-md active:scale-[0.97]"
                    style={{ background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))' }}
                  >
                    {t('league.gameDays.startNew')}
                  </button>
                  <button
                    onClick={handleQuickStartGameDay}
                    className="px-3 py-1.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-lg text-sm font-medium transition-all duration-200 border border-emerald-300 dark:border-emerald-700/50 active:scale-[0.97]"
                    title={t('league.gameDays.quickStartHint')}
                  >
                    ⚡ {t('league.gameDays.quickStart')}
                  </button>
                  <button
                    onClick={() => {
                      setEditingGameDay(undefined);
                      setShowGameDayEditor(true);
                    }}
                    className="px-3 py-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-xs transition-colors"
                    title={t('league.editor.manual')}
                    aria-label={t('league.editor.manual')}
                  >
                    📝
                  </button>
                  <button
                    onClick={() => setShowSettings(true)}
                    className="px-3 py-2 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm transition-colors"
                    title={t('league.settings.title')}
                    aria-label={t('league.settings.title')}
                  >
                    ⚙️
                  </button>
                  {editingName === selectedLeague.id ? (
                    <div className="flex flex-wrap items-center gap-1 max-w-full">
                      <input
                        type="text"
                        value={editNameValue}
                        onChange={(e) => setEditNameValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleRenameLeague(selectedLeague.id); if (e.key === 'Escape') setEditingName(null); }}
                        className="bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-2 py-1 text-sm w-32 focus:ring-2 focus:outline-none"
                        aria-label={t('league.editName')}
                        autoFocus
                      />
                      <button onClick={() => handleRenameLeague(selectedLeague.id)} className="text-xs px-3 py-1.5 rounded" style={{ color: 'var(--accent-text)' }} aria-label={t('accessibility.confirm')}>✓</button>
                      <button onClick={() => setEditingName(null)} className="text-xs text-gray-500 dark:text-gray-400 px-3 py-1.5 rounded" aria-label={t('accessibility.cancel')}>✗</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setEditingName(selectedLeague.id); setEditNameValue(selectedLeague.name); }}
                      className="px-3 py-2 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm transition-colors"
                      title={t('league.view.editName')}
                      aria-label={t('league.view.editName')}
                    >
                      ✏️
                    </button>
                  )}
                  {confirmDeleteId === selectedLeague.id ? (
                    <div className="flex flex-wrap items-center gap-1 max-w-full">
                      <button onClick={() => handleDeleteLeague(selectedLeague.id)} className="text-xs px-3 py-1.5 text-red-600 dark:text-red-400 font-medium">{t('league.view.confirmDelete')}</button>
                      <button onClick={() => setConfirmDeleteId(null)} className="text-xs px-3 py-1.5 text-gray-500 dark:text-gray-400">{t('league.view.cancel')}</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(selectedLeague.id)}
                      className="px-3 py-2 text-gray-500 dark:text-gray-400 hover:text-red-500 text-sm transition-colors"
                      title={t('league.view.deleteLeague')}
                      aria-label={t('accessibility.delete')}
                    >
                      🗑️
                    </button>
                  )}
                </>
              )}
              <button
                onClick={() => setShowCreationModal(true)}
                className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium transition-all duration-200 border border-gray-200 dark:border-gray-600/30"
              >
                + {t('league.view.createLeague')}
              </button>
            </div>
          </div>
          {/* Active Season Badge */}
          {activeSeason && seasonFilter === 'all' && (
            <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {t('league.settings.activeSeason')}: <span className="font-medium text-gray-700 dark:text-gray-300">{activeSeason.name}</span>
            </div>
          )}
        </div>

        {/* No leagues state */}
        {!selectedLeague && leagues.length === 0 && (
          <div className="bg-white/80 dark:bg-gray-800/40 backdrop-blur-sm rounded-2xl border border-gray-200 dark:border-gray-700/40 shadow-lg p-8 text-center">
            <p className="text-gray-500 dark:text-gray-400 text-lg mb-4">{t('league.view.noLeagues')}</p>
            <button
              onClick={() => setShowCreationModal(true)}
              className="px-4 py-2 text-white rounded-lg font-medium shadow-md"
              style={{ background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))' }}
            >
              {t('league.view.createFirst')}
            </button>
          </div>
        )}

        {/* League Content */}
        {selectedLeague && (
          <>
            {/* Tab Navigation */}
            <div className="flex flex-wrap gap-1 bg-gray-100 dark:bg-gray-800/60 rounded-xl p-1">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`grow px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    activeTab === tab.key
                      ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {currencies.length > 1 && (activeTab === 'standings' || activeTab === 'finances' || activeTab === 'charts') && (
              <div className="space-y-1">
                <StatsCurrency options={currencies} currency={currency} onChange={setChosenCurrency} />
                <p className="text-xs text-gray-600 dark:text-gray-300">{t('comparison.money')}</p>
              </div>
            )}

            {/* Dashboard Stats */}
            {standings.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: t('league.stats.players'), value: standings.length },
                  { label: t('league.stats.gameDays'), value: gameDays.length },
                  { label: t('league.stats.leader'), value: standings[0]?.name ?? '-' },
                  { label: t('league.stats.avgPoints'), value: standings.length > 0 ? Math.round(standings.reduce((s, st) => s + st.points, 0) / standings.length) : 0 },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-white/80 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700/40 rounded-xl px-3 py-2 text-center">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{value}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Tab Content */}
            <Suspense fallback={<LoadingFallback />}>
              {activeTab === 'standings' && (
                <>
                {gameDays.length > 0 && <Championship key={selectedLeague.id + ':' + seasonFilter}
                  league={profiles.league(selectedLeague)} days={gameDays} all={allDays}
                  onDraft={finalDraft => onStartTournament(selectedLeague.id, { finalDraft })} />}
                {(gameDays.length > 0 || seasonFilter !== 'all') && (
                  <RecordBook key={selectedLeague.id + ':' + seasonFilter + ':records'} days={gameDays}
                    all={seasonFilter === 'all' ? undefined : allDays} />
                )}
                <LeagueStandingsTable
                  allDays={seasonFilter === 'all' ? undefined : allDays}
                  league={profiles.league(selectedLeague)}
                  standings={standings}
                  gameDays={gameDays}
                  onUpdatePointSystem={handleUpdatePointSystem}
                  onAddCorrection={() => setShowCorrectionModal(true)}
                  currencySymbol={currencySymbol}
                />
                </>
              )}
              {activeTab === 'gameDays' && (
                <LeagueGameDays
                  gameDays={originalDays}
                  onStartGameDay={handleStartGameDay}
                  onRefresh={refreshData}
                  onManualEntry={() => {
                    setEditingGameDay(undefined);
                    setShowGameDayEditor(true);
                  }}
                  onEditGameDay={(gameDay) => {
                    setEditingGameDay(gameDay);
                    setShowGameDayEditor(true);
                  }}
                />
              )}
              {activeTab === 'finances' && (
                <LeagueFinances
                  gameDays={financeDays}
                  standings={standings}
                  currencySymbol={currencySymbol}
                />
              )}
              {activeTab === 'h2h' && (
                <HeadToHeadMatrix matrix={h2hMatrix} />
              )}
              {activeTab === 'charts' && (
                <LeagueCharts
                  currency={currency}
                  standings={standings}
                  gameDays={gameDays}
                  currencySymbol={currencySymbol}
                />
              )}
            </Suspense>
          </>
        )}
      </div>

      {/* League Creation Modal */}
      {showCreationModal && (
        <LeagueCreationModal
          onClose={() => setShowCreationModal(false)}
          onCreate={handleCreateLeague}
        />
      )}

      {/* Game Day Editor Modal */}
      {showGameDayEditor && selectedLeague && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <GameDayEditor
            league={selectedLeague}
            editingGameDay={editingGameDay}
            onClose={() => {
              setShowGameDayEditor(false);
              setEditingGameDay(undefined);
            }}
            onSaved={() => {
              setShowGameDayEditor(false);
              setEditingGameDay(undefined);
              refreshData();
            }}
            currency={editingGameDay ? parseCurrency(editingGameDay.currency) : currency}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* League Settings Modal */}
      {showSettings && selectedLeague && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <LeagueSettings
            league={selectedLeague}
            onClose={() => setShowSettings(false)}
            onSaved={() => { setShowSettings(false); refreshData(); }}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Correction Modal (Step 17) */}
      {showCorrectionModal && selectedLeague && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div ref={correctionRef} role="dialog" aria-modal="true" aria-labelledby="league-correction-title" className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm animate-scale-in p-5 space-y-4">
            <h3 id="league-correction-title" className="text-lg font-bold text-gray-900 dark:text-white">{t('league.correction.title')}</h3>

            <div>
              <label htmlFor="correction-player" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('league.correction.player')}</label>
              <select
                id="correction-player"
                value={correctionPlayer}
                onChange={(e) => setCorrectionPlayer(e.target.value)}
                className="w-full bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:outline-none"
              >
                <option value="">{t('league.correction.selectPlayer')}</option>
                {standings.map((s) => (
                  <option key={s.name} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="correction-points" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('league.correction.points')}</label>
              <input
                type="number"
                id="correction-points"
                value={correctionPoints}
                onChange={(e) => setCorrectionPoints(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:outline-none"
                placeholder={t('league.correction.pointsPlaceholder')}
              />
              <p className="text-2xs text-gray-500 dark:text-gray-400 mt-0.5">{t('league.correction.hint')}</p>
            </div>

            <div>
              <label htmlFor="correction-reason" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('league.correction.reason')}</label>
              <input
                type="text"
                id="correction-reason"
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                className="w-full bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:outline-none"
                placeholder={t('league.correction.reasonPlaceholder')}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setShowCorrectionModal(false)} className="px-4 py-2 text-gray-600 dark:text-gray-400 text-sm">{t('league.view.cancel')}</button>
              <button
                onClick={handleAddCorrection}
                disabled={!correctionPlayer.trim() || correctionPoints === 0}
                className="px-4 py-2 text-white rounded-lg text-sm font-medium shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))' }}
              >
                {t('league.correction.add')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
