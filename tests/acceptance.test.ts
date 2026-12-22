import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import {
  admission, advanceLevel, booking, buildTournamentResult, scheduleToColorUpMap, computeSettlement,
  defaultConfig, defaultPlayers, defaultPointSystem, defaultSettings, finalizeTournament, freshTournament,
  generateColorUpSuggestion, getCached, getRemovedDenomIds, initStorage, journalCash, loadCheckpoint, markPaid, prepareField,
  recordPrize, register, resetStorage, restartTournament, saveCheckpoint, saveConfirmedPayout, saveLeague, startDesk,
} from '../src/domain/logic';
import { collectStartIssues } from '../src/domain/startValidation';
import type { TournamentConfig, TournamentEvent } from '../src/domain/types';
import { useTournamentActions } from '../src/hooks/useTournamentActions';
import { t } from '../src/i18n/translations';

// Reference ledger in cents, independent of the prize pool and placement algorithms.
// P01 buys one rebuy, P02 re-enters. In the 20-seat game P21 replaces the first bust (P20).
const rounds = [
  { seats: 8, tables: 0, deposits: 10, pool: 9500, prizes: [3800, 3800, 1900] },
  { seats: 20, tables: 0, deposits: 21, pool: 21000, prizes: [10500, 6300, 4200] },
  { seats: 48, tables: 6, deposits: 48, pool: 48000, prizes: [24000, 14400, 9600] },
  { seats: 96, tables: 12, deposits: 96, pool: 96000, prizes: [48000, 28800, 19200] },
] as const;
const name = (n: number) => 'P' + String(n).padStart(2, '0');

