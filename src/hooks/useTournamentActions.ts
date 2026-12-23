import { useCallback, useRef, useEffect, useLayoutEffect, useState } from 'react';
import type { TournamentConfig, TableMove, TournamentEvent } from '../domain/types';
import {
  canReEntry,
  computeEvenChop, computePrizePool, dealBudget, type Registration,
  freeSeats, resetSeatChecks,
  canReinstate,
  isLateRegistrationOpen,
  isPlayerNameTaken,
  shiftEliminationPlaces,
  remainingMysteryPool,
  computeNextPlacement,
  drawMysteryBounty,
  removePlayerFromTable,
  findTableToDissolve,
  dissolveTable,
  shouldMergeToFinalTable,
  mergeToFinalTable,
  balanceTables,
  seatPlayerAtSmallestTable,
  advanceDealer,
  generatePlayerId,
  initializePlayerStacks,
  reEnterPlayer,
  createEvent,
} from '../domain/logic';
import {
  announceTableMove,
  announceTableDissolution,
  announceMysteryBounty,
} from '../domain/speech';
import type { TranslationKey } from '../i18n/translations';
import { cents, fromCents } from '../domain/settlement';

type TranslationFn = (key: TranslationKey, params?: Record<string, string | number>) => string;

interface UseTournamentActionsParams {
  config: TournamentConfig;
  setConfig: React.Dispatch<React.SetStateAction<TournamentConfig>>;
  mode: 'setup' | 'game' | 'league';
  settings: { voiceEnabled: boolean };
  t: TranslationFn;
  setRecentTableMoves: React.Dispatch<React.SetStateAction<TableMove[]>>;
  currentLevelIndex: number;
  onAppendEvent: (event: TournamentEvent) => void;
  onReconcileUndo?: ((queue?: Registration[]) => void) | undefined;
  /** Push a snapshot onto the undo stack before a mutation. */
  onPushUndo?: (actionKey: string) => void;
}

