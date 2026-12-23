import { useState, useRef, lazy, Suspense, memo } from 'react';
import type { Player, PayoutConfig, BountyConfig, RebuyConfig, AddOnConfig, Table, PotResult, PlayerPayout, Currency } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import type { AppFeature } from '../domain/entitlements';
import { progressiveBounties, fromCents, moneyDigits, freeSeats, seatPlayerAtSmallestTable, canReinstate, isPlayerNameTaken, computePrizePool, findChipLeader, canPlayerRebuy, canReEntry, findPlayerSeat, computePaymentSummary, computePlayerOpen, computePlayerDue } from '../domain/logic';
import { useTranslation } from '../i18n';
import { useEliminationLock } from '../hooks/useEliminationLock';
import { LoadingFallback } from './LoadingFallback';
import { NumberStepper } from './NumberStepper';
import { SectionErrorBoundary } from './ErrorBoundary';

const SidePotCalculator = lazy(() => import('./SidePotCalculator').then(m => ({ default: m.SidePotCalculator })));
const DealMaker = lazy(() => import('./DealMaker').then(m => ({ default: m.DealMaker })));

interface Props {
  players: Player[];
  dealerIndex: number;
  buyIn: number;
  payout: PayoutConfig;
  rebuyActive: boolean;
  rebuyConfig: RebuyConfig;
  addOnConfig: AddOnConfig;
  addOnWindowOpen: boolean;
  bountyConfig: BountyConfig;
  averageStack?: number | undefined;
  onUpdateRebuys: (playerId: string, newCount: number) => void;
  onUpdateAddOn: (playerId: string, hasAddOn: boolean) => void;
  onEliminatePlayer: (playerId: string, eliminatedBy: string | null) => void;
  onReinstatePlayer: (playerId: string) => void;
  onAdvanceDealer: () => void;
  showDealerBadges?: boolean | undefined;
  onToggleDealerBadges?: (() => void) | undefined;
  onUpdateStack?: ((playerId: string, chips: number) => void) | undefined;
  onInitStacks?: (() => void) | undefined;
  onClearStacks?: (() => void) | undefined;
  lateRegOpen?: boolean | undefined;
  onAddLatePlayer?: ((name?: string) => void) | undefined;
  onReEntryPlayer?: ((playerId: string) => void) | undefined;
  tables?: Table[] | undefined;
  fieldLimit?: 20 | 48 | 96 | undefined;
  onSidePotResultChange?: ((data: { pots: PotResult[]; total: number; payouts?: PlayerPayout[] | undefined } | null) => void) | undefined;
  onShowPayoutOverlay?: (() => void) | undefined;
  currency?: Currency | undefined;
  canUseSidePot?: boolean | undefined;
  onOpenFeatureGate?: ((feature: AppFeature) => void) | undefined;
  onAcceptDeal?: ((payouts: Map<string, number>, method: string) => void) | undefined;
  /** Payment tracking: mark the open amount of an entry as paid (or reset it) */
  onTogglePaid?: ((playerId: string, action?: 'clear') => void) | undefined;
}

