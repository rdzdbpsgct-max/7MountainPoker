import { useTranslation } from '../i18n';

/** Rank movement indicator vs. the table before today's tournament */
export function RankChangeBadge({ change }: { change: number | undefined }) {
  const { t } = useTranslation();
  if (change === undefined) {
    return <span className="text-[10px] font-bold uppercase text-sky-600 dark:text-sky-400">{t('leagueLive.new')}</span>;
  }
  if (change > 0) {
    return <span className="text-xs font-semibold text-green-600 dark:text-green-400" aria-label={t('leagueLive.up', { n: change })}>▲{change}</span>;
  }
  if (change < 0) {
    return <span className="text-xs font-semibold text-red-600 dark:text-red-400" aria-label={t('leagueLive.down', { n: -change })}>▼{-change}</span>;
  }
  return <span className="text-xs text-gray-400 dark:text-gray-500" aria-label={t('leagueLive.same')}>–</span>;
}
