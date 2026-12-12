import type { ExtendedLeagueStanding, Currency } from '../../domain/types';
import { CURRENCY_SYMBOLS } from '../../domain/types';
import { useTranslation } from '../../i18n';
import { RankChangeBadge } from '../RankChangeBadge';

interface Props {
  leagueName: string;
  standings: ExtendedLeagueStanding[];
  currency?: Currency | undefined;
}

export function LeagueScreen({ leagueName, standings, currency }: Props) {
  const { t } = useTranslation();
  const sym = CURRENCY_SYMBOLS[currency ?? 'EUR'];
  const top10 = standings.slice(0, 10);
  // Live while today's tournament is counted provisionally (live fields present)
  const isLive = standings.some((s) => s.liveStatus !== undefined);

  const medal = (rank: number) => {
    if (rank === 1) return '🏆';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `${rank}.`;
  };

  return (
    <div className="h-full flex flex-col p-4">
      <h2 className="text-2xl font-bold text-white text-center mb-3 flex items-center justify-center gap-3">
        <span>♠ {leagueName}</span>
        {isLive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-bold uppercase bg-red-600 text-white">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
            {t('leagueLive.liveBadge')}
          </span>
        )}
      </h2>
      <div className="flex-1 overflow-hidden">
        <table className="w-full text-lg">
          <thead>
            <tr className="border-b-2 border-gray-600 text-gray-400 text-sm">
              <th className="py-2 text-left w-12">#</th>
              {isLive && <th className="py-2 w-12"><span className="sr-only">{t('leagueLive.change')}</span></th>}
              <th className="py-2 text-left">{t('display.leagueName')}</th>
              {isLive && <th className="py-2 text-left">{t('leagueLive.today')}</th>}
              <th className="py-2 text-right">{t('display.leaguePoints')}</th>
              <th className="py-2 text-right">{t('display.leagueWins')}</th>
              <th className="py-2 text-right">{t('display.leagueGames')}</th>
              <th className="py-2 text-right">{t('display.leagueBalance')}</th>
            </tr>
          </thead>
          <tbody>
            {top10.map((s) => (
              <tr
                key={s.name}
                className={`border-b border-gray-700/30 ${s.rank <= 3 ? 'text-white' : 'text-gray-300'}`}
              >
                <td className="py-2 text-xl">{medal(s.rank)}</td>
                {isLive && <td className="py-2 text-center"><RankChangeBadge change={s.rankChange} /></td>}
                <td className="py-2 font-medium">
                  {s.name}
                  {s.qualified && (
                    <span className="ml-2 px-1.5 rounded-md text-sm font-bold bg-emerald-900/50 text-emerald-300" aria-label={t('league.ranking.qualifiedBadge')}>Q</span>
                  )}
                  {s.corrections !== 0 && (
                    <span className={`ml-1 text-xs ${s.corrections > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      ({s.corrections > 0 ? '+' : ''}{s.corrections})
                    </span>
                  )}
                </td>
                {isLive && (
                  <td className="py-2 text-sm whitespace-nowrap">
                    {s.liveStatus === 'active' && (
                      <span className="font-semibold" style={{ color: 'var(--accent-400)' }}>● {t('leagueLive.inPlay')}</span>
                    )}
                    {s.liveStatus === 'eliminated' && s.livePlace !== undefined && (
                      <span className="text-gray-400">{t('leagueLive.place', { place: s.livePlace })}</span>
                    )}
                    {s.livePoints !== undefined && s.livePoints > 0 && (
                      <span className="ml-1 text-gray-500">{s.liveStatus === 'active' ? t('leagueLive.atLeast', { n: s.livePoints }) : `+${s.livePoints}`}</span>
                    )}
                  </td>
                )}
                <td className="py-2 text-right font-bold" style={{ color: 'var(--accent-400)' }}>
                  {s.points}
                </td>
                <td className="py-2 text-right text-gray-400">{s.wins}</td>
                <td className="py-2 text-right text-gray-400">{s.tournaments}</td>
                <td className={`py-2 text-right font-medium ${s.netBalance >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {s.netBalance >= 0 ? '+' : ''}{s.netBalance.toFixed(0)} {sym}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
