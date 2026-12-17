import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CURRENCY_SYMBOLS, type Table, type TableMove, type TournamentConfig } from '../domain/types';
import { readyForNextHand } from '../domain/logic';
import { useTranslation } from '../i18n';
import { BottomSheet } from './BottomSheet';
import { CashDesk } from './CashDesk';
import { RegistrationDesk } from './RegistrationDesk';
import { SeatingDesk } from './SeatingDesk';
import { RulesDesk } from './RulesDesk';

interface Props {
  paused: boolean;
  onToggleTimer: () => void;
  config: TournamentConfig;
  index: number;
  checkpoint: { saved: string; failed: boolean; retry: () => void; rescue: () => void };
  onChange: (config: TournamentConfig) => void;
  onUpdateTables: (tables: Table[]) => void;
  onTableMoves: (moves: TableMove[]) => void;
}

const tabs = ['journal','registration','seats','rules'] as const;

type Tab = typeof tabs[number];

// Short windows use the whole sheet as a single scroll area.
function scrollArea(content: HTMLDivElement | null) {
  return content && getComputedStyle(content).overflowY === 'visible' ? content.parentElement : content;
}

export function DirectorPanel({ paused, onToggleTimer, config, index, checkpoint, onChange, onUpdateTables, onTableMoves }: Props) {
  const { t, language } = useTranslation();
  const [tab, setTab] = useState<Tab>();
  const [lastTab, setLastTab] = useState<Tab>('journal');
  const [search, setSearch] = useState({ journal: '', registration: '', seats: '', rules: '' });
  const [entryId, setEntryId] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const positions = useRef<Partial<Record<Tab, number>>>({});
  const changeTab = (next?: Tab) => {
    const area = scrollArea(scroll.current);
    if (tab && area) positions.current[tab] = area.scrollTop;
    if (next) setLastTab(next);
    setTab(next);
  };
  useLayoutEffect(() => {
    const area = scrollArea(scroll.current);
    if (tab && area) area.scrollTop = positions.current[tab] ?? 0;
  }, [tab]);
  const filter = {
    query: tab ? search[tab] : '',
    onQuery: (value: string) => { if (tab) setSearch(prev => ({ ...prev, [tab]: value })); },
  };
  const symbol = CURRENCY_SYMBOLS[config.currency];
  const status = checkpoint.failed ?
    <div><button className="desk-btn" onClick={checkpoint.retry}>{t('desk.retry')}</button>
      <button className="desk-btn" onClick={checkpoint.rescue}>{t('desk.rescue')}</button></div> :
    <span className="text-xs text-gray-600 dark:text-gray-300">{checkpoint.saved ?
      t('desk.saved') + ' · ' + new Date(checkpoint.saved).toLocaleTimeString(language) : t('desk.saving')}</span>;
  return <div className="mb-3 text-center print:hidden">
    <button className="desk-btn w-full" onClick={() => changeTab(lastTab === 'seats' && !config.tables?.length ? 'journal' : lastTab)}>{t('desk.title')}</button>
    {!tab && status}
    {tab && createPortal(<BottomSheet ariaLabelledBy="director-title" onClose={() => changeTab()}>
      <header className="px-4 pt-3 pb-2 text-gray-900 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-1">
          <h2 id="director-title" data-dialog-focus="preserve-scroll" tabIndex={-1} className="flex-1 min-w-0 font-bold text-base sm:text-lg">{t('desk.title')}</h2>
          <button type="button" className="desk-btn shrink-0" aria-label={t('home.clock')}
            data-testid="director-clock" aria-pressed={!paused} disabled={paused && !readyForNextHand(config)}
            onClick={onToggleTimer}>{paused ? '▶' : 'Ⅱ'}</button>
          <button className="desk-btn shrink-0 whitespace-nowrap px-2 text-sm" onClick={() => changeTab()}>{t('common.close')}</button>
        </div>
        {status}
        <div className="grid grid-cols-2 sm:flex flex-wrap gap-1 mt-2 text-sm">
          {tabs.filter(k => k !== 'seats' || config.tables?.length).map(k =>
            <button className="desk-btn" aria-pressed={tab === k} key={k} onClick={() => changeTab(k)}>{t(`desk.${k}`)}</button>)}
        </div>
      </header>
      <div ref={scroll} data-testid="desk-content" className="p-4 overflow-y-auto overscroll-contain text-sm text-gray-900 dark:text-gray-100">
        {tab === 'journal' && <CashDesk {...filter} id={entryId} onEntry={setEntryId} config={config} symbol={symbol} onChange={onChange} committed={!!checkpoint.saved} />}
        {tab === 'registration' && <RegistrationDesk {...filter} config={config} index={index} symbol={symbol} onChange={onChange} />}
        {tab === 'seats' && <SeatingDesk {...filter} config={config} onChange={onChange} onUpdateTables={onUpdateTables} onTableMoves={onTableMoves} />}
        {tab === 'rules' && <RulesDesk paused={paused} config={config} index={index} onChange={onChange} />}
      </div>
    </BottomSheet>, document.body)}
  </div>;
}
