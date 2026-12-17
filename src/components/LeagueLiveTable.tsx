import { TableScroller } from './TableScroller';
import { createPortal } from 'react-dom';
import type { ExtendedLeagueStanding } from '../domain/types';
import { useTranslation } from '../i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { RankChangeBadge } from './RankChangeBadge';

interface Props {
  onClose: () => void;
  /** League name (incl. active season) */
  leagueName: string;
  /** Standings incl. live fields of the running tournament */
  standings: ExtendedLeagueStanding[];
  /** True while the running tournament is counted provisionally */
  isLive: boolean;
}

/**
 * Live league table during a running league tournament.
 * Eliminated players count with their final place, players still in with their
 * guaranteed minimum place.
 */
export function LeagueLiveTable({ onClose, leagueName, standings, isLive }: Props) {
  const { t } = useTranslation();
  const dialogRef = useDialogA11y(onClose);

  const content = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('leagueLive.title')}
        className="relative z-10 w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700/40 shadow-2xl animate-scale-in"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-gray-700/40 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-t-2xl">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              🏆 {t('leagueLive.title')}
              {isLive && (
                <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase bg-red-600 text-white">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  {t('leagueLive.liveBadge')}
                </span>
              )}
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{leagueName}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label={t('leagueLive.close')}
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isLive && (
            <p className="text-xs text-gray-500 dark:text-gray-400">{t('leagueLive.hint')}</p>
          )}

          <TableScroller className="rounded-xl border border-gray-200 dark:border-gray-700/40">
            <table className="w-full min-w-96 text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 text-xs">
                  <th className="px-3 py-2 text-left w-10">#</th>
                  {isLive && <th className="px-1 py-2 text-center w-10"><span className="sr-only">{t('leagueLive.change')}</span></th>}
                  <th className="px-3 py-2 text-left">{t('display.leagueName')}</th>
                  {isLive && <th className="px-3 py-2 text-left">{t('leagueLive.today')}</th>}
                  <th className="px-3 py-2 text-right">{t('display.leaguePoints')}</th>
                  <th className="px-3 py-2 text-right">{t('display.leagueGames')}</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s) => (
                  <tr
                    key={s.name}
                    className={`border-t border-gray-100 dark:border-gray-800 ${
                      s.meetsMinParticipation === false ? 'opacity-50' : ''
                    } ${s.liveStatus === 'active' ? 'bg-[color-mix(in_srgb,var(--accent-500)_6%,transparent)]' : ''}`}
                  >
                    <td className="px-3 py-2 font-semibold text-gray-700 dark:text-gray-300">{s.rank}.</td>
                    {isLive && <td className="px-1 py-2 text-center"><RankChangeBadge change={s.rankChange} /></td>}
                    <td className="px-3 py-2 font-medium text-gray-900 dark:text-gray-100">
                      {s.name}
                      {s.qualified && (
                        <span className="ml-1.5 px-1.5 rounded-md text-2xs font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300" aria-label={t('league.ranking.qualifiedBadge')}>Q</span>
                      )}
                    </td>
                    {isLive && (
                      <td className="px-3 py-2 text-xs whitespace-nowrap">
                        {s.liveStatus === 'active' && (
                          <span className="font-semibold" style={{ color: 'var(--accent-500)' }}>
                            ● {t('leagueLive.inPlay')}
                          </span>
                        )}
                        {s.liveStatus === 'eliminated' && s.livePlace !== undefined && (
                          <span className="text-gray-500 dark:text-gray-400">{t('leagueLive.place', { place: s.livePlace })}</span>
                        )}
                        {s.livePoints !== undefined && s.livePoints > 0 && (
                          <span className="ml-1 text-gray-500 dark:text-gray-400">
                            {s.liveStatus === 'active' ? t('leagueLive.atLeast', { n: s.livePoints }) : `+${s.livePoints}`}
                          </span>
                        )}
                        {s.liveStatus === undefined && <span className="text-gray-500 dark:text-gray-400">—</span>}
                      </td>
                    )}
                    <td className="px-3 py-2 text-right font-bold" style={{ color: 'var(--accent-500)' }}>{s.points}</td>
                    <td className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">{s.tournaments}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroller>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
