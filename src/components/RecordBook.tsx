import { useMemo, useState } from 'react';
import { careerRecords, type CareerDay } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props {
  days: CareerDay[];
  all?: CareerDay[] | undefined;
}

export function RecordBook({ days, all }: Props) {
  const { t, language } = useTranslation();
  const [across, setAcross] = useState(false);
  const [open, setOpen] = useState(false);
  const source = across && all ? all : days;
  const records = useMemo(() => open ? careerRecords(source) : [], [open, source]);
  return (
    <details className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-gray-100"
      onToggle={event => setOpen(event.currentTarget.open)} data-testid="record-book">
      <summary className="cursor-pointer min-h-11 py-3 font-semibold">{t('career.recordBook')}</summary>
      {open && <div className="space-y-3 pb-3">
        {all && <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('career.scope')}>
          {[false, true].map(choice => <button key={String(choice)} aria-pressed={across === choice}
            onClick={() => setAcross(choice)} className={across === choice ? 'desk-primary' : 'desk-btn'}>
            {t(choice ? 'career.all' : 'career.selected')}
          </button>)}
        </div>}
        <p className="text-xs text-gray-600 dark:text-gray-300">{t('career.recordsHint')}</p>
        {!records.length && <p>{t('career.empty')}</p>}
        <dl className="grid sm:grid-cols-2 gap-2">
          {records.map(r => <div key={r.metric} data-testid={'record-' + r.metric} className="rounded-lg bg-gray-50 dark:bg-gray-800 px-3 py-2 min-w-0">
            <dt className="text-gray-600 dark:text-gray-300 text-xs">{t(`career.${r.metric}`)}</dt>
            <dd className="flex items-baseline gap-3">
              <strong className="text-xl tabular-nums text-[var(--accent-text)]">{r.value.toLocaleString(language)}</strong>
              <span className="break-words min-w-0">{r.names.join(' · ')}</span>
            </dd>
          </div>)}
        </dl>
      </div>}
    </details>
  );
}