export const PlayerPanel = memo(function PlayerPanel({
  players,
  dealerIndex,
  buyIn,
  payout,
  rebuyActive,
  rebuyConfig,
  addOnConfig,
  addOnWindowOpen,
  bountyConfig,
  onUpdateRebuys,
  onUpdateAddOn,
  onEliminatePlayer,
  onReinstatePlayer,
  onAdvanceDealer,
  showDealerBadges,
  onToggleDealerBadges,
  onUpdateStack,
  onInitStacks,
  onClearStacks,
  lateRegOpen,
  onAddLatePlayer,
  onReEntryPlayer,
  tables,
  fieldLimit,
  onSidePotResultChange,
  onShowPayoutOverlay,
  currency,
  canUseSidePot,
  onOpenFeatureGate,
  onAcceptDeal,
  onTogglePaid,
}: Props) {
  const { t, language } = useTranslation();
  const sym = CURRENCY_SYMBOLS[currency ?? 'EUR'];
  const [eliminatingId, setEliminatingId] = useState<string | null>(null);
  const { locked, lock } = useEliminationLock();
  const [lateName, setLateName] = useState<string | null>(null);
  const duplicateLateName = !!lateName?.trim() && isPlayerNameTaken(lateName, players);
  const [showSidePot, setShowSidePot] = useState(false);
  const [showDealMaker, setShowDealMaker] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const moreActionsRef = useRef<HTMLButtonElement>(null);
  const closeMoreActions = () => {
    moreActionsRef.current?.focus({ preventScroll: true });
    setShowMoreActions(false);
  };
  const [showPayments, setShowPayments] = useState(false);
  const paymentConfig = { buyIn, rebuy: rebuyConfig, addOn: addOnConfig, bounty: bountyConfig };
  const paymentSummary = onTogglePaid ? computePaymentSummary(players, paymentConfig) : null;

  const prizePool = computePrizePool(players, buyIn, rebuyConfig.enabled ? rebuyConfig.rebuyCost : undefined,
    addOnConfig.enabled ? addOnConfig.cost : undefined, rebuyConfig.separatePot, payout);

  const nameSizeClass = (() => {
    const maxLen = players.reduce((max, p) => Math.max(max, p.name.length), 0);
    if (maxLen <= 8) return 'text-sm';
    if (maxLen <= 12) return 'text-xs';
    return 'text-xs';
  })();

  const chipLeaderId = findChipLeader(players);
  const hasAnyStacks = players.some((p) => p.chips !== undefined);
  const multiTableActive = !!tables?.length;
  const hasSeat = freeSeats({ players, tables, fieldLimit }) > 0;

  const progressive = progressiveBounties(players, bountyConfig);
  const money = (amount: number) => fromCents(amount).toLocaleString(language, moneyDigits) + ' ' + sym;
  const allActivePlayers = players.filter((p) => p.status === 'active');
  // Earlier entries still show their KO and prize, but only the last entry
  // represents the player in the standings.
  const entryNumbers = new Map<string, number>();
  const latestIds = new Map<string, string>();
  for (const player of players) {
    const original = player.originalPlayerId ?? player.id;
    const previous = latestIds.get(original);
    entryNumbers.set(player.id, previous ? (entryNumbers.get(previous) ?? 0) + 1 : 1);
    latestIds.set(original, player.id);
  }
  const allEliminatedPlayers = [...players]
    .filter((p) => p.status === 'eliminated')
    .sort((a, b) => (a.placement ?? 0) - (b.placement ?? 0));

  // Player search filter (shown when 10+ total players)
  const searchRef = useRef<HTMLInputElement>(null);
  const [playerFilter, setPlayerFilter] = useState('');
  const [scope, setScope] = useState('');
  // Keep settled rows under the pointer until this payment view closes.
  const [paidHere, setPaidHere] = useState<string[]>([]);
  const [clearing, setClearing] = useState<Player>();
  const [returning, setReturning] = useState<Player>();
  const seat = returning && tables?.length ? seatPlayerAtSmallestTable(tables, players, returning.id) : null;
  const returnSeat = seat ? tables?.find(table => table.id === seat.tableId)?.name + ' · #' + seat.seatNumber : t('desk.single');
  const returnCost = returning && computePlayerDue({ ...returning, rebuys: 0, addOn: false }, paymentConfig);
  const closePayments = () => {
    setClearing(undefined);
    setPaidHere([]);
    setShowPayments(false);
  };
  const showFilter = players.length >= 10;
  const filterLower = showFilter ? playerFilter.trim().toLowerCase() : '';
  const tableFilter = tables?.find(table => table.status === 'active' && 'table-' + table.id === scope);
  const matches = (p: Player, payments = false) => {
    if (!showFilter) return true;
    if (filterLower && !p.name.toLowerCase().includes(filterLower)) return false;
    if (scope === 'open') return (payments && paidHere.includes(p.id)) || computePlayerOpen(p, paymentConfig) > 0;
    if (scope === 'active' || scope === 'eliminated') return p.status === scope;
    return !tableFilter || tableFilter.seats.some(seat => seat.playerId === p.id);
  };
  const activePlayers = allActivePlayers.filter(p => matches(p));
  const eliminatedPlayers = allEliminatedPlayers.filter(p => matches(p));

  const handleEliminate = (playerId: string, eliminatedBy: string | null = null) => {
    if (locked) return;
    if (bountyConfig.enabled && !eliminatedBy && allActivePlayers.length > 2) {
      setEliminatingId(playerId);
      return;
    }
    // At heads-up the only possible eliminator is the proposed winner.
    const headsUp = allActivePlayers.length === 2;
    if (!headsUp) lock();
    setEliminatingId(null);
    onEliminatePlayer(playerId, headsUp && bountyConfig.enabled
      ? allActivePlayers.find(p => p.id !== playerId)!.id
      : eliminatedBy);
  };

  const cancelElimination = () => {
    setEliminatingId(null);
  };

  return (
    <>
    <div className="space-y-4" onKeyDown={e => {
      if (!showFilter || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement;
      const fromSearch = target === searchRef.current;
      if (!fromSearch && !target.hasAttribute('data-roster-row')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        searchRef.current?.focus();
        setPlayerFilter('');
        return;
      }
      if (!['ArrowDown', 'ArrowUp'].includes(e.key) && !(fromSearch && e.key === 'Enter')) return;
      e.preventDefault();
      const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-roster-row]'));
      const i = items.indexOf(target);
      const next = e.key === 'ArrowUp' ? (fromSearch ? items.length - 1 : i - 1) : i + 1;
      (items[next] ?? searchRef.current)?.focus();
    }}>
      {/* Add-On info banner (shown after rebuy phase ends) */}
      {addOnWindowOpen && allActivePlayers.some(p => !p.addOn) && (
        <div className="px-3 py-2 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700/40 rounded-lg">
          <p className="text-amber-700 dark:text-amber-300 text-sm font-medium">
            {t('playerPanel.addOnAvailable')}
          </p>
          <p className="text-amber-800 dark:text-amber-300 text-xs mt-0.5">
            {addOnConfig.cost.toLocaleString(language)} {sym} → +{addOnConfig.chips.toLocaleString(language)} {t('unit.chips')}
          </p>
        </div>
      )}

      {/* Stack Tracking */}
      {onInitStacks && onClearStacks && (
        <div className="flex items-center justify-between">
          <h3 className="text-2xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
            {t('playerPanel.stackTracking')}
          </h3>
          <div className="flex gap-1">
            {!hasAnyStacks ? (
              <button
                onClick={onInitStacks}
                className="min-h-11 min-w-11 px-2.5 py-1 rounded-md text-2xs font-medium bg-gray-100 dark:bg-gray-800/60 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 transition-colors border border-gray-200 dark:border-gray-700/40"
              >
                {t('playerPanel.initStacks')}
              </button>
            ) : (
              <button
                onClick={onClearStacks}
                className="min-h-11 min-w-11 px-2.5 py-1 rounded-md text-2xs font-medium bg-gray-100 dark:bg-gray-800/60 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 transition-colors border border-gray-200 dark:border-gray-700/40"
              >
                {t('playerPanel.clearStacks')}
              </button>
            )}
          </div>
        </div>
      )}

      {showFilter && <p id="roster-keys" className="sr-only">{t('desk.keys')}</p>}
      {/* Player search filter */}
      {showFilter && (
        <input
          type="text"
          ref={searchRef}
          aria-describedby="roster-keys"
          value={playerFilter}
          onChange={(e) => { setClearing(undefined); setReturning(undefined); setPlayerFilter(e.target.value); }}
          placeholder={t('playerPanel.searchPlayers')}
          aria-label={t('playerPanel.searchPlayers')}
          className="w-full min-h-11 px-2 py-1 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] mb-2"
        />
      )}

      {showFilter && (
        <select className="desk-field mb-2 dark:text-gray-100" aria-label={t('desk.filter')} value={scope} onChange={e => { setPaidHere([]); setClearing(undefined); setScope(e.target.value); }}>
          <option value="">{t('desk.all')}</option>
          <option value="active">{t('desk.seated')}</option>
          <option value="eliminated">{t('desk.out')}</option>
          {onTogglePaid && <option value="open">{t('desk.open')}</option>}
          {tables?.filter(table => table.status === 'active').map(table =>
            <option key={table.id} value={'table-' + table.id}>{table.name}</option>)}
        </select>
      )}

      {!showPayments && paymentSummary && paymentSummary.openCount > 0 &&
        <button className="desk-btn w-full mb-2 text-xs" data-testid="open-reminder"
          title={t('home.payments')} onClick={() => setShowPayments(true)}>
          {t(paymentSummary.openCount === 1 ? 'home.single' : 'home.balance', {
            amount: paymentSummary.open.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + sym,
            n: paymentSummary.openCount,
          })}
        </button>}
      {/* Payment tracking (cash box) */}
      {showPayments && onTogglePaid && paymentSummary && (
        <section className="space-y-1.5" aria-label={t('payments.title')} data-testid="payments-panel">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-2xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
              💶 {t('payments.title')}
            </h3>
            <button type="button" className="desk-btn order-last shrink-0" aria-label={t('common.close')}
              onClick={closePayments}>×</button>
            <span className="text-xs tabular-nums text-gray-700 dark:text-gray-300">
              {paymentSummary.open > 0
                ? t('payments.openSummary', { amount: `${paymentSummary.open.toLocaleString(language, moneyDigits)} ${sym}`, n: paymentSummary.openCount })
                : t('payments.allPaid')}
            </span>
          </div>
          <ul className="space-y-1" role="list">
            {players.filter(p => matches(p, true)).map(player => {
              const name = player.originalPlayerId || player.reEntryCount
                ? t('settle.entry', { name: player.name, n: entryNumbers.get(player.id) ?? 1 }) : player.name;
              const open = computePlayerOpen(player, paymentConfig);
              const due = computePlayerDue(player, paymentConfig);
              return (
                <li key={player.id} className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-gray-100/60 dark:bg-gray-800/30">
                  <span className={`text-sm min-w-0 break-words ${player.status === 'eliminated' ? 'text-gray-500 dark:text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                    {name}
                  </span>
                  <button
                    type="button"
                    disabled={!open && !player.paidAmount}
                    onClick={() => {
                      setClearing(open > 0 || clearing === player ? undefined : player);
                      if (open > 0) {
                        if (scope === 'open') setPaidHere(ids => [...ids, player.id]);
                        onTogglePaid(player.id);
                      }
                    }}
                    data-testid={`pay-toggle-${player.id}`}
                    aria-pressed={open === 0}
                    aria-label={open > 0
                      ? t('payments.markPaid', { name, amount: `${open.toLocaleString(language, moneyDigits)} ${sym}` })
                      : t('payments.markOpen', { name })}
                    className={`min-h-11 shrink-0 px-2.5 rounded-md text-xs font-semibold tabular-nums border ${
                      open > 0
                        ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700/50'
                        : 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700/50'
                    }`}
                  >
                    {open > 0
                      ? `${t('payments.open')} ${open.toLocaleString(language, moneyDigits)} ${sym}`
                      : `✓ ${due.toLocaleString(language, moneyDigits)} ${sym}`}
                  </button>
                  {clearing === player && !open && <div className="w-full space-y-1">
                    <button className="desk-primary text-sm break-words" data-testid="confirm-clear-entry"
                      onClick={() => { setClearing(undefined); onTogglePaid(player.id, 'clear'); }}>
                      {t('desk.clearEntry', { name, amount: (player.paidAmount ?? 0).toLocaleString(language, moneyDigits) + ' ' + sym })}
                    </button>
                    <button className="desk-btn" onClick={() => setClearing(undefined)}>{t('app.cancel')}</button>
                  </div>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Active Players */}
      <div>
        <div className="space-y-1">
          <h3 className="text-2xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
            {t('playerPanel.activePlayers')} ({filterLower || (showFilter && scope) ? `${activePlayers.length} / ` : ''}{allActivePlayers.length})
          </h3>
          <div className="flex flex-wrap items-center gap-1">
            {lateRegOpen && onAddLatePlayer && (
              <button
                onClick={() => setLateName(lateName === null ? '' : null)}
                aria-expanded={lateName !== null && hasSeat}
                disabled={!hasSeat}
                className="disabled:opacity-50 min-w-11 min-h-11 px-2 py-1 rounded-md text-xs font-medium transition-colors"
                style={{ backgroundColor: 'color-mix(in srgb, var(--accent-500) 15%, transparent)', color: 'var(--accent-text)', border: '1px solid color-mix(in srgb, var(--accent-500) 30%, transparent)' }}
                title={t('lateReg.addPlayer')}
              >
                + {t('lateReg.addPlayer')}
              </button>
            )}
            {onTogglePaid && (
              <button
                onClick={() => showPayments ? closePayments() : setShowPayments(true)}
                aria-pressed={showPayments}
                data-testid="payments-toggle"
                className={`min-w-11 min-h-11 px-2 py-1 rounded-md text-xs font-medium transition-colors border ${
                  showPayments
                    ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700/40'
                    : 'bg-gray-100 dark:bg-gray-800/60 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700/40'
                }`}
                title={t('payments.title')}
              >
                💶{paymentSummary && paymentSummary.openCount > 0 ? ` ${paymentSummary.openCount}` : ''}
              </button>
            )}
            {onToggleDealerBadges && (
              <button
                onClick={onToggleDealerBadges}
                className={`min-w-11 min-h-11 px-2 py-1 rounded-md text-xs font-medium transition-colors border ${
                  showDealerBadges
                    ? 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 border-red-300 dark:border-red-700/40'
                    : 'bg-gray-100 dark:bg-gray-800/60 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700/40'
                }`}
                title={t('playerPanel.dealer')}
                aria-label={`D – ${t('playerPanel.dealer')}`}
                aria-pressed={showDealerBadges}
              >
                D
              </button>
            )}
            {showDealerBadges && allActivePlayers.length > 1 && (
              <button
                onClick={onAdvanceDealer}
                className="min-w-11 min-h-11 px-2 py-1 rounded-md text-xs font-medium bg-gray-100 dark:bg-gray-800/60 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 transition-colors border border-gray-200 dark:border-gray-700/40"
                title={t('playerPanel.advanceDealer')}
                aria-label={`D → ${t('playerPanel.advanceDealer')}`}
              >
                D {String.fromCodePoint(0x2192)}
              </button>
            )}
            {/* More actions popover */}
            <div className="relative">
              <button
                ref={moreActionsRef}
                onClick={() => setShowMoreActions(prev => !prev)}
                className="min-w-11 min-h-11 px-2 py-1 rounded-md text-xs font-medium bg-gray-100 dark:bg-gray-800/60 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 transition-colors border border-gray-200 dark:border-gray-700/40"
                title={t('controls.moreActions')}
                aria-label={t('controls.moreActions')}
                aria-expanded={showMoreActions}
              >
                {String.fromCodePoint(0x22EF)}
              </button>
              {showMoreActions && (
                <div className="absolute right-0 top-full mt-1 z-30 min-w-[140px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700/40 rounded-lg shadow-lg shadow-gray-300/30 dark:shadow-black/30 py-1 animate-fade-in">
                  <button
                    onClick={() => {
                      if (canUseSidePot === false && onOpenFeatureGate) {
                        onOpenFeatureGate('sidePot');
                      } else {
                        setShowSidePot(true);
                      }
                      closeMoreActions();
                    }}
                    className="w-full min-h-11 text-left px-3 py-1.5 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    {t('sidePot.title')}
                  </button>
                  {onAcceptDeal && allActivePlayers.length >= 2 && allActivePlayers.length <= 6 && (
                    <button
                      onClick={() => { closeMoreActions(); setShowDealMaker(true); }}
                      className="w-full min-h-11 text-left px-3 py-1.5 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
                    >
                      {t('deal.button')}
                    </button>
                  )}
                  {onShowPayoutOverlay && (
                    <button
                      onClick={() => { closeMoreActions(); onShowPayoutOverlay(); }}
                      className="w-full min-h-11 text-left px-3 py-1.5 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
                    >
                      {t('payout.overlay.title')}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        {!hasSeat && (lateRegOpen || allEliminatedPlayers.some(p => canReinstate(p, players))) && (
          <p role="status" className="mt-2 text-xs text-amber-800 dark:text-amber-300">{t('lateReg.full')}</p>
        )}
        {hasSeat && lateRegOpen && onAddLatePlayer && lateName !== null && (
          <form
            className="my-2 space-y-2 rounded-lg bg-gray-100 p-2 dark:bg-gray-800"
            onSubmit={event => {
              event.preventDefault();
              if (!lateName.trim() || duplicateLateName) return;
              onAddLatePlayer(lateName.trim());
              setLateName(null);
              setPlayerFilter('');
            }}
          >
            <label className="block text-xs text-gray-700 dark:text-gray-200">
              {t('lateReg.name')}
              <input
                value={lateName}
                onChange={event => setLateName(event.target.value)}
                maxLength={50}
                required
                aria-invalid={duplicateLateName}
                className="mt-1 w-full min-h-11 rounded-lg bg-white px-2 text-base text-gray-900 dark:bg-gray-900 dark:text-white"
              />
            </label>
            {duplicateLateName && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{t('lateReg.duplicate')}</p>}
            <div className="flex flex-wrap gap-2 text-sm">
              <button type="submit" disabled={!lateName.trim() || duplicateLateName}
                className="min-h-11 rounded-lg bg-accent-700 px-3 text-white disabled:opacity-50">
                {t('lateReg.register')}
              </button>
              <button type="button" onClick={() => setLateName(null)}
                className="min-h-11 px-2 text-gray-700 dark:text-gray-200">
                {t('app.cancel')}
              </button>
            </div>
          </form>
        )}
        <ul className="mt-1 space-y-1" role="list">
          {activePlayers.map((player) => {
            const pko = progressive?.get(player.id);
            const seatIndex = players.indexOf(player);
            const isDealer = seatIndex === dealerIndex;
            return (
            <li
              key={player.id}
              data-roster-row="" tabIndex={-1}
              className="px-2.5 py-1 bg-gray-100/60 dark:bg-gray-800/30 rounded-xl border border-gray-200/40 dark:border-gray-700/15 transition-all duration-200 hover:bg-gray-100/90 dark:hover:bg-gray-800/50 hover:border-gray-300/60 dark:hover:border-gray-600/30 hover:shadow-sm"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-gray-600 dark:text-gray-400 text-xs shrink-0">#{seatIndex + 1}</span>
                {showDealerBadges !== false && isDealer && (
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-600 text-white text-2xs font-bold shrink-0 ring-2 ring-red-500/30">D</span>
                )}
                <span className={`${nameSizeClass} text-gray-800 dark:text-gray-200 wrap-anywhere`}>
                  {player.name}
                </span>
                {player.reEntryCount != null && player.reEntryCount > 0 && (
                  <span className="text-2xs text-purple-800 dark:text-purple-300 shrink-0">(RE×{player.reEntryCount})</span>
                )}
                {multiTableActive && (() => {
                  const info = findPlayerSeat(tables!, player.id);
                  return info ? (
                    <span className="max-w-[45%] truncate text-2xs text-gray-600 dark:text-gray-400" title={info.table.name}>
                      {info.table.name} · {t('multiTable.seatShort', { n: info.seat.seatNumber })}
                    </span>
                  ) : <span className="shrink-0 text-xs text-amber-800 dark:text-amber-300">{t('multiTable.unseated')}</span>;
                })()}
                {chipLeaderId === player.id && (
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-gray-900 text-2xs font-bold shrink-0 ring-2 ring-amber-400/30" title={t('playerPanel.chipLeader')}>C</span>
                )}
                {bountyConfig.enabled && player.knockouts > 0 && (
                  <span className="text-xs text-amber-800 dark:text-amber-400 shrink-0 ml-auto">
                    {player.knockouts} KO
                  </span>
                )}
                {pko && (
                  <span className="basis-full text-xs text-amber-800 dark:text-amber-300 tabular-nums wrap-anywhere">
                    {t('pko.head', { amount: money(pko.headCents) })}
                    {pko.earnedCents > 0 && ' · ' + t('pko.secured', { amount: money(pko.earnedCents) })}
                  </span>
                )}
                {!rebuyActive && player.rebuys > 0 && (
                  <span className="inline-block rounded-full px-1.5 text-xs font-medium shrink-0" style={{ backgroundColor: 'color-mix(in srgb, var(--accent-500) 15%, transparent)', color: 'var(--accent-text)' }}>
                    {player.rebuys} RB
                  </span>
                )}
                {player.chips !== undefined && (
                  <span className="text-xs text-gray-600 dark:text-gray-400 font-mono shrink-0 ml-auto">
                    {player.chips.toLocaleString(language)}
                  </span>
                )}
              </div>
              {allActivePlayers.length > 1 && (
                <button
                  onClick={() => handleEliminate(player.id)}
                  disabled={locked}
                  className="min-h-11 min-w-11 px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-800 text-red-700 dark:text-red-300 text-xs font-medium transition-colors border border-red-300 dark:border-red-800/30 hover:border-red-400 dark:hover:border-red-700/50 disabled:opacity-50"
                  title={t('playerPanel.eliminateTooltip')}
                >
                  {t('playerPanel.eliminate')}
                </button>
              )}
              </div>

              {/* Stack edit row */}
              {player.chips !== undefined && onUpdateStack && (
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="text-2xs text-gray-600 dark:text-gray-400">{t('playerPanel.stack')}</span>
                  <NumberStepper
                    label={`${t('playerPanel.stack')} ${player.name}`}
                    value={player.chips}
                    onChange={(v) => onUpdateStack(player.id, v)}
                    min={0}
                    step={100}
                    inputClassName="w-20"
                  />
                </div>
              )}

              {/* Controls row — below name */}
              {(rebuyActive || addOnWindowOpen) && <div className="flex flex-wrap items-center gap-1.5 mt-1">
                {/* Rebuy controls (only during active rebuy phase) */}
                {rebuyActive && (
                  <div className="flex items-center gap-1" title={t('app.rebuy')}>
                    <span className="text-2xs text-gray-600 dark:text-gray-400">RB</span>
                    <button
                      onClick={() =>
                        onUpdateRebuys(player.id, Math.max(0, player.rebuys - 1))
                      }
                      disabled={player.rebuys <= 0}
                      className="w-11 h-11 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      aria-label={t('accessibility.decrease')}
                    >
                      -
                    </button>
                    <span className="text-gray-900 dark:text-white text-xs font-mono w-4 text-center">
                      {player.rebuys}
                    </span>
                    <button
                      onClick={() =>
                        onUpdateRebuys(player.id, player.rebuys + 1)
                      }
                      disabled={!canPlayerRebuy(player, rebuyConfig)}
                      className="w-11 h-11 rounded-lg text-white text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      style={{ backgroundColor: 'var(--accent-700)' }}
                      aria-label={t('accessibility.increase')}
                    >
                      +
                    </button>
                  </div>
                )}

                {/* Add-On toggle (only after rebuy phase ends) */}
                {addOnWindowOpen && (
                  <button
                    onClick={() => onUpdateAddOn(player.id, !player.addOn)}
                    className={`min-h-11 min-w-11 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      player.addOn
                        ? ''
                        : 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-400'
                    }`}
                    style={player.addOn ? { backgroundColor: 'color-mix(in srgb, var(--accent-500) 20%, transparent)', color: 'var(--accent-text)' } : undefined}
                    title={t('app.addOn')}
                  >
                    {player.addOn ? '✓ AO' : 'AO'}
                  </button>
                )}

              </div>}
              {/* Bounty elimination dialog */}
              {eliminatingId === player.id && bountyConfig.enabled && (
                <div className="mt-2 px-3 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700/40 rounded-lg space-y-2">
                  <p className="text-sm text-amber-700 dark:text-amber-300 font-medium">
                    {t('playerPanel.whoEliminated', { name: player.name })}
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {allActivePlayers
                      .filter((p) => p.id !== eliminatingId)
                      .map((p) => (
                        <button
                          key={p.id}
                          onClick={() => handleEliminate(player.id, p.id)}
                          disabled={locked}
                          className="min-h-11 min-w-11 max-w-full break-all px-3 py-2 rounded-lg bg-white dark:bg-gray-800 hover:bg-amber-100 dark:hover:bg-amber-900/30 text-sm font-medium text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700/40 hover:border-amber-400 dark:hover:border-amber-600/50 transition-all duration-150 active:scale-[0.95]"
                        >
                          {p.name}
                        </button>
                      ))}
                  </div>
                  <button
                    onClick={cancelElimination}
                    className="min-h-11 w-full px-2 py-1.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    {t('app.cancel')}
                  </button>
                </div>
              )}
            </li>
            );
          })}
        </ul>
      </div>

      {/* Eliminated Players */}
      {eliminatedPlayers.length > 0 && (
        <div>
          <h3 className="text-2xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
            {t('playerPanel.eliminated')}
          </h3>
          <ul className="mt-1 space-y-1" role="list">
            {eliminatedPlayers.map((player) => (
                <li
                  key={player.id}
                  data-roster-row="" tabIndex={-1}
                  className="px-3 py-1.5 bg-gray-100/50 dark:bg-gray-800/20 rounded-lg space-y-0.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs text-gray-600 dark:text-gray-400 font-bold w-6 text-right shrink-0">
                      {latestIds.get(player.originalPlayerId ?? player.id) === player.id ? `${player.placement}.` : '–'}
                    </span>
                    <span className={`${nameSizeClass} text-gray-600 dark:text-gray-400 line-through truncate`}>
                      {player.originalPlayerId || player.reEntryCount
                        ? t('settle.entry', { name: player.name, n: entryNumbers.get(player.id) ?? 1 }) : player.name}
                    </span>
                  </div>
                  <div className="flex items-center flex-wrap gap-1.5">
                    {bountyConfig.enabled && (
                      <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                        {player.knockouts > 0 && (
                          <span className="text-amber-800 dark:text-amber-300">
                            {player.knockouts} KO
                          </span>
                        )}
                        {player.eliminatedBy && (
                          <span>
                            {t('playerPanel.by')} {players.find((p) => p.id === player.eliminatedBy)?.name ?? '?'}
                            {player.mysteryBountyAward !== undefined && ` · ${player.mysteryBountyAward.toLocaleString(language, moneyDigits)} ${sym}`}
                          </span>
                        )}
                      </div>
                    )}
                    {progressive && player.knockouts > 0 && (
                      <span className="text-xs text-amber-800 dark:text-amber-300 tabular-nums">
                        {t('pko.secured', { amount: money(progressive.get(player.id)!.earnedCents) })}
                      </span>
                    )}
                    {onReEntryPlayer && lateRegOpen && canReEntry(player, rebuyConfig, players) && (
                      <button
                        onClick={() => setReturning(returning === player ? undefined : player)}
                        disabled={!hasSeat}
                        className="disabled:opacity-50 min-h-11 min-w-11 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200"
                        style={{ backgroundColor: 'color-mix(in srgb, var(--accent-600) 30%, transparent)', color: 'var(--accent-text)', border: '1px solid color-mix(in srgb, var(--accent-600) 20%, transparent)' }}
                        title={t('playerPanel.reEntryTooltip')}
                      >
                        {t('playerPanel.reEntry')}
                      </button>
                    )}
                    {canReinstate(player, players) && (
                      <button
                        onClick={() => onReinstatePlayer(player.id)}
                        disabled={!hasSeat}
                        className="disabled:opacity-50 min-h-11 min-w-11 px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 dark:bg-blue-900/40 dark:hover:bg-blue-800 dark:text-blue-200 text-xs font-medium transition-all duration-200 border border-blue-800/30"
                        title={t('playerPanel.reinstateTooltip')}
                      >
                        {t('playerPanel.reinstate')}
                      </button>
                    )}
                  </div>
                  {returning === player && onReEntryPlayer && lateRegOpen && canReEntry(player, rebuyConfig, players) &&
                    <div className="space-y-1">
                      <button className="desk-primary text-sm break-words" disabled={!hasSeat || (multiTableActive && !seat)}
                        onClick={() => { setReturning(undefined); onReEntryPlayer(player.id); }}>
                        {t('desk.confirmReturn')} · {t('settle.entry', { name: player.name, n: (entryNumbers.get(player.id) ?? 1) + 1 })}
                        {' · '}{returnSeat} · {returnCost?.toLocaleString(language, moneyDigits)} {sym}
                      </button>
                      <button className="desk-btn" onClick={() => setReturning(undefined)}>{t('app.cancel')}</button>
                    </div>}
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
    {showSidePot && (
      <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
        <SidePotCalculator onClose={() => setShowSidePot(false)} onResultChange={onSidePotResultChange} tournamentPlayers={players} />
      </Suspense></SectionErrorBoundary>
    )}
    {showDealMaker && onAcceptDeal && (
      <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
        <DealMaker
          key={JSON.stringify([prizePool, allActivePlayers.map(p => [p.id, p.chips])])}
          onClose={() => setShowDealMaker(false)}
          players={players}
          payout={payout}
          prizePool={prizePool}
          progressive={progressive}
          currency={currency}
          onAcceptDeal={(payoutMap, method) => { setShowDealMaker(false); onAcceptDeal(payoutMap, method); }}
        />
      </Suspense></SectionErrorBoundary>
    )}
    </>
  );
});
