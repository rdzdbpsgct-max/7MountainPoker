import type { SeasonHighlight } from '../../domain/logic';
import { useTranslation } from '../../i18n';

interface Props {
  rows: SeasonHighlight[];
  leagueName?: string | undefined;
}

export function SeasonHighlights({ rows, leagueName }: Props) {
  const { t, language } = useTranslation();
  return (
    <section className="h-full flex flex-col justify-center gap-[1vh] text-center text-white" data-testid="season-highlights">
      <h2 className="truncate font-bold text-[2.4vh] text-[var(--accent-400)]">
        {t('display.screen.highlights')}{leagueName && ' · ' + leagueName}
      </h2>
      <dl className="grid grid-flow-col auto-cols-fr gap-[1vw]">
        {rows.map(row => (
          <div key={row.metric} className="bg-white/5 rounded-xl min-w-0 px-[1vw] py-[1vh]">
            <dt className="text-[1.9vh] text-gray-300">{t(`career.${row.metric}`)}</dt>
            <dd className="font-bold">
              <span className="block text-[4.5vh] leading-tight tabular-nums text-[var(--accent-400)]">{row.value.toLocaleString(language)}</span>
              <span className="flex items-center justify-center gap-2 text-[2.5vh]">
                <span className="truncate" title={row.name}>{row.name}</span>
                {row.others > 0 && <span className="text-[1.8vh] shrink-0">{t('career.tie', { n: row.others })}</span>}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
