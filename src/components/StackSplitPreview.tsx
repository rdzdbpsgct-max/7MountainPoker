import { useMemo } from 'react';
import type { ChipDenomination } from '../domain/types';
import { chipLabel, computeStartingStackSplit } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props {
  startingChips: number;
  denominations: ChipDenomination[];
  playerCount: number;
}

/** Shows how many chips of each colour make up one starting stack, and the total needed. */
export function StackSplitPreview({ startingChips, denominations, playerCount }: Props) {
  const { t, language } = useTranslation();
  const split = useMemo(() => computeStartingStackSplit(startingChips, denominations), [startingChips, denominations]);
  const byId = useMemo(() => new Map(denominations.map((d) => [d.id, { ...d, label: chipLabel(d, language) }])), [denominations, language]);

  if (denominations.length === 0) return null;

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700/40 bg-white/60 dark:bg-gray-800/40 p-3 space-y-2" data-testid="stack-split">
      <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
        {t('stackSplit.title', { chips: startingChips.toLocaleString(language) })}
      </h4>
      {split ? (
        <>
          <ul className="flex flex-wrap gap-2">
            {split.map((e) => {
              const d = byId.get(e.denomId);
              return (
                <li key={e.denomId} className="flex items-center gap-2 px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-900/50 text-sm">
                  <span
                    className="w-5 h-5 rounded-full border-2 border-white/70 dark:border-gray-900 shadow-sm"
                    style={{ backgroundColor: d?.color ?? '#999' }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{e.count}×</span>
                  <span className="text-gray-600 dark:text-gray-300 tabular-nums">{e.value.toLocaleString(language)}</span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t('stackSplit.total', {
              players: playerCount,
              list: split.map((e) => `${e.count * playerCount}× ${byId.get(e.denomId)?.label ?? e.value}`).join(', '),
            })}
          </p>
        </>
      ) : (
        <p className="text-xs text-amber-700 dark:text-amber-300" role="status">{t('stackSplit.impossible')}</p>
      )}
    </div>
  );
}
