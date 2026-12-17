import { useMemo } from 'react';
import { gameDayDate, playerSeasonSummary, seasonLabel } from '../domain/logic';
import type { GameDay, League } from '../domain/types';
import { useTranslation } from '../i18n';

type Summary = NonNullable<ReturnType<typeof playerSeasonSummary>>;
type Metric = Exclude<keyof Summary, 'bestDays'>;

interface Props {
  league: League;
  days: GameDay[];
  name: string;
  pair: [string, string];
  onChange: (pair: [string, string]) => void;
}

export function SeasonComparison({ league, days, name, pair, onChange }: Props) {
  const { t, language } = useTranslation();
  const seasons = league.seasons ?? [];
  const summaries = useMemo(() => pair.map(id => playerSeasonSummary(league, days, id, name)),
    [league, days, name, pair]);
  const [a, b] = summaries;
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 });
  const signed = new Intl.NumberFormat(language, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const method = league.rankingAlgorithm === 'elo' ? t('league.ranking.elo')
    : league.rankingAlgorithm === 'weightedPoints' ? t('league.ranking.weighted') : t('league.ranking.points');
  const rescored = summaries.some(row => row && (row.recordedPoints === null ||
    Math.abs(row.recordedPoints - row.rescoredPoints) > 0.000001));
  const dropped = summaries.some(row => row?.droppedPoints);
  const corrections = summaries.some(row => row?.corrections);
  const metrics: [Metric, string][] = [['rank', t('comparison.rank')]];
  if (league.rankingAlgorithm === 'elo') metrics.push(['eloRating', method]);
  if (league.rankingAlgorithm === 'weightedPoints') metrics.push(['weightedPoints', method]);
  metrics.push(['points', t('league.standings.points')]);
  if (rescored || dropped || corrections) metrics.push(['recordedPoints', t('comparison.recorded')]);
  if (rescored && (dropped || corrections)) metrics.push(['rescoredPoints', t('comparison.rescored')]);
  if (dropped) metrics.push(['droppedPoints', t('comparison.dropped')]);
  if (corrections) metrics.push(['corrections', t('comparison.corrections')]);
  metrics.push(
    ['played', t('career.played')], ['wins', t('career.wins')], ['winRate', t('league.h2h.winRate')],
    ['bestPlace', t('career.bestPlace')], ['bestWins', t('career.bestWins')], ['mostKOs', t('career.mostKOs')],
  );

  function choose(index: number, id: string) {
    // Selecting the other season exchanges the columns instead of comparing a season with itself.
    if (pair[1 - index] === id) onChange([pair[1], pair[0]]);
    else onChange(index === 0 ? [id, pair[1]] : [pair[0], id]);
  }

  return (
    <section data-testid="season-comparison" aria-label={t('comparison.title')}
      className="space-y-3 px-3 sm:px-5 py-4 text-sm text-gray-900 dark:text-gray-100 wrap-anywhere">
      <div className="grid grid-cols-2 gap-2">
        {pair.map((id, i) => (
          <div key={i} className="min-w-0 text-xs font-medium text-gray-600 dark:text-gray-300">
            <label htmlFor={'comparison-' + i}>
              {i === 0 ? t('comparison.first') : t('comparison.second')}
            </label>
            <select id={'comparison-' + i} className="desk-field text-gray-900 dark:text-gray-100" value={id}
              onChange={event => choose(i, event.target.value)}>
              {seasons.map(s => <option key={s.id} value={s.id}>{seasonLabel(seasons, s.id)}</option>)}
            </select>
            {!summaries[i] && <span role="status" className="block mt-1">{t('comparison.absent')}</span>}
          </div>
        ))}
      </div>
      {a && b && (
        <p data-testid="season-delta" className="flex items-center justify-between gap-2 px-1 text-sm">
          {t('comparison.change')}
          <strong className="tabular-nums text-base">{signed.format(b.points - a.points)}</strong>
        </p>
      )}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        <table className="w-full table-fixed tabular-nums text-center bg-white dark:bg-gray-800">
          <thead className="bg-gray-100 dark:bg-gray-700/70 text-xs">
            <tr>
              <th scope="col" className="w-[32%] sm:w-[36%] py-2 pl-2 text-left font-medium">{t('comparison.metric')}</th>
              {pair.map(id => (
                <th scope="col" key={id} className="py-2 px-0.5 font-medium sm:px-1 sm:font-semibold">
                  {seasonLabel(seasons, id)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map(([key, label]) => (
              <tr key={key} className="border-t border-gray-100 dark:border-gray-700">
                <th scope="row" className="py-2 pl-2 text-left text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-300">{label}</th>
                {summaries.map((row, i) => {
                  const value = row?.[key];
                  const day = key === 'bestPlace' || key === 'bestWins' || key === 'mostKOs' ? row?.bestDays[key] : undefined;
                  const date = day && gameDayDate(day.date, language);
                  return (
                    <td key={pair[i]} className="py-2 px-0.5 sm:px-1 align-middle font-semibold last:bg-gray-50 dark:last:bg-gray-900/40">
                      {value == null ? '—' : key === 'winRate' ? percent.format(value) : number.format(value)}
                      {day && (
                        <div className="mt-1 text-xs font-normal text-gray-600 dark:text-gray-300">
                          {day.label && <span className="block">{day.label}</span>}
                          {date ? <time dateTime={day.date}>{date}</time> : t('comparison.undated')}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
        <p>{t('comparison.basis', { method })} {(league.countBestResults ?? 0) > 0 &&
          t('comparison.best', { n: league.countBestResults! })}</p>
        {(rescored || dropped || corrections) && <p>{t('comparison.historical')}</p>}
        {corrections && <p>{t('comparison.bonus')}</p>}
        <p>{t('comparison.records')}</p>
        {summaries.some(row => row?.mostKOs === null) && <p>{t('comparison.noKOs')}</p>}
      </div>
    </section>
  );
}
