import type { NightGameState } from '../domain/nightGame';
import { nightStages } from '../domain/nightGame';
import { useTranslation } from '../i18n';
import { TableScroller } from './TableScroller';

interface Props {
  game: NightGameState;
}

/** A read-only bracket with the same seat order as the knockout actions. */
export function NightBracket({ game }: Props) {
  const { t } = useTranslation();
  const rounds = nightStages(game);
  const count = Math.ceil(Math.log2(game.players.length));
  return <section className="space-y-2" aria-label={t('nightGame.bracket')}>
    <h3 className="font-bold">{t('nightGame.bracket')}</h3>
    <TableScroller data-testid="night-bracket">
      <div className="flex min-w-max pb-2">
        {Array.from({ length: count }, (_, round) => {
          const tables = rounds[round];
          const total = 2 ** (count - round - 1);
          return <div key={round} className="flex flex-col w-48">
            <h4 className={round === rounds.length - 1 ? 'font-bold text-[var(--accent-text)]' : 'font-semibold'}>
              {t('nightGame.stage', { n: round + 1 })}
            </h4>
            <div className="flex flex-col grow">
              {Array.from({ length: total }, (_, i) => {
                const table = tables?.[i];
                const winner = table?.active.length === 1 ? table.active[0] : null;
                return <div key={i} className="relative flex items-center grow basis-0 min-h-24">
                  <div className="w-40 rounded-xl text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 overflow-hidden">
                    <div className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                      {t('nightGame.table', { n: i + 1 })}
                    </div>
                    {[0, 1].map(seat => {
                      const name = table?.seats[seat];
                      const display = name ?? (table ? t('nightGame.bye') : t('nightGame.next', { n: i * 2 + seat + 1 }));
                      return <div key={seat} title={display} className={`truncate px-2 py-1 ${!name ? 'italic text-gray-500 dark:text-gray-400'
                        : winner === name ? 'font-bold text-[var(--accent-text)]' : winner ? 'line-through' : 'font-medium'}`}>
                        {name && winner === name ? '✓ ' : ''}{display}
                      </div>;
                    })}
                  </div>
                  {total > 1 && <>
                    <span aria-hidden="true" className={`absolute left-40 w-4 h-1/2 border-r border-gray-400 dark:border-gray-500 ${i % 2 ? 'bottom-1/2 border-b' : 'top-1/2 border-t'}`} />
                    {i % 2 === 0 && <span aria-hidden="true" className="absolute left-44 top-full w-4 border-t border-gray-400 dark:border-gray-500" />}
                  </>}
                </div>;
              })}
            </div>
          </div>;
        })}
      </div>
    </TableScroller>
  </section>;
}
