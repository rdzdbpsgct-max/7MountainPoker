import type { NightGameState } from '../domain/nightGame';
import { nightScores } from '../domain/nightGame';
import { useTranslation } from '../i18n';

interface Props {
  game: NightGameState;
}

export function NightScores({ game }: Props) {
  const { t, language } = useTranslation();
  const rows = nightScores(game);
  const teams = new Map<string, number>();
  for (const row of rows) {
    if (row.team) teams.set(row.team, (teams.get(row.team) ?? 0) + row.points);
  }
  const { rules } = game;
  const scored = rules.places.some(Boolean) || !!rules.entry || !!rules.ko || rules.format === 'mystery'
    || !!(rules.champion && rules.championBonus);
  return <div className="space-y-3">
    <ul className="grid gap-1">
      {rows.map(row => <li key={row.name} className="rounded-xl bg-gray-50 dark:bg-gray-800/80 p-3 text-sm">
        <div className="flex items-start gap-2">
          <span className="font-mono font-bold text-[var(--accent-text)]">{row.place ? row.place + '.' : '•'}</span>
          <div className="flex-1 min-w-0">
            <div className="font-semibold break-words">{row.name}</div>
            {row.team && <p className="break-words">{row.team}</p>}
            {row.qualified && <p className="text-[var(--accent-text)]">{t('nightGame.qualified')}</p>}
            {row.lastLonger && <p className="text-[var(--accent-text)]">{t('nightGame.sideWin')}</p>}
            {row.prize && <p className="break-words font-bold text-[var(--accent-text)]">🏆 {row.prize}</p>}
          </div>
          <div className="text-right">
            {scored && <p className="font-bold">{t('nightGame.points', { n: row.points })}</p>}
            {game.counts && <p>{row.chips.toLocaleString(language)} {t('nightGame.chips')}</p>}
            <p className="text-xs text-gray-600 dark:text-gray-300">{t('nightGame.kos', { n: row.knockouts })}</p>
          </div>
        </div>
        {scored && <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{t('nightGame.scoreLine', {
          place: row.placePoints, entry: row.entryPoints, ko: row.koPoints, bonus: row.championPoints,
        })}</p>}
      </li>)}
    </ul>
    {scored && teams.size > 0 && <div>
      <h4 className="font-bold">{t('nightGame.teamPoints')}</h4>
      {Array.from(teams).sort((a, b) => b[1] - a[1]).map(([team, points]) =>
        <div key={team} className="flex justify-between gap-2 py-1">
          <span className="min-w-0 break-words">{team}</span>
          <span className="shrink-0">{t('nightGame.points', { n: points })}</span>
        </div>)}
    </div>}
  </div>;
}