export function useTournamentActions({
  config,
  setConfig,
  mode,
  settings,
  t,
  setRecentTableMoves,
  currentLevelIndex,
  onAppendEvent,
  onPushUndo,
  onReconcileUndo,
}: UseTournamentActionsParams) {
  // Stable ref for push-undo callback (avoids re-creating all action callbacks on undo stack change)
  const pushUndoRef = useRef(onPushUndo);
  useEffect(() => {
    pushUndoRef.current = onPushUndo;
  }); // Intentionally no deps — sync ref on every render
  const pushUndo = useCallback((actionKey: string) => {
    pushUndoRef.current?.(actionKey);
  }, []);

  // Stable refs for values needed inside setConfig updater (avoids stale closures in concurrent mode)
  const onAppendEventRef = useRef(onAppendEvent);
  useEffect(() => { onAppendEventRef.current = onAppendEvent; });
  const currentLevelIndexRef = useRef(currentLevelIndex);
  useEffect(() => { currentLevelIndexRef.current = currentLevelIndex; });

  // --- Stack tracking handlers ---
  const updatePlayerStack = useCallback((playerId: string, chips: number) => {
    pushUndo('undo.actions.updateStack');
    setConfig((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, chips } : p,
      ),
    }));
  }, [setConfig, pushUndo]);

  const initStacks = useCallback(() => {
    pushUndo('undo.actions.initStacks');
    setConfig((prev) => ({
      ...prev,
      players: initializePlayerStacks(
        prev.players,
        prev.startingChips,
        prev.rebuy.enabled ? prev.rebuy.rebuyChips : 0,
        prev.addOn.enabled ? prev.addOn.chips : 0,
      ),
    }));
  }, [setConfig, pushUndo]);

  const clearStacks = useCallback(() => {
    pushUndo('undo.actions.clearStacks');
    setConfig((prev) => ({
      ...prev,
      players: prev.players.map((p) => ({ ...p, chips: undefined, chipsBeforeElimination: undefined })),
    }));
  }, [setConfig, pushUndo]);

  // --- Rebuy update handler ---
  const updatePlayerRebuys = useCallback((playerId: string, newCount: number) => {
    const player = config.players.find(p => p.id === playerId);
    if (!player || player.rebuys === newCount || !Number.isSafeInteger(newCount) || newCount < 0) return;
    pushUndo('undo.actions.rebuy');
    const diff = newCount - player.rebuys;
    const timestamp = Date.now();
    for (let i = 0; i < diff; i++) {
      onAppendEventRef.current(createEvent('rebuy_taken', currentLevelIndexRef.current, { playerId }));
    }
    setConfig((prev) => {
      return {
        ...prev,
        players: prev.players.map((p) => {
          if (p.id !== playerId) return p;
          const updated = { ...p, rebuys: newCount };
          // Track rebuy timestamps
          if (diff > 0) {
            const timestamps = [...(p.rebuyTimestamps ?? [])];
            for (let i = 0; i < diff; i++) timestamps.push(timestamp);
            updated.rebuyTimestamps = timestamps;
          }
          if (p.chips !== undefined && diff !== 0) {
            updated.chips = Math.max(0, p.chips + diff * prev.rebuy.rebuyChips);
          }
          return updated;
        }),
      };
    });
  }, [config.players, setConfig, pushUndo]);

  // --- Add-on update handler ---
  const updatePlayerAddOn = useCallback((playerId: string, hasAddOn: boolean) => {
    if (config.players.find(p => p.id === playerId)?.addOn === hasAddOn) return;
    pushUndo('undo.actions.addOn');
    setConfig((prev) => ({
      ...prev,
      players: prev.players.map((p) => {
        if (p.id !== playerId) return p;
        const updated = { ...p, addOn: hasAddOn };
        if (p.chips !== undefined) {
          updated.chips = hasAddOn
            ? p.chips + prev.addOn.chips
            : Math.max(0, p.chips - prev.addOn.chips);
        }
        return updated;
      }),
    }));
    if (hasAddOn) {
      onAppendEvent(createEvent('addon_taken', currentLevelIndex, { playerId }));
    }
  }, [config.players, setConfig, pushUndo, currentLevelIndex, onAppendEvent]);

  // --- Advance dealer ---
  const handleAdvanceDealer = useCallback(() => {
    pushUndo('undo.actions.advanceDealer');
    setConfig((prev) => ({
      ...prev,
      dealerIndex: advanceDealer(prev.players, prev.dealerIndex),
    }));
    onAppendEvent(createEvent('dealer_advanced', currentLevelIndex, {}));
  }, [setConfig, pushUndo, currentLevelIndex, onAppendEvent]);

  // A rendered preview authorizes one mutation. Consume it before emitting
  // events or changing undo history, even if React has not rendered again yet.
  const available = useRef<TournamentConfig | null>(null);
  useLayoutEffect(() => {
    available.current = config;
    return () => { available.current = null; };
  }, [config]);

  const changeDesk = useCallback((next: TournamentConfig) => {
    if (available.current !== config || next === config || !config.desk ||
        next.desk?.tournament !== config.desk.tournament) return;
    available.current = null;
    // Snapshots only contain players and tables. Never let undo erase a receipt.
    if (next.desk.rows !== config.desk.rows || next.players !== config.players) onReconcileUndo?.();
    else if (next.desk.queue !== config.desk.queue) onReconcileUndo?.(next.desk.queue);
    if (next.players.length > config.players.length) {
      const player = next.players[next.players.length - 1]!;
      onAppendEvent(createEvent('late_registration', currentLevelIndex,
        { playerId: player.id, playerName: player.name }));
    }
    setConfig(prev => prev === config ? next : prev);
  }, [config, currentLevelIndex, onAppendEvent, onReconcileUndo, setConfig]);

  // Commit an admission only when the player can be seated. Failed attempts
  // must not change the prize pool or leave events and undo entries behind.
  const admitPlayer = useCallback((
    players: TournamentConfig['players'], playerId: string, action: string, event: TournamentEvent,
  ) => {
    let tables = config.tables;
    if (available.current !== config || !freeSeats(config)) return;
    if (tables?.length) {
      const result = seatPlayerAtSmallestTable(tables, players, playerId);
      if (!result) return;
      tables = result.tables;
    }
    const tracked = event.type !== 'player_reinstated' && config.players.some(p => p.chips !== undefined);
    const seatedPlayers = tracked
      ? players.map(p => p.id === playerId ? { ...p, chips: config.startingChips } : p)
      : players;
    available.current = null;
    pushUndo(action);
    setConfig(prev => prev === config ? { ...prev, players: seatedPlayers, tables, desk: resetSeatChecks(prev.desk) } : prev);
    onAppendEvent(event);
  }, [config, onAppendEvent, pushUndo, setConfig]);

  const addLatePlayer = useCallback((inputName?: string) => {
    if (!isLateRegistrationOpen(config, currentLevelIndex, config.levels)) return;
    const name = inputName === undefined
      ? t('playerManager.playerN', { n: config.players.length + 1 })
      : inputName.trim().slice(0, 50);
    if (!name || isPlayerNameTaken(name, config.players) ||
        config.desk?.queue.some(q => q.name.toLowerCase() === name.toLowerCase())) return;
    const id = generatePlayerId();
    const players = [...shiftEliminationPlaces(config.players), {
      id, name, rebuys: 0, addOn: false, status: 'active' as const,
      placement: null, eliminatedBy: null, knockouts: 0,
    }];
    admitPlayer(players, id, 'undo.actions.lateRegistration',
      createEvent('late_registration', currentLevelIndex, { playerId: id, playerName: name }));
  }, [admitPlayer, config, currentLevelIndex, t]);

  const handleReEntry = useCallback((playerId: string) => {
    if (!isLateRegistrationOpen(config, currentLevelIndex, config.levels)) return;
    const player = config.players.find(p => p.id === playerId);
    if (!player || !canReEntry(player, config.rebuy, config.players)) return;
    const players = reEnterPlayer(config.players, playerId);
    if (players === config.players) return;
    const id = players[players.length - 1]!.id;
    admitPlayer(players, id, 'undo.actions.reEntry',
      createEvent('re_entry', currentLevelIndex, { playerId: id, originalPlayerId: player.originalPlayerId ?? player.id }));
  }, [admitPlayer, config, currentLevelIndex]);

  const reinstatePlayer = useCallback((playerId: string) => {
    const player = config.players.find(p => p.id === playerId);
    if (!player || !canReinstate(player, config.players)) return;
    const award = config.bounty.type === 'progressive' ? 0
      : config.bounty.type === 'mystery' ? player.mysteryBountyAward ?? 0 : config.bounty.amount;
    const players = shiftEliminationPlaces(config.players, player.placement).map(p => {
      if (p.id === playerId) {
        return {
          ...p, status: 'active' as const, placement: null, eliminatedBy: null,
          eliminatedAt: undefined, mysteryBountyAward: undefined,
          chips: p.chipsBeforeElimination ?? p.chips, chipsBeforeElimination: undefined,
        };
      }
      if (p.id === player.eliminatedBy) {
        return {
          ...p, knockouts: Math.max(0, p.knockouts - 1),
          bountyEarned: fromCents(Math.max(0, cents(p.bountyEarned ?? 0) - (config.bounty.enabled ? cents(award) : 0))),
        };
      }
      return p;
    });
    admitPlayer(players, playerId, 'undo.actions.reinstate',
      createEvent('player_reinstated', currentLevelIndex, { playerId }));
  }, [admitPlayer, config, currentLevelIndex]);

  // --- Eliminate player handler ---
  const pendingTableMovesRef = useRef<TableMove[]>([]);
  const pendingDissolutionRef = useRef<string | null>(null);
  const commitElimination = useCallback((playerId: string, eliminatedBy: string | null) => {
    if (available.current !== config) return;
    available.current = null;
    pushUndo('undo.actions.eliminate');
    pendingTableMovesRef.current = [];
    pendingDissolutionRef.current = null;
    // Resolve the action once. React may replay a state updater in StrictMode.
    const prev = config;
    const actualPlacement = computeNextPlacement(prev.players);
    onAppendEventRef.current(createEvent('player_eliminated', currentLevelIndexRef.current, {
      playerId,
      eliminatorId: eliminatedBy,
      placement: actualPlacement,
    }));

    // Keep the entry fee and the initial pool unchanged. Undo and recovery
    // both restore player snapshots, including the prize drawn for this KO.
    const pool = prev.bounty.enabled && prev.bounty.type === 'mystery' && eliminatedBy
      ? remainingMysteryPool(prev.bounty, prev.players)
      : [];
    const mysteryBountyAward = pool.length ? drawMysteryBounty(pool).amount : undefined;
    // PKO awards are derived from KO links, including later corrections.
    const bountyInc = !prev.bounty.enabled || prev.bounty.type === 'progressive' ? 0
      : prev.bounty.type === 'mystery' ? mysteryBountyAward ?? 0 : prev.bounty.amount;
    const updatedPlayers = prev.players.map((p) => {
      if (p.id === playerId) {
        return {
          ...p, status: 'eliminated' as const, placement: actualPlacement, eliminatedBy, mysteryBountyAward,
          eliminatedAt: Date.now(), chipsBeforeElimination: p.chips, chips: p.chips !== undefined ? 0 : undefined,
        };
      }
      if (eliminatedBy && p.id === eliminatedBy) {
        return { ...p, knockouts: p.knockouts + 1, bountyEarned: fromCents(cents(p.bountyEarned ?? 0) + cents(bountyInc)) };
      }
      return p;
    });

    // Multi-table: remove eliminated player from their table + dissolution + balance
    let updatedTables = prev.tables;
    const allMoves: TableMove[] = [];

    if (updatedTables && updatedTables.length > 0) {
      updatedTables = removePlayerFromTable(updatedTables, playerId);

      if (!prev.desk?.manualTables) {
        const threshold = prev.multiTable?.dissolveThreshold ?? 3;

        // Check dissolution: dissolve tables below threshold
        let tableToDissolve = findTableToDissolve(updatedTables, updatedPlayers, threshold);
        while (tableToDissolve && !shouldMergeToFinalTable(updatedTables, updatedPlayers)) {
          pendingDissolutionRef.current = tableToDissolve.name;
          const dissResult = dissolveTable(updatedTables, updatedPlayers, tableToDissolve.id);
          if (dissResult.skipped.length) break;
          updatedTables = dissResult.tables;
          allMoves.push(...dissResult.moves);
          tableToDissolve = findTableToDissolve(updatedTables, updatedPlayers, threshold);
        }

        // Check for final table merge
        const activeTables = updatedTables.filter(t => t.status === 'active');
        if (activeTables.length > 1 && shouldMergeToFinalTable(updatedTables, updatedPlayers)) {
          const mergeResult = mergeToFinalTable(updatedTables, updatedPlayers, {
            redraw: prev.multiTable?.finalTableRedraw !== false,
          });
          updatedTables = mergeResult.tables;
          allMoves.push(...mergeResult.moves);
        }

        // Auto-balance if enabled
        if (prev.multiTable?.autoBalanceOnElimination !== false) {
          const balResult = balanceTables(updatedTables, updatedPlayers);
          updatedTables = balResult.tables;
          allMoves.push(...balResult.moves);
        }

      }
      if (allMoves.length > 0) {
        pendingTableMovesRef.current = allMoves;
      }
    }

    setConfig(current => ({
      ...current,
      players: updatedPlayers,
      tables: updatedTables,
      desk: resetSeatChecks(current.desk),
    }));
    if (mysteryBountyAward !== undefined && mode === 'game' && settings.voiceEnabled) {
      announceMysteryBounty(mysteryBountyAward, t, config.currency);
    }
  }, [config, setConfig, pushUndo, mode, settings.voiceEnabled, t]);

  // Both the roster and remote controllers can request the last KO. Keep it
  // outside the checkpoint, event log and bounty draw until the host approves.
  const [proposal, setProposal] = useState<{
    config: TournamentConfig;
    playerId: string;
    eliminatedBy: string | null;
    winner: string;
    runnerUp: string;
  }>();
  if (proposal && (proposal.config !== config || mode !== 'game')) setProposal(undefined);

  const eliminatePlayer = useCallback((playerId: string, eliminatedBy: string | null) => {
    if (mode !== 'game' || available.current !== config || proposal) return;
    const active = config.players.filter(p => p.status === 'active');
    const player = active.find(p => p.id === playerId);
    if (!player || active.length < 2) return;
    if (eliminatedBy !== null && !active.some(p => p.id === eliminatedBy && p !== player)) return;
    const progressive = config.bounty.enabled && config.bounty.type === 'progressive';
    if (active.length === 2) {
      const winner = active.find(p => p !== player)!;
      if (progressive) eliminatedBy = winner.id;
      setProposal(prev => prev ?? { config, playerId, eliminatedBy, winner: winner.name, runnerUp: player.name });
      return;
    }
    // A PKO needs an unambiguous recipient even on remote requests.
    if (progressive && !eliminatedBy) return;
    commitElimination(playerId, eliminatedBy);
  }, [config, mode, proposal, commitElimination]);

  // Process pending table moves from elimination handler (dissolution, balance, merge)
  useEffect(() => {
    if (pendingTableMovesRef.current.length === 0) return;
    const moves = pendingTableMovesRef.current;
    pendingTableMovesRef.current = [];
    setRecentTableMoves(prev => [...prev, ...moves]);
    if (settings.voiceEnabled) {
      if (pendingDissolutionRef.current) {
        announceTableDissolution(pendingDissolutionRef.current, t);
        pendingDissolutionRef.current = null;
      }
      for (const move of moves) {
        announceTableMove(move.playerName, move.toTableName, move.toSeat, t);
      }
    }
  }, [config.tables, settings.voiceEnabled, t, setRecentTableMoves]);

  /** Accept a deal: eliminate all active players with agreed payouts. */
  const acceptDeal = useCallback((payoutMap: Map<string, number>, method: string) => {
    const active = config.players.filter(p => p.status === 'active');
    if (available.current !== config || active.length < 2 || payoutMap.size !== active.length) return;
    const pool = computePrizePool(config.players, config.buyIn,
      config.rebuy.enabled ? config.rebuy.rebuyCost : undefined,
      config.addOn.enabled ? config.addOn.cost : undefined, config.rebuy.separatePot, config.payout);
    const { remaining } = dealBudget(config.payout, pool, active.length);
    let sum = 0;
    for (const player of active) {
      const amount = payoutMap.get(player.id);
      if (amount === undefined || !Number.isFinite(amount) || amount < 0 || fromCents(cents(amount)) !== amount) return;
      sum += cents(amount);
    }
    if (sum !== cents(remaining)) return;
    available.current = null;
    // A remainder cent on an automatic even split must not decide a league
    // win. Compare with the exact proposal so a negotiated change still counts.
    const sameWeights = method === 'even' || active.every(p => (p.chips ?? 0) === (active[0]?.chips ?? 0));
    const sharedFirst = sameWeights && computeEvenChop(active.length, remaining)
      .every(share => share.amount === payoutMap.get(active[share.playerIndex]!.id));
    pushUndo('deal.accepted');
    const timestamp = Date.now();
    setConfig((prev) => {
      if (prev !== config) return prev;
      const activePlayers = prev.players.filter((p) => p.status === 'active');
      // Assign placements: deal players share top places (1, 2, 3, ...),
      // sorted by payout descending, then by name for tie-breaking.
      const sorted = [...activePlayers].sort((a, b) => {
        const pa = payoutMap.get(a.id) ?? 0;
        const pb = payoutMap.get(b.id) ?? 0;
        return pb - pa || a.name.localeCompare(b.name);
      });
      // Shared placement for equal payouts (e.g. even chop → all place 1)
      const placementMap = new Map<string, number>();
      let currentPlace = 1;
      for (let i = 0; i < sorted.length; i++) {
        const payout = payoutMap.get(sorted[i]!.id) ?? 0;
        const prevPayout = i > 0 ? (payoutMap.get(sorted[i - 1]!.id) ?? 0) : null;
        if (prevPayout !== null && payout < prevPayout) {
          currentPlace = i + 1;
        }
        placementMap.set(sorted[i]!.id, currentPlace);
      }

      const updatedPlayers = prev.players.map((p) => {
        if (p.status !== 'active') return p;
        return {
          ...p,
          status: 'eliminated' as const,
          placement: sharedFirst ? 1 : placementMap.get(p.id) ?? null,
          eliminatedAt: timestamp,
          chips: p.chips !== undefined ? 0 : undefined,
          dealPayout: payoutMap.get(p.id),
        };
      });

      return { ...prev, players: updatedPlayers };
    });
    onAppendEvent(createEvent('deal_accepted', currentLevelIndex, { method }));
  }, [config, setConfig, pushUndo, onAppendEvent, currentLevelIndex]);

  return {
    changeDesk,
    updatePlayerStack,
    initStacks,
    clearStacks,
    updatePlayerRebuys,
    updatePlayerAddOn,
    handleAdvanceDealer,
    addLatePlayer,
    handleReEntry,
    reinstatePlayer,
    eliminatePlayer,
    finalElimination: proposal && {
      winner: proposal.winner,
      runnerUp: proposal.runnerUp,
      onCancel: () => setProposal(undefined),
      onConfirm: () => {
        setProposal(undefined);
        commitElimination(proposal.playerId, proposal.eliminatedBy);
      },
    },
    acceptDeal,
  };
}
