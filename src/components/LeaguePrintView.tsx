import type { ExtendedLeagueStanding, RankingAlgorithm } from '../domain/types';
import { formatLeagueScore, leagueScoreColumn, moneyDigits } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props {
  name: string;
  rankingAlgorithm: RankingAlgorithm;
  standings: ExtendedLeagueStanding[];
  currencySymbol: string;
}

export function LeaguePrintView({ name, rankingAlgorithm, standings, currencySymbol }: Props) {
  const { t, language } = useTranslation();
  return (
    <div className="print-view hidden print:block py-4 bg-white text-black text-[11px] leading-4 font-sans">
      <h1 className="text-2xl font-bold text-center mb-1">{name}</h1>
      <h2 className="text-lg font-semibold text-center mb-4">{t('league.tabs.standings')}</h2>
      <table className="league-print w-full border-collapse">
        <thead>
          <tr className="border-b-2 border-black">
            <th className="text-left py-1 px-2">#</th>
            <th className="text-left py-1 px-2">{t('league.standings.name')}</th>
            <th className="text-right py-1 px-1">{t(leagueScoreColumn(rankingAlgorithm).label)}</th>
            <th className="text-right py-1 px-1">{t('league.standings.gameDays')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.wins')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.itm')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.avgPlace')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.cost')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.payout')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.balance')}</th>
            <th className="text-right py-1 px-1">{t('league.standings.participation')}</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s) => (
            <tr key={s.name} className={`border-b border-gray-200 ${s.rank <= 3 ? 'font-bold' : ''}`}>
              <td className="py-1 px-2">{s.rank}.</td>
              <td className="py-1 px-2">{s.name}{s.corrections !== 0 ? ` (${s.corrections > 0 ? '+' : ''}${s.corrections})` : ''}</td>
              <td className="text-right py-1 px-1 tabular-nums">{formatLeagueScore(s, rankingAlgorithm, language)}</td>
              <td className="text-right py-1 px-1">{s.tournaments}</td>
              <td className="text-right py-1 px-1">{s.wins}</td>
              <td className="text-right py-1 px-1">{s.cashes}</td>
              <td className="text-right py-1 px-1">{s.avgPlace.toLocaleString(language)}</td>
              <td className="text-right py-1 px-1 tabular-nums">{s.totalCost.toLocaleString(language, moneyDigits)} {currencySymbol}</td>
              <td className="text-right py-1 px-1 tabular-nums">{s.totalPayout.toLocaleString(language, moneyDigits)} {currencySymbol}</td>
              <td className={`text-right py-1 px-1 tabular-nums ${s.netBalance > 0 ? 'text-green-700' : s.netBalance < 0 ? 'text-red-700' : ''}`}>
                {s.netBalance >= 0 ? '+' : ''}{s.netBalance.toLocaleString(language, moneyDigits)} {currencySymbol}
              </td>
              <td className="text-right py-1 px-1">{(s.participationRate * 100).toFixed(0)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
