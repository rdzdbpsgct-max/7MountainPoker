import { useState } from 'react';
import { planTables, printTicket } from '../domain/logic';
import { showToast } from '../domain/toast';
import type { Table, TableMove, TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';

interface Props {
  query: string;
  onQuery: (value: string) => void;
  config: TournamentConfig;
  onChange: (config: TournamentConfig) => void;
  onUpdateTables: (tables: Table[]) => void;
  onTableMoves: (moves: TableMove[]) => void;
}

export function SeatingDesk({ query, onQuery, config, onChange, onUpdateTables, onTableMoves }: Props) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState<ReturnType<typeof planTables>>();
  const tables = config.tables?.filter(table => table.status === 'active') ?? [];
  const desk = config.desk!;
  const action = preview?.source ? t('desk.closeTable', { table: preview.source }) : t('desk.finalTable');
  return <div className="space-y-3">
    {tables.length > 1 && <>
      <label className="flex min-h-11 gap-2 items-center">
        <input type="checkbox" checked={!!desk.manualTables} onChange={e => onChange({ ...config, desk: { ...desk, manualTables: e.target.checked } })} />
        {t('desk.manual')}
      </label>
      <div className="flex flex-wrap gap-2">
        {tables.map(table => <button className="desk-btn" key={table.id} onClick={() => setPreview(planTables(config, table.id))}>{t('desk.break')} · {table.name}</button>)}
        <button className="desk-btn" onClick={() => setPreview(planTables(config))}>{t('desk.final')}</button>
      </div>
      {preview === null && <p role="alert">{t('desk.impossible')}</p>}
      {preview && <section className="space-y-2">
        <strong>{t('desk.preview')} · {action}</strong>
        <p>{desk.hand ? t('desk.newSeats') : t('desk.reviewSeats')}</p>
        {config !== preview.before && <p role="alert">{t('desk.stalePlan')}</p>}
        {preview.moves.map(m => <p key={m.playerId}>{m.playerName} · {m.fromTableName} #{m.fromSeat} → {m.toTableName} #{m.toSeat}</p>)}
        <button className="desk-primary" disabled={config !== preview.before} onClick={() => {
          if (config !== preview.before) return;
          onUpdateTables(preview.tables);
          onTableMoves(preview.moves);
          setPreview(undefined);
        }}>{action} · {t('desk.confirmTables')} ({preview.moves.length})</button>
        <button className="desk-btn" onClick={() => setPreview(undefined)}>{t('desk.discard')}</button>
      </section>}
    </>}
    <input className="desk-field" type="search" aria-label={t('desk.search')} placeholder={t('desk.search')} value={query} onChange={e => onQuery(e.target.value)} />
    {tables.flatMap(table => table.seats.map(seat => {
      const player = config.players.find(p => p.id === seat.playerId);
      const label = table.name + ' · #' + seat.seatNumber;
      if (!player || !(label + ' ' + player.name).toLowerCase().includes(query.trim().toLowerCase())) return null;
      return <div key={player.id} className="flex items-center flex-wrap justify-between gap-2">
        <span className="break-words">{label} · <b>{player.name}</b></span>
        <button className="desk-btn" onClick={() => {
          if (!printTicket([config.name, player.name, label])) showToast(t('desk.printError'));
        }}>{t('desk.ticket')}</button>
      </div>;
    }))}
  </div>;
}
