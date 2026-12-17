import type { Player, Table } from '../../domain/types';
import { findChipLeader } from '../../domain/logic';
import { useTranslation } from '../../i18n';

interface Props {
  page: number;
  perPage: number;
  players: Player[];
  dealerIndex: number;
  tables?: Table[] | undefined;
  showDealerBadges?: boolean | undefined;
}

function TableCard({
  table,
  players,
  dealerIndex,
  chipLeaderId,
  isDissolved,
  showDealerBadges = true,
}: {
  table: { name: string; seats: { seatNumber: number; playerId: string | null }[]; dealerSeat: number | null };
  players: Player[];
  dealerIndex: number;
  chipLeaderId: string | null;
  isDissolved?: boolean;
  showDealerBadges?: boolean;
}) {
  const { t } = useTranslation();

  const seatPlayers = table.seats.map((seat) => {
    const player = seat.playerId ? players.find((p) => p.id === seat.playerId) : null;
    return { seatNumber: seat.seatNumber, player };
  });

  const activeCount = seatPlayers.filter((s) => s.player?.status === 'active').length;

  return (
    <div
      className={`min-w-0 w-full rounded-xl border px-[1vw] py-[0.6vh] ${
        isDissolved
          ? 'opacity-40 border-dashed border-gray-600 bg-gray-900/30'
          : 'border-gray-700/40 bg-gray-800/60'
      }`}
    >
      {/* Table header */}
      <div className="flex items-center justify-between gap-3 mb-[0.3vh]">
        <span title={table.name} className={`truncate text-[2.25vh] font-bold ${isDissolved ? 'text-gray-500' : ''}`} style={isDissolved ? undefined : { color: 'var(--accent-400)' }}>
          {table.name}
        </span>
        <span className="shrink-0 text-[1.8vh] text-gray-300">
          {isDissolved ? t('multiTable.dissolved') : t('multiTable.playerCount', { n: activeCount })}
        </span>
      </div>

      {/* Seat grid */}
      <div className={'grid gap-[0.25vh] ' + (seatPlayers.length > 12 ? 'grid-cols-5' : 'grid-cols-3')}>
        {seatPlayers.map(({ seatNumber, player }) => {
          const isActive = player?.status === 'active';
          const isEliminated = player?.status === 'eliminated';
          const isDealer = table.dealerSeat != null
            ? seatNumber === table.dealerSeat
            : player != null && players.indexOf(player) === dealerIndex;
          const isChipLeader = player?.id === chipLeaderId;
          const isEmpty = !player;

          return (
            <div
              key={seatNumber}
              className={`flex items-center gap-[0.4vw] px-[0.3vw] py-[0.2vh] rounded-lg text-[min(2.15vh,3.2vw)] ${
                isEmpty
                  ? 'text-gray-600'
                  : isEliminated
                  ? 'opacity-40'
                  : 'text-white'
              }`}
            >
              {/* Seat number */}
              <span className="font-mono text-gray-400 w-[2ch] shrink-0">{seatNumber}</span>

              {/* Status dot / empty dash */}
              {isEmpty ? (
                <span className="text-gray-600">&mdash;</span>
              ) : (
                <>
                  {/* Green dot for active */}
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--accent-500)' }} />
                  )}

                  {/* Player name */}
                  <span title={player.name}
                    className={`truncate ${
                      isActive ? 'font-medium' : 'line-through text-gray-500'
                    }`}
                  >
                    {player.name}
                  </span>

                  {/* Badges — dealer badge only shown when enabled */}
                  {showDealerBadges && isDealer && isActive && (
                    <span className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full bg-amber-500 text-gray-900 text-[9px] font-bold leading-none">
                      D
                    </span>
                  )}
                  {isChipLeader && isActive && (
                    <span className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full bg-amber-500/80 text-gray-900 text-[9px] font-bold leading-none">
                      {t('display.chipLeaderBadge')}
                    </span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SeatingScreen({ page, perPage, players, dealerIndex, tables, showDealerBadges = true }: Props) {
  const { t } = useTranslation();
  const chipLeaderId = findChipLeader(players);

  const activeTables = tables?.filter((tbl) => tbl.status === 'active') ?? [];
  const dissolvedTables = tables?.filter((tbl) => tbl.status === 'dissolved') ?? [];
  const start = page * perPage;
  const visible = [...activeTables, ...dissolvedTables].slice(start, start + perPage);
  return (
    <div className="w-full max-w-[92vw] mx-auto h-full flex flex-col justify-center">
      <h2 className="text-[2vh] font-bold text-gray-300 uppercase tracking-wider mb-[0.4vh] text-center">
        {t('display.seating')}
      </h2>
      <div className={'grid gap-[1vw] min-h-0 overflow-auto ' + (visible.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
        {visible.length ? visible.map(tbl => (
          <TableCard
            key={tbl.id}
            table={tbl}
            players={players}
            dealerIndex={dealerIndex}
            chipLeaderId={chipLeaderId}
            isDissolved={tbl.status === 'dissolved'}
            showDealerBadges={showDealerBadges}
          />
        )) : (
          <TableCard
            table={{ name: '', seats: players.map((p, i) => ({ seatNumber: i + 1, playerId: p.id })), dealerSeat: null }}
            players={players}
            dealerIndex={dealerIndex}
            chipLeaderId={chipLeaderId}
            showDealerBadges={showDealerBadges}
          />
        )}
      </div>
    </div>
  );
}
