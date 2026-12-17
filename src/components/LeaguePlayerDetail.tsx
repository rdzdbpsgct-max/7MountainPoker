import { TableScroller } from './TableScroller';
import { CareerProfile } from './CareerProfile';
import { SeasonComparison } from './SeasonComparison';
import { useMemo, useState } from 'react';
import type { GameDay, League } from '../domain/types';
import type { LeaguePlayerStats } from '../domain/league';
import { gameDayDate, defaultSeasonPair, computeLeaguePlayerStats, computePlayerBadges, computeRivalries } from '../domain/logic';
import { useTranslation } from '../i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface Props {
  league: League;
  playerName: string;
  gameDays: GameDay[];
  allDays?: GameDay[] | undefined;
  onClose: () => void;
}

export function LeaguePlayerDetail({ league, playerName, gameDays: selected, allDays, onClose }: Props) {
  const [across, setAcross] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [pair, setPair] = useState(() => defaultSeasonPair(league));
  const gameDays = across && allDays ? allDays : selected;
  const { t, language } = useTranslation();
  const dialogRef = useDialogA11y(onClose);

  function showComparison(enabled: boolean) {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
    setComparing(enabled);
  }

  const stats: LeaguePlayerStats = useMemo(
    () => computeLeaguePlayerStats(playerName, gameDays),
    [playerName, gameDays],
  );

  const badges = useMemo(() => computePlayerBadges(playerName, gameDays), [playerName, gameDays]);
  const rivalries = useMemo(() => computeRivalries(playerName, gameDays), [playerName, gameDays]);

  const totalGames = stats.pointsHistory.length;
  const totalPoints = totalGames > 0 ? stats.pointsHistory[totalGames - 1]!.cumulative : 0;

  // Sort head-to-head by most games played together
  const headToHeadSorted = useMemo(() => {
    return Object.entries(stats.headToHead)
      .map(([name, record]) => ({ name, ...record, total: record.wins + record.losses }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [stats.headToHead]);

  // Sort place distribution by place
  const placeDistSorted = useMemo(() => {
    return Object.entries(stats.placeDistribution)
      .map(([place, count]) => ({ place: parseInt(place, 10), count }))
      .sort((a, b) => a.place - b.place);
  }, [stats.placeDistribution]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="player-detail-title" className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700/40 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-scale-in">
        {/* Header */}
        <div className="px-3 sm:px-5 pt-4 pb-3 border-b border-gray-200 dark:border-gray-800/50 flex items-center justify-between">
          <div className="min-w-0">
            <h2 id="player-detail-title" className="text-lg break-all font-bold text-gray-900 dark:text-white">
              {playerName}
            </h2>
            {!comparing && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {totalGames} {t('league.playerDetail.gameDays')} · {totalPoints ?? '—'} {t('league.standings.points')}
            </p>}
          </div>
          <button
            onClick={onClose}
            aria-label={t('common.close')} className="min-h-11 min-w-11 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xl transition-colors"
          >
            ✕
          </button>
        </div>

        {pair && (
          <div className="grid grid-cols-[auto_1fr] gap-1 px-3 sm:px-5 pt-3 text-sm">
            <button type="button" className="desk-btn" aria-pressed={!comparing} onClick={() => showComparison(false)}>
              {t('comparison.profile')}
            </button>
            <button type="button" className="desk-btn" aria-pressed={comparing} onClick={() => showComparison(true)}>
              {t('comparison.title')}
            </button>
          </div>
        )}
        {comparing && pair && (
          <SeasonComparison league={league} days={allDays ?? selected} name={playerName} pair={pair} onChange={setPair} />
        )}
        <div hidden={comparing} className="px-3 sm:px-5 py-4 space-y-4">
          {allDays && <label className="flex items-center min-h-11 gap-2 text-sm text-gray-900 dark:text-gray-100">
            <input type="checkbox" checked={across} onChange={e => setAcross(e.target.checked)} />
            {t('career.all')}
          </label>}
          <CareerProfile days={gameDays} name={playerName} key={String(across)} />
          {/* Badges */}
          {badges.length > 0 && (
            <div data-testid="player-badges">
              <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
                {t('league.badges.title')}
              </h3>
              <ul className="flex flex-wrap gap-2">
                {badges.map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/40 text-sm"
                    title={t(`league.badges.${b.id}Desc` as Parameters<typeof t>[0], { n: b.value })}
                  >
                    <span aria-hidden="true">{b.icon}</span>
                    <span className="font-medium text-gray-800 dark:text-gray-100">{t(`league.badges.${b.id}` as Parameters<typeof t>[0])}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">×{b.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Rivalries */}
          {(rivalries.nemesis || rivalries.favoriteVictim) && (
            <div className="grid grid-cols-2 gap-2" data-testid="player-rivals">
              {rivalries.nemesis && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-800/30">
                  <div className="text-xs text-red-700 dark:text-red-300">😈 {t('league.badges.nemesis')}</div>
                  <div className="font-semibold text-gray-900 dark:text-white truncate">{rivalries.nemesis.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{t('league.badges.nemesisDesc', { n: rivalries.nemesis.count })}</div>
                </div>
              )}
              {rivalries.favoriteVictim && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/15 border border-emerald-200 dark:border-emerald-800/30">
                  <div className="text-xs text-emerald-700 dark:text-emerald-300">🎯 {t('league.badges.victim')}</div>
                  <div className="font-semibold text-gray-900 dark:text-white truncate">{rivalries.favoriteVictim.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{t('league.badges.victimDesc', { n: rivalries.favoriteVictim.count })}</div>
                </div>
              )}
            </div>
          )}

          {/* Place Distribution */}
          {placeDistSorted.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
                {t('league.playerDetail.placeDistribution')}
              </h3>
              <div className="bg-white/80 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/40 rounded-xl overflow-hidden">
                {placeDistSorted.map(({ place, count }) => {
                  const pct = totalGames > 0 ? (count / totalGames) * 100 : 0;
                  return (
                    <div key={place} className="flex items-center px-3 py-1.5 border-b border-gray-100 dark:border-gray-800/30 last:border-b-0">
                      <span className="text-sm font-medium text-gray-500 dark:text-gray-400 w-12">
                        {place === 1 ? '🏆' : place === 2 ? '🥈' : place === 3 ? '🥉' : `${place}.`}
                      </span>
                      <div className="flex-1 mx-2">
                        <div className="h-4 bg-gray-100 dark:bg-gray-700/40 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: place <= 3 ? 'var(--accent-500)' : 'rgb(156, 163, 175)',
                            }}
                          />
                        </div>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white w-8 text-right">{count}×</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Points History */}
          {stats.pointsHistory.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
                {t('league.playerDetail.pointsHistory')}
              </h3>
              <TableScroller className="bg-white/80 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/40 rounded-xl">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700/40">
                      <th className="text-left px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.playerDetail.date')}</th>
                      <th className="text-right px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.standings.points')}</th>
                      <th className="text-right px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.playerDetail.cumulative')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.pointsHistory.map((ph) => (
                      <tr key={ph.gameDayId} className="border-b border-gray-100 dark:border-gray-800/30 last:border-b-0">
                        <td className="px-3 py-1.5 text-gray-600 dark:text-gray-300">{gameDayDate(ph.date, language) ?? '—'}</td>
                        <td className="px-3 py-1.5 text-right font-medium" style={{ color: 'var(--accent-text)' }}>{ph.points ?? '—'}</td>
                        <td className="px-3 py-1.5 text-right font-bold text-gray-900 dark:text-white">{ph.cumulative ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroller>
            </div>
          )}

          {/* Head-to-Head */}
          {headToHeadSorted.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
                {t('league.playerDetail.headToHead')}
              </h3>
              <TableScroller className="bg-white/80 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/40 rounded-xl">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700/40">
                      <th className="text-left px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.playerDetail.opponent')}</th>
                      <th className="text-right px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.playerDetail.winsShort')}</th>
                      <th className="text-right px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.playerDetail.lossesShort')}</th>
                      <th className="text-right px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">{t('league.playerDetail.record')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {headToHeadSorted.map((h) => (
                      <tr key={h.name} className="border-b border-gray-100 dark:border-gray-800/30 last:border-b-0">
                        <td className="px-3 py-1.5 text-gray-900 dark:text-white font-medium">{h.name}</td>
                        <td className="px-3 py-1.5 text-right text-green-600 dark:text-green-400">{h.wins}</td>
                        <td className="px-3 py-1.5 text-right text-red-600 dark:text-red-400">{h.losses}</td>
                        <td className="px-3 py-1.5 text-right font-medium text-gray-600 dark:text-gray-300">
                          {h.wins > h.losses ? (
                            <span className="text-green-600 dark:text-green-400">+{h.wins - h.losses}</span>
                          ) : h.wins < h.losses ? (
                            <span className="text-red-600 dark:text-red-400">{h.wins - h.losses}</span>
                          ) : (
                            <span className="text-gray-500 dark:text-gray-400">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroller>
            </div>
          )}
        </div>

        {/* Close button */}
        <div className="px-5 pb-5">
          <button
            onClick={onClose}
            className="w-full px-6 py-3 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-xl text-base font-medium transition-all duration-200 border border-gray-200 dark:border-gray-600/30"
          >
            {t('shared.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
