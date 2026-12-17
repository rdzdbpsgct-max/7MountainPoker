import { useState, useCallback } from 'react';
import type { League, TiebreakerCriterion, Season, RankingAlgorithm } from '../domain/types';
import { saveLeague, createSeason } from '../domain/logic';
import { useTranslation } from '../i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { NumberStepper } from './NumberStepper';

interface Props {
  league: League;
  onClose: () => void;
  onSaved: () => void;
}

const ALL_CRITERIA: TiebreakerCriterion[] = ['avgPlace', 'wins', 'cashes', 'headToHead', 'lastResult'];
const RANKING_ALGORITHMS: RankingAlgorithm[] = ['points', 'elo', 'weightedPoints'];

const POINT_PRESETS: { key: string; entries: number[] }[] = [
  { key: 'standard', entries: [10, 7, 5, 4, 3, 2, 1] },
  { key: 'simple', entries: [5, 3, 1] },
  { key: 'top10', entries: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
];

export function LeagueSettings({ league, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const dialogRef = useDialogA11y(onClose);
  const [criteria, setCriteria] = useState<TiebreakerCriterion[]>(
    () => league.tiebreaker?.criteria ?? ['avgPlace', 'wins'],
  );
  const [seasons, setSeasons] = useState<Season[]>(() => league.seasons ?? []);
  const [activeSeasonId, setActiveSeasonId] = useState<string | undefined>(league.activeSeasonId);
  const [newSeasonName, setNewSeasonName] = useState('');
  const [seasonEditor, setSeasonEditor] = useState<'idle' | 'editing' | 'closed'>('idle');

  const closeSeasonEditor = useCallback(() => {
    setNewSeasonName('');
    setSeasonEditor('closed');
  }, []);

  // Point system
  const [pointEntries, setPointEntries] = useState(
    () => [...league.pointSystem.entries],
  );

  // Ranking algorithm
  const [rankingAlgorithm, setRankingAlgorithm] = useState<RankingAlgorithm>(
    () => league.rankingAlgorithm ?? 'points',
  );
  const [eloStartRating, setEloStartRating] = useState(
    () => league.eloConfig?.startRating ?? 1500,
  );
  const [eloKFactor, setEloKFactor] = useState(
    () => league.eloConfig?.kFactor ?? 32,
  );
  const [decayFactor, setDecayFactor] = useState(
    () => league.weightedPointsConfig?.decayFactor ?? 0.85,
  );
  const [countBestResults, setCountBestResults] = useState(() => league.countBestResults ?? 0);
  const [qualificationSpots, setQualificationSpots] = useState(() => league.qualificationSpots ?? 0);
  const [minParticipation, setMinParticipation] = useState(
    () => league.minParticipation ?? 0,
  );

  const criterionLabel = useCallback((c: TiebreakerCriterion): string => {
    switch (c) {
      case 'avgPlace': return t('league.settings.tbAvgPlace');
      case 'wins': return t('league.settings.tbWins');
      case 'cashes': return t('league.settings.tbCashes');
      case 'headToHead': return t('league.settings.tbH2H');
      case 'lastResult': return t('league.settings.tbLastResult');
    }
  }, [t]);

  const rankingLabel = useCallback((algo: RankingAlgorithm): string => {
    switch (algo) {
      case 'points': return t('league.ranking.points');
      case 'elo': return t('league.ranking.elo');
      case 'weightedPoints': return t('league.ranking.weighted');
    }
  }, [t]);

  const handleMoveCriterion = useCallback((idx: number, direction: 'up' | 'down') => {
    setCriteria((prev) => {
      const copy = [...prev];
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= copy.length) return prev;
      [copy[idx], copy[target]] = [copy[target]!, copy[idx]!];
      return copy;
    });
  }, []);

  const handleToggleCriterion = useCallback((c: TiebreakerCriterion) => {
    setCriteria((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c],
    );
  }, []);

  const handleCreateSeason = useCallback(() => {
    const name = newSeasonName.trim();
    if (!name) return;
    const season = createSeason(name);
    setSeasons((prev) => [...prev, season]);
    if (!activeSeasonId) setActiveSeasonId(season.id);
    closeSeasonEditor();
  }, [newSeasonName, activeSeasonId, closeSeasonEditor]);

  const handleCloseSeason = useCallback((id: string) => {
    setSeasons((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, endDate: new Date().toISOString().split('T')[0] } : s,
      ),
    );
    if (activeSeasonId === id) setActiveSeasonId(undefined);
  }, [activeSeasonId]);

  const handleUpdatePoints = useCallback((place: number, points: number) => {
    setPointEntries((prev) =>
      prev.map((e) => (e.place === place ? { ...e, points } : e)),
    );
  }, []);

  const handlePreset = useCallback((presetEntries: number[]) => {
    setPointEntries(presetEntries.map((pts, i) => ({ place: i + 1, points: pts })));
  }, []);

  const handleAddPlace = useCallback(() => {
    setPointEntries((prev) => {
      const nextPlace = prev.length > 0 ? Math.max(...prev.map((e) => e.place)) + 1 : 1;
      return [...prev, { place: nextPlace, points: 0 }];
    });
  }, []);

  const handleRemovePlace = useCallback((place: number) => {
    setPointEntries((prev) => prev.filter((e) => e.place !== place));
  }, []);

  const handleSave = useCallback(() => {
    const updated: League = {
      ...league,
      pointSystem: { entries: pointEntries },
      tiebreaker: criteria.length > 0 ? { criteria } : undefined,
      seasons: seasons.length > 0 ? seasons : undefined,
      activeSeasonId,
      rankingAlgorithm,
      eloConfig: rankingAlgorithm === 'elo' ? { startRating: eloStartRating, kFactor: eloKFactor } : league.eloConfig,
      weightedPointsConfig: rankingAlgorithm === 'weightedPoints' ? { decayFactor } : league.weightedPointsConfig,
      minParticipation,
      countBestResults: countBestResults > 0 ? countBestResults : undefined,
      qualificationSpots: qualificationSpots > 0 ? qualificationSpots : undefined,
    };
    saveLeague(updated);
    onSaved();
  }, [league, pointEntries, criteria, seasons, activeSeasonId, rankingAlgorithm, eloStartRating, eloKFactor, decayFactor, minParticipation, countBestResults, qualificationSpots, onSaved]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="league-settings-title" className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700/40">
          <h2 id="league-settings-title" className="text-lg font-bold text-gray-900 dark:text-white">{t('league.settings.title')}</h2>
          <button onClick={onClose} className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xl transition-colors" aria-label={t('accessibility.close')}>✕</button>
        </div>

        <div className="p-5 space-y-5">
          {/* Point System */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.standings.pointSystem')}</h3>
            {/* Presets */}
            <div className="flex gap-1.5 mb-3 flex-wrap">
              <span className="basis-full min-[440px]:basis-auto text-xs text-gray-500 dark:text-gray-400 self-center mr-0.5">{t('league.creation.presets')}:</span>
              {POINT_PRESETS.map((p) => {
                const label = p.key === 'simple' ? t('league.preset.simple') : p.key === 'top10' ? t('league.preset.top10') : t('league.preset.standard');
                return (
                  <button
                    key={p.key}
                    onClick={() => handlePreset(p.entries)}
                    className="px-2.5 py-1 text-xs bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg border border-gray-200 dark:border-gray-700/40 transition-colors font-medium"
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="space-y-1.5">
              {pointEntries.map((e) => (
                <div key={e.place} className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 min-[400px]:flex">
                  <span className="text-sm text-gray-500 dark:text-gray-400 min-[400px]:w-16 shrink-0">
                    {t('league.place', { n: e.place })}
                  </span>
                  <NumberStepper
                    label={t('league.place', { n: e.place })}
                    value={e.points}
                    onChange={(v) => handleUpdatePoints(e.place, Math.max(0, v))}
                    min={0}
                    step={1}
                  />
                  <span className="row-start-1 col-start-2 text-center text-gray-500 dark:text-gray-400 text-xs">{t('league.settings.pointsAbbr')}</span>
                  <button
                    onClick={() => handleRemovePlace(e.place)}
                    className="ml-1 text-red-400 hover:text-red-600 dark:hover:text-red-300 text-sm px-1.5 py-0.5 rounded transition-colors"
                    aria-label={t('accessibility.remove')}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={handleAddPlace}
              className="mt-2 px-3 py-1.5 text-xs bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg border border-gray-200 dark:border-gray-700/40 transition-colors"
            >
              + {t('league.creation.addPlace')}
            </button>
          </div>

          {/* Ranking Algorithm */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.ranking.title')}</h3>
            <div className="flex flex-wrap gap-1 bg-gray-100 dark:bg-gray-800/60 rounded-xl p-1">
              {RANKING_ALGORITHMS.map((algo) => (
                <button
                  key={algo}
                  onClick={() => setRankingAlgorithm(algo)}
                  className={`grow px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    rankingAlgorithm === algo
                      ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                  aria-label={rankingLabel(algo)}
                >
                  {rankingLabel(algo)}
                </button>
              ))}
            </div>

            {/* ELO Config */}
            {rankingAlgorithm === 'elo' && (
              <div className="mt-3 space-y-3 bg-gray-50 dark:bg-gray-800/40 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-300">{t('league.ranking.startRating')}</label>
                  <NumberStepper label={t('league.ranking.startRating')} value={eloStartRating} onChange={setEloStartRating} min={1000} max={2000} step={100} />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-300">{t('league.ranking.kFactor')}</label>
                  <NumberStepper label={t('league.ranking.kFactor')} value={eloKFactor} onChange={setEloKFactor} min={8} max={64} step={4} />
                </div>
              </div>
            )}

            {/* Weighted Points Config */}
            {rankingAlgorithm === 'weightedPoints' && (
              <div className="mt-3 space-y-3 bg-gray-50 dark:bg-gray-800/40 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-300">{t('league.ranking.decay')}</label>
                  <NumberStepper label={t('league.ranking.decay')} value={decayFactor} onChange={setDecayFactor} min={0.5} max={1.0} step={0.05} />
                </div>
                <p className="text-2xs text-gray-500 dark:text-gray-400">{t('league.ranking.decayHint')}</p>
              </div>
            )}
          </div>

          {/* Drop results: best N count */}
          <div data-testid="league-best-results">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.ranking.bestResults')}</h3>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <p className="text-xs text-gray-500 dark:text-gray-400 grow basis-36">{t('league.ranking.bestResultsHint')}</p>
              <NumberStepper value={countBestResults} onChange={setCountBestResults} min={0} max={52} step={1} label={t('league.ranking.bestResults')} />
            </div>
          </div>

          {/* Qualification spots */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.ranking.qualification')}</h3>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <p className="text-xs text-gray-500 dark:text-gray-400 grow basis-36">{t('league.ranking.qualificationHint')}</p>
              <NumberStepper value={qualificationSpots} onChange={setQualificationSpots} min={0} max={50} step={1} label={t('league.ranking.qualification')} />
            </div>
          </div>

          {/* Minimum Participation */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.ranking.minParticipation')}</h3>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <p className="text-xs text-gray-500 dark:text-gray-400 grow basis-36">{t('league.ranking.minParticipationHint')}</p>
              <NumberStepper label={t('league.ranking.minParticipation')} value={minParticipation} onChange={setMinParticipation} min={0} max={20} step={1} />
            </div>
          </div>

          {/* Tiebreaker */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.settings.tiebreaker')}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{t('league.settings.tiebreakerHint')}</p>
            <div className="space-y-1">
              {criteria.map((c, idx) => (
                <div key={c} className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800/40 rounded-lg px-3 py-1.5">
                  <span className="text-xs text-gray-500 dark:text-gray-400 w-4">{idx + 1}.</span>
                  <span className="flex-1 text-sm text-gray-900 dark:text-white">{criterionLabel(c)}</span>
                  <button
                    onClick={() => handleMoveCriterion(idx, 'up')}
                    className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xs px-1"
                    disabled={idx === 0}
                    aria-label={t('accessibility.moveUp')}
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => handleMoveCriterion(idx, 'down')}
                    className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xs px-1"
                    disabled={idx === criteria.length - 1}
                    aria-label={t('accessibility.moveDown')}
                  >
                    ▼
                  </button>
                  <button
                    onClick={() => handleToggleCriterion(c)}
                    className="text-red-400 hover:text-red-600 text-xs px-1"
                    aria-label={t('accessibility.remove')}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            {/* Available criteria to add */}
            {ALL_CRITERIA.filter((c) => !criteria.includes(c)).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {ALL_CRITERIA.filter((c) => !criteria.includes(c)).map((c) => (
                  <button
                    key={c}
                    onClick={() => handleToggleCriterion(c)}
                    className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                  >
                    + {criterionLabel(c)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Seasons */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{t('league.settings.seasons')}</h3>
            {seasons.length > 0 ? (
              <div className="space-y-1">
                {seasons.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-2 bg-gray-50 dark:bg-gray-800/40 rounded-lg px-3 py-1.5">
                    <label className="flex min-h-11 min-w-11 grow basis-36 items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="activeSeason"
                        checked={activeSeasonId === s.id}
                        onChange={() => setActiveSeasonId(s.id)}
                        style={{ accentColor: 'var(--accent-600)' }}
                      />
                      <span className="min-w-0 text-sm text-gray-900 dark:text-white">
                        <span className="block wrap-anywhere">{s.name}</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {s.startDate}{s.endDate ? ` — ${s.endDate}` : ''}
                        </span>
                      </span>
                    </label>
                    {activeSeasonId === s.id && (
                      <span className="text-2xs px-1.5 py-0.5 rounded-full text-white font-medium" style={{ backgroundColor: 'var(--accent-700)' }}>
                        {t('league.settings.active')}
                      </span>
                    )}
                    {!s.endDate && (
                      <button
                        onClick={() => handleCloseSeason(s.id)}
                        className="text-xs text-gray-500 dark:text-gray-400 hover:text-red-500 transition-colors"
                      >
                        {t('league.settings.closeSeason')}
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={() => setActiveSeasonId(undefined)}
                  className={`text-xs px-2 py-1 rounded transition-colors ${!activeSeasonId ? 'text-gray-900 dark:text-white font-medium' : 'text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}
                >
                  {t('league.settings.noSeason')}
                </button>
              </div>
            ) : (
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('league.settings.noSeasons')}</p>
            )}

            {seasonEditor === 'editing' ? (
              <div className="flex flex-wrap items-center gap-2 mt-2" onKeyDown={e => {
                if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  closeSeasonEditor();
                }
              }}>
                <input
                  type="text"
                  value={newSeasonName}
                  onChange={(e) => setNewSeasonName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleCreateSeason();
                    }
                  }}
                  placeholder={t('league.settings.seasonNamePlaceholder')}
                  className="flex-1 min-w-0 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:outline-none"
                  autoFocus
                />
                <button onClick={handleCreateSeason} className="text-sm px-2 py-1" style={{ color: 'var(--accent-text)' }} aria-label={t('accessibility.confirm')}>✓</button>
                <button onClick={closeSeasonEditor} className="text-sm text-gray-500 dark:text-gray-400 px-2 py-1" aria-label={t('accessibility.cancel')}>✕</button>
              </div>
            ) : (
              <button
                autoFocus={seasonEditor === 'closed'}
                onClick={() => setSeasonEditor('editing')}
                className="mt-2 text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                + {t('league.settings.addSeason')}
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 px-5 py-4 border-t border-gray-200 dark:border-gray-700/40">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 text-sm transition-colors">
            {t('league.view.cancel')}
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-white rounded-lg text-sm font-medium shadow-md transition-all duration-200 active:scale-[0.97]"
            style={{ background: 'linear-gradient(to bottom, var(--accent-700), var(--accent-800))' }}
          >
            {t('league.settings.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
