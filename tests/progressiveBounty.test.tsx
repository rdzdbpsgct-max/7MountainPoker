import { useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useTournamentActions } from '../src/hooks/useTournamentActions';
import { useUndoManager } from '../src/hooks/useUndoManager';
import { collectStartIssues } from '../src/domain/startValidation';
import type { TournamentConfig, TournamentEvent } from '../src/domain/types';
import { BountyEditor } from '../src/components/BountyEditor';
import { LanguageProvider } from '../src/i18n';
import {
  buildLiveGameDay, buildTournamentResult, cents, computeSettlement, createFullBackup, decodeResult7mpx,
  decodeTemplate7mpx, defaultConfig, defaultPlayers, defaultPointSystem, defaultSettings, encodeResult7mpx,
  encodeTemplate7mpx, freshTournament, initStorage, loadCheckpoint, parseFullBackup, progressiveBounties,
  saveCheckpoint,
} from '../src/domain/logic';

function round(): TournamentConfig {
  const config = defaultConfig();
  config.players = defaultPlayers(4).map((p, i) => ({ ...p, id: 'ABCD'[i]!, name: 'ABCD'[i]! }));
  config.payout = { mode: 'percent', entries: [{ place: 1, value: 100 }] };
  config.bounty = { enabled: true, type: 'progressive', amount: 5.01 };
  config.rebuy = { ...config.rebuy, enabled: true, reEntryEnabled: true };
  config.lateRegistration = { enabled: true, levelLimit: 4 };
  return config;
}

function play() {
  const { result } = renderHook(() => {
    const [config, setConfig] = useState(round);
    const [events, setEvents] = useState<TournamentEvent[]>([]);
    const undo = useUndoManager({
      players: config.players, tables: config.tables, tournamentEvents: events,
      dealerIndex: 0, setConfig, setTournamentEvents: setEvents, showToast: vi.fn(), t: String,
    });
    const actions = useTournamentActions({
      config, setConfig, mode: 'game', settings: { voiceEnabled: false }, currentLevelIndex: 0,
      setRecentTableMoves: vi.fn(), onAppendEvent: e => setEvents(list => [...list, e]),
      onPushUndo: undo.pushUndoSnapshot, t: String,
    });
    return { config, events, ...actions, ...undo };
  });
  const out = (id: string, by: string | null) => act(() => result.current.eliminatePlayer(id, by));
  const bounty = (id: string) => {
    const { players, bounty } = result.current.config;
    return progressiveBounties(players, bounty)?.get(id);
  };
  return { result, out, bounty };
}

