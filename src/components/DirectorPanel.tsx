import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CURRENCY_SYMBOLS, type Table, type TableMove, type TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';
import { BottomSheet } from './BottomSheet';
import { CashDesk } from './CashDesk';
import { RegistrationDesk } from './RegistrationDesk';
import { SeatingDesk } from './SeatingDesk';
import { RulesDesk } from './RulesDesk';

interface Props {
  paused: boolean;
  config: TournamentConfig;
  index: number;
  checkpoint: { saved: string; failed: boolean; retry: () => void; rescue: () => void };
  onChange: (config: TournamentConfig) => void;
  onUpdateTables: (tables: Table[]) => void;
  onTableMoves: (moves: TableMove[]) => void;
}

const tabs = ['journal','registration','seats','rules'] as const;

export function DirectorPanel({ paused, config, index, checkpoint, onChange, onUpdateTables, onTableMoves }: Props) {
  const { t, language } = useTranslation();
  const [tab, setTab] = useState<typeof tabs[number]>();
  const symbol = CURRENCY_SYMBOLS[config.currency];
  const status = checkpoint.failed ?
    <div><button className="desk-btn" onClick={checkpoint.retry}>{t('desk.retry')}</button>
      <button className="desk-btn" onClick={checkpoint.rescue}>{t('desk.rescue')}</button></div> :
    <span className="text-xs text-gray-600 dark:text-gray-300">{checkpoint.saved ?
      t('desk.saved') + ' · ' + new Date(checkpoint.saved).toLocaleTimeString(language) : t('desk.saving')}</span>;
  return <div className="mb-3 text-center print:hidden">
    <button className="desk-btn w-full" onClick={() => setTab('journal')}>{t('desk.title')}</button>
    {!tab && status}
    {tab && createPortal(<BottomSheet ariaLabelledBy="director-title" onClose={() => setTab(undefined)}>
      <header className="px-4 pt-3 pb-2 text-gray-900 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between gap-2">
          <div><h2 id="director-title" className="font-bold text-lg">{t('desk.title')}</h2>{status}</div>
          <button className="desk-btn" onClick={() => setTab(undefined)}>{t('common.close')}</button>
        </div>
        <div className="grid grid-cols-2 sm:flex flex-wrap gap-1 mt-2 text-sm">
          {tabs.filter(k => k !== 'seats' || config.tables?.length).map(k =>
            <button className="desk-btn" aria-pressed={tab === k} key={k} onClick={() => setTab(k)}>{t(`desk.${k}`)}</button>)}
        </div>
      </header>
      <div className="p-4 overflow-y-auto overscroll-contain text-sm text-gray-900 dark:text-gray-100">
        {tab === 'journal' && <CashDesk config={config} symbol={symbol} onChange={onChange} committed={!!checkpoint.saved} />}
        {tab === 'registration' && <RegistrationDesk config={config} index={index} symbol={symbol} onChange={onChange} />}
        {tab === 'seats' && <SeatingDesk config={config} onChange={onChange} onUpdateTables={onUpdateTables} onTableMoves={onTableMoves} />}
        {tab === 'rules' && <RulesDesk paused={paused} config={config} index={index} onChange={onChange} />}
      </div>
    </BottomSheet>, document.body)}
  </div>;
}
