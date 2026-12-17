import { useMemo, useState } from 'react';
import { gameDayDate, careerProfile, type CareerDay } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props {
  days: CareerDay[];
  name: string;
}

export function CareerProfile({ days, name }: Props) {
  const { t, language } = useTranslation();
  const { timeline, rivals, totals } = useMemo(() => careerProfile(days, name), [days, name]);
  const [opponent, setOpponent] = useState('');
  const [limit, setLimit] = useState(10);
  const rival = rivals.find(r => r.name === opponent) ?? rivals[0];
  const date = (value: string) => gameDayDate(value, language) ?? t('comparison.undated');
  if (!timeline.length) return <p>{t('career.empty')}</p>;
  const best = timeline.reduce((n, r) => Math.min(n, r.place), Infinity);
  return (
    <section className="space-y-4 text-sm text-gray-900 dark:text-gray-100" data-testid="career-profile">
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {[
          [t('career.played'), totals.played], [t('career.wins'), totals.wins],
          [t('career.bestPlace'), best], [t('career.mostKOs'), totals.mostKOs],
          [t('career.totalKOs'), totals.totalKOs], [t('career.current'), totals.currentWins], [t('career.bestWins'), totals.bestWins],
          [t('league.playerDetail.currentCashStreak'), totals.currentCashes],
          [t('career.bestCashes'), totals.bestCashes], [t('career.biggestWin'), totals.biggestWin || '—'],
        ].map(([label, value]) => (
          <div key={label} className="bg-white dark:bg-gray-800 rounded-xl px-3 py-2 border border-gray-200 dark:border-gray-700">
            <dt className="text-xs text-gray-600 dark:text-gray-300">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-gray-600 dark:text-gray-300">{t('career.rules')}</p>
      <div>
        <h4 className="text-xs font-medium mb-2">{t('career.form')}</h4>
        <ol className="flex flex-wrap gap-1">
          {timeline.slice(0, 10).map(row => (
            <li key={row.id} title={date(row.date)}
              className={'rounded-md min-w-8 py-1 px-1 text-center font-bold ' + (row.place === 1
                ? 'bg-amber-300 text-gray-950' : row.cash ? 'bg-emerald-700 text-white' : 'bg-gray-200 dark:bg-gray-700')}>
              #{row.place}
            </li>
          ))}
        </ol>
      </div>
      {rival && <section data-testid="career-duel" className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 space-y-3">
        <h4 className="font-bold">{t('career.duel')}</h4>
        <label className="block text-xs">{t('career.versus')}
          <select className="desk-field mt-1 min-h-11 w-full min-w-0 text-base" value={rival.name} onChange={event => setOpponent(event.target.value)}>
            {rivals.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
          </select>
        </label>
        <p>{rival.meetings === 1 ? t('career.meeting') : t('career.meetings', { n: rival.meetings })}</p>
        <dl className="grid grid-cols-3 text-center gap-1">
          {([['ahead', 'bg-emerald-600'], ['level', 'bg-gray-400'], ['behind', 'bg-rose-500']] as const).map(([label, color]) => (
            <div key={label}>
              <dt className="text-xs">{t(`career.${label}`)}</dt>
              <dd className="font-bold tabular-nums text-xl">{label === 'level' ? rival.tied : rival[label]}</dd>
              <div aria-hidden="true" className={'h-1 rounded-full ' + color} />
            </div>
          ))}
        </dl>
        <div className="flex h-2 rounded-full overflow-hidden" aria-hidden="true">
          <div className="bg-emerald-600" style={{ flex: rival.ahead }} />
          <div className="bg-gray-400" style={{ flex: rival.tied }} />
          <div className="bg-rose-500" style={{ flex: rival.behind }} />
        </div>
        <p>{t('career.last', { ...rival.last, date: date(rival.last.date) })}</p>
        <p className="text-xs text-gray-600 dark:text-gray-300">{t('career.kills', { made: rival.knockedOut, taken: rival.knockedOutBy })}</p>
      </section>}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('career.history')} · {timeline.length}</summary>
        <ol className="divide-y divide-gray-200 dark:divide-gray-700">
          {timeline.slice(0, limit).map(row => (
            <li key={row.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0 break-words">{row.label && <p className="font-semibold">{row.label}</p>}
                <time dateTime={row.date || undefined}>{date(row.date)}</time>
              </div>
              <div className="text-right shrink-0">
                <p>{t('career.position', { place: row.place, field: row.field })}</p>
                <span className="text-xs">{t('career.kos', { n: row.kos })}</span>
              </div>
            </li>
          ))}
        </ol>
        {limit < timeline.length && <button className="desk-btn w-full" onClick={() => setLimit(n => n + 10)}>{t('career.showMore')}</button>}
      </details>
    </section>
  );
}
