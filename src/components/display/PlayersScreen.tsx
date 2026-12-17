import type { Player } from '../../domain/types';
import { findChipLeader } from '../../domain/logic';
import { useTranslation } from '../../i18n';

interface Props {
  players: Player[];
  page: number;
  perPage: number;
}

export function PlayersScreen({ players, page, perPage }: Props) {
  const { t } = useTranslation();
  const chipLeaderId = findChipLeader(players);
  const activePlayers = players.filter((p) => p.status === 'active');
  const eliminatedPlayers = [...players]
    .filter((p) => p.status === 'eliminated')
    .sort((a, b) => (a.placement ?? 0) - (b.placement ?? 0));

  const start = page * perPage;
  const rows = [...activePlayers, ...eliminatedPlayers].slice(start, start + perPage);
  const gridCols = perPage === 6 ? 'grid-cols-2' : rows.length > 9 ? 'grid-cols-5' : 'grid-cols-3';

  return (
    <div className="w-full max-w-[90vw] mx-auto h-full flex flex-col">
      <h2 className="text-[2vh] font-bold text-gray-300 uppercase tracking-wider mb-[0.5vh] text-center">
        {t('display.players')} ({activePlayers.length}/{players.length})
      </h2>
      <ul role="list" className={`grid ${gridCols} gap-[0.5vh] flex-1 overflow-hidden content-start`}>
        {rows.map((p, i) => (
          <li
            key={p.id}
            role="listitem"
            className="flex items-center gap-1.5 px-[0.65vw] py-[0.4vh] rounded-md bg-gray-800/60 text-[min(2.25vh,3.5vw)]"
          >
            <span className="text-gray-400 tabular-nums shrink-0">{p.status === 'active' ? start + i + 1 : '#' + (p.placement ?? '?')}</span>
            <span title={p.name} className={'font-medium truncate flex-1 ' + (p.status === 'active' ? 'text-gray-100' : 'line-through text-gray-400')}>{p.name}</span>
            {p.id === chipLeaderId && (
              <span className="text-amber-400 font-bold shrink-0">{t('display.chipLeaderBadge')}</span>
            )}
            {p.rebuys > 0 && (
              <span className="shrink-0 opacity-70" style={{ color: 'var(--accent-400)' }}>R{p.rebuys}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