function setup(seats: number): TournamentConfig {
  const base = defaultConfig();
  const league = seats === 8;
  if (league) saveLeague({ id: 'L', name: 'Liga', pointSystem: defaultPointSystem(), createdAt: new Date().toISOString() });
  const plan = prepareField({
    ...base, name: 'Demo', buyIn: 10, leagueId: league ? 'L' : undefined,
    fieldLimit: seats === 96 ? 96 : seats === 20 ? 20 : 48,
    players: defaultPlayers(seats).map((p, i) => ({ ...p, id: name(i + 1), name: name(i + 1) })),
    levels: [
      { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
      { id: '2', type: 'break', durationSeconds: 300 },
      { id: '3', type: 'level', durationSeconds: 600, smallBlind: 100, bigBlind: 200 },
    ],
    chips: { enabled: true, colorUpEnabled: true, colorUpSchedule: [], denominations: [
      { id: 'red', value: 25, color: '#EF4444', label: 'Red' },
      { id: 'blue', value: 100, color: '#3B82F6', label: 'Blue' },
    ] },
    rebuy: { ...base.rebuy, enabled: league, rebuyCost: 5, reEntryEnabled: league, levelLimit: 1 },
    lateRegistration: { enabled: league || seats === 20, levelLimit: 1 },
  });
  plan.chips.colorUpSchedule = generateColorUpSuggestion(plan.levels, plan.chips.denominations);
  expect(collectStartIssues(plan, t)).toEqual([]);
  const game = freshTournament(plan);
  game.desk = startDesk('round', game.players);
  return game.players.reduce((state, player) => markPaid(state, player.id), game);
}

function checkSeats(config: TournamentConfig) {
  const tables = config.tables?.filter(table => table.status === 'active') ?? [];
  if (config.tables?.length) {
    const seated = tables.flatMap(table => table.seats.map(s => s.playerId).filter(Boolean));
    const active = config.players.filter(p => p.status === 'active').map(p => p.id);
    expect(seated.sort()).toEqual(active.sort());
  }
  return tables.length;
}

it.each(rounds)('settles and reopens a complete $seats-seat game', async ({ seats, tables, deposits, pool, prizes }) => {
  await initStorage();
  const events: TournamentEvent[] = [];
  const { result } = renderHook(() => {
    const [config, setConfig] = useState(() => setup(seats));
    const [index, setIndex] = useState(0);
    const actions = useTournamentActions({
      config, setConfig, mode: 'game', settings: { voiceEnabled: false }, t, currentLevelIndex: index,
      setRecentTableMoves: () => {}, onAppendEvent: event => events.push(event),
    });
    return { config, actions, setConfig, setIndex };
  });
  const state = () => result.current.config;
  const change = (next: TournamentConfig) => act(() => result.current.actions.changeDesk(next));
  const out = (id: string) => act(() => result.current.actions.eliminatePlayer(id, null));
  expect(checkSeats(state())).toBe(tables);
  if (seats === 8) {
    act(() => result.current.actions.updatePlayerRebuys('P01', 1));
    change(markPaid(state(), 'P01'));
    out('P02');
    act(() => result.current.actions.handleReEntry('P02'));
    const repeat = state().players.find(p => p.originalPlayerId === 'P02')!;
    change(markPaid(state(), repeat.id));
  }
  if (seats === 20) {
    change(register(state(), ['P21'], 'waiting'));
    const waiting = state().desk!.queue[0]!.id;
    expect(admission(state(), waiting, 0, true)).toBe(state());
    out('P20');
    change(admission(state(), waiting, 0, true));
    expect(state().desk!.queue).toEqual([]);
    out(waiting);
  }
  expect(state().desk!.rows).toHaveLength(deposits);
  expect(journalCash(state().desk!)).toBe(pool);
  const { levels } = state();
  const pause = advanceLevel(restartTournament(levels), levels);
  saveCheckpoint({ version: 1, tournamentId: 'round', config: state(), settings: defaultSettings(),
    timer: { currentLevelIndex: pause.currentLevelIndex, remainingSeconds: pause.remainingSeconds, wasRunning: false },
    savedAt: new Date().toISOString() });
  const restored = loadCheckpoint()!;
  const chips = restored.config.chips;
  expect(chips.colorUpEnabled && chips.enabled).toBe(true);
  const colors = scheduleToColorUpMap(chips.colorUpSchedule, chips.denominations);
  expect(getRemovedDenomIds(colors, 0)).toEqual(new Set());
  expect(getRemovedDenomIds(colors, restored.timer.currentLevelIndex)).toEqual(new Set(['red']));
  expect(restored.timer).toMatchObject({ currentLevelIndex: 1, remainingSeconds: 300, wasRunning: false });
  act(() => {
    result.current.setConfig(restored.config);
    result.current.setIndex(advanceLevel(pause, levels).currentLevelIndex);
  });
  expect(checkSeats(state())).toBe(tables);

  const tied = seats === 8;
  for (let n = seats === 20 ? 19 : seats; n > (tied ? 2 : 1); n--) {
    out(name(n));
    const remaining = checkSeats(state());
    if (tables && n === 10) expect(remaining).toBeLessThan(tables);
    if (tables && n === 9) expect(remaining).toBe(1);
  }
  if (tied) {
    // Third place keeps 20% (EUR 19). The last two divide the remaining EUR 76.
    const offers = state().players.filter(p => p.status === 'active').map(p => [p.id, 38] as const);
    act(() => result.current.actions.acceptDeal(new Map(offers), 'even'));
  } else {
    expect(result.current.actions.finalElimination?.winner).toBe('P01');
    act(() => result.current.actions.finalElimination!.onConfirm());
  }
  const finished = buildTournamentResult(state(), 1200, 2, events);
  expect(finished.dealApplied ?? false).toBe(tied);
  await finalizeTournament(finished, state(), String);
  await finalizeTournament(finished, state(), String);
  for (const [i, amount] of prizes.entries()) {
    const current = getCached('history')[0]!;
    const winner = current.players.find(player => player.name === name(i + 1))!;
    const next = recordPrize(current, { ...booking('deposit', 1, 'cash'), kind: 'prize',
      name: winner.name, person: winner.ledgerId!, amount: -amount });
    expect(next).not.toBe(current);
    await saveConfirmedPayout(current, next);
  }
  await resetStorage();
  await initStorage();
  expect(getCached('checkpoint')).toBeNull();
  expect(getCached('history')).toHaveLength(1);
  const saved = getCached('history')[0]!;
  expect(saved.prizePool).toBe(pool / 100);
  expect(saved.players).toHaveLength(seats === 20 ? 21 : seats);
  for (let n = 1; n <= saved.players.length; n++) {
    const place = tied && n === 2 ? 1 : seats === 20 && n >= 20 ? 41 - n : n;
    const cost = tied && n === 1 ? 15 : tied && n === 2 ? 20 : 10;
    const payout = (prizes[n - 1] ?? 0) / 100;
    expect(saved.players.find(p => p.name === name(n))).toMatchObject({
      place, payout, paidAmount: cost, netBalance: payout - cost,
    });
  }
  expect(saved.desk!.rows.map(r => r.amount)).toEqual([
    ...Array<number>(seats).fill(1000), ...(tied ? [500, 1000] : seats === 20 ? [1000] : []),
    ...prizes.map(amount => -amount),
  ]);
  expect(journalCash(saved.desk!)).toBe(0);
  expect(computeSettlement(saved)).toMatchObject({ payments: { paid: pool / 100, open: 0 }, transfers: [], bank: 0 });
  const days = getCached('gameDays');
  expect(days).toHaveLength(tied ? 1 : 0);
  if (tied) {
    expect(days[0]).toMatchObject({ tournamentResultId: saved.id, cashBalance: 0, totalBuyIns: 95, totalPrizePool: 95 });
    expect(days[0]!.participants).toHaveLength(8);
    expect(days[0]!.participants.filter(p => p.place === 1).map(p => p.points)).toEqual([10, 10]);
  }
});