it('splits the current head in cents, gives the odd cent to the winner and requires an unambiguous KO', () => {
  const { result, out, bounty } = play();
  out('D', null);
  out('D', 'D');
  expect(result.current.events).toHaveLength(0);
  out('D', 'C');
  expect(bounty('C')).toEqual({ headCents: 751, earnedCents: 251 });
  out('C', 'B');
  expect(bounty('B')).toEqual({ headCents: 876, earnedCents: 376 });
  const league = { id: 'L', name: 'Club', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' };
  const day = buildLiveGameDay(result.current.config, league)!;
  expect(day.participants.find(p => p.name === 'B')?.bountyEarned).toBe(3.76);
  out('B', null);
  expect(result.current.events).toHaveLength(2);
  act(() => result.current.finalElimination!.onCancel());
  expect(bounty('A')).toEqual({ headCents: 501, earnedCents: 0 });
  out('B', null);
  act(() => result.current.finalElimination!.onConfirm());
  const final = buildTournamentResult(result.current.config, 60, 1);
  expect(final.players.map(p => p.bountyEarned)).toEqual([13.77, 3.76, 2.51, 0]);
  expect(final.players.reduce((sum, p) => sum + cents(p.netBalance), 0)).toBe(0);
  expect(computeSettlement(final).bank).toBe(0);
  const shared = encodeResult7mpx(final, { forQR: true });
  const tampered = JSON.parse(shared);
  tampered.payload.players[0].bountyEarned += 0.01;
  expect(decodeResult7mpx(JSON.stringify(tampered))).toBeNull();
  expect(decodeResult7mpx(shared)).toMatchObject({
    bountyType: 'progressive', bountyAmount: 5.01, players: final.players.map(p => ({ bountyEarned: p.bountyEarned })),
  });
});

it('reverses downstream amounts when an earlier KO is corrected, undone and redone', () => {
  const { result, out, bounty } = play();
  out('D', 'C');
  out('C', 'B');
  act(() => result.current.reinstatePlayer('D'));
  expect(bounty('C')).toEqual({ headCents: 501, earnedCents: 0 });
  expect(bounty('B')).toEqual({ headCents: 751, earnedCents: 251 });
  act(() => result.current.handleUndo());
  expect(bounty('B')).toEqual({ headCents: 876, earnedCents: 376 });
  act(() => result.current.handleRedo());
  expect(bounty('B')).toEqual({ headCents: 751, earnedCents: 251 });
});

it('starts re-entries fresh and credits every deal participant their own bounty outside the prize pool', () => {
  const { result, out, bounty } = play();
  out('D', 'C');
  out('C', 'B');
  act(() => result.current.handleReEntry('C'));
  const id = result.current.config.players.at(-1)!.id;
  expect(bounty(id)).toEqual({ headCents: 501, earnedCents: 0 });
  act(() => result.current.acceptDeal(new Map([['A', 15], ['B', 20], [id, 15]]), 'even'));
  const final = buildTournamentResult(result.current.config, 60, 1);
  expect(final.players).toHaveLength(4);
  expect(final.players.find(p => p.name === 'A')).toMatchObject({ payout: 15, bountyEarned: 5.01 });
  expect(final.players.find(p => p.name === 'B')).toMatchObject({ payout: 20, bountyEarned: 12.52 });
  expect(final.players.find(p => p.name === 'C')).toMatchObject({ entryCount: 2, totalCost: 30.02, payout: 15, bountyEarned: 7.52 });
  expect(computeSettlement(final).bank).toBe(0);
  const next = freshTournament(result.current.config);
  expect(next.players).toHaveLength(4);
  expect(progressiveBounties(next.players, next.bounty)?.get('C')).toEqual({ headCents: 501, earnedCents: 0 });
});

it('recovers in-flight splits without relying on player order or stored awards, and rejects broken or cyclic links', async () => {
  await initStorage();
  const { result, out } = play();
  out('D', 'C');
  out('C', 'B');
  const config = result.current.config;
  const checkpoint = {
    version: 1 as const, savedAt: new Date().toISOString(), config,
    timer: { currentLevelIndex: 0, remainingSeconds: 30 }, settings: defaultSettings(),
  };
  saveCheckpoint(checkpoint);
  const restored = loadCheckpoint()!.config;
  expect(restored.bounty.type).toBe('progressive');
  expect(progressiveBounties([...restored.players].reverse(), restored.bounty)?.get('B')).toEqual({ headCents: 876, earnedCents: 376 });
  const backup = createFullBackup('test');
  expect(parseFullBackup(JSON.stringify(backup))).not.toBeNull();
  for (const by of ['D', 'missing', null]) {
    const invalid = { ...config, players: config.players.map(p => p.id === 'C' ? { ...p, eliminatedBy: by } : p) };
    saveCheckpoint({ ...checkpoint, config: invalid });
    expect(loadCheckpoint()).toBeNull();
    expect(parseFullBackup(JSON.stringify(createFullBackup('test')))).toBeNull();
  }
});

it('preserves PKO templates and rejects invalid entry amounts before setup or start', () => {
  const config = round();
  expect(decodeTemplate7mpx(encodeTemplate7mpx(config))?.bounty).toMatchObject(config.bounty);
  for (const amount of [0, -1, 0.001, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    config.bounty.amount = amount;
    expect(buildLiveGameDay(config, { id: 'L', name: 'Club', pointSystem: defaultPointSystem(), createdAt: '2026-01-01' })).toBeNull();
    expect(collectStartIssues(config, String).map(issue => issue.message)).toContain('pko.invalid');
    expect(decodeTemplate7mpx(encodeTemplate7mpx(config))).toBeNull();
  }
});

it('offers PKO as an opt-in third rule and explains the odd cent before the tournament starts', () => {
  const onChange = vi.fn();
  const config = round();
  const renderEditor = () => <LanguageProvider><BountyEditor bounty={config.bounty} onChange={onChange} /></LanguageProvider>;
  config.bounty.type = 'fixed';
  const view = render(renderEditor());
  fireEvent.click(screen.getByRole('button', { name: 'Progressive KO' }));
  config.bounty = onChange.mock.calls[0]![0];
  expect(config.bounty).toMatchObject({ type: 'progressive', amount: 5.01 });
  view.rerender(renderEditor());
  expect(screen.getByText(/Extra-Cent/)).toBeVisible();
  expect(screen.getByRole('spinbutton', { name: 'Bounty je Einstieg' })).toHaveAttribute('step', '0.01');
});
