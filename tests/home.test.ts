import { defaultConfig, defaultPlayers, extractLeagueConfig, rosterSelection, startDesk, nextGame, regularNames, championshipDraft, computeAverageStack, finalFund, freshTournament, parseConfigObject, parseTemplateFile, seasonHonours, winScenario } from '../src/domain/logic';
import type { GameDay, League } from '../src/domain/types';

const league: League = { id: 'l', name: 'Club', createdAt: '2026', qualificationSpots: 2,
  pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 6 }] },
  seasons: [{ id: 's', name: 'S', startDate: '2026-01-01', endDate: '2026-12-01' }] };
const day: GameDay = { id: 'd', date: '2026-01-01', leagueId: 'l', seasonId: 's', totalPrizePool: 30,
  totalBuyIns: 30, cashBalance: 0, participants: ['A','B','C'].map((name,i) => ({
    name, place: i+1, points: 0, buyIn: 10, rebuys: 0, addOnCost: 0, payout: i ? 0 : 30, netBalance: i ? -10 : 20 })) };

it('ranks closed seasons with a participation requirement', () => {
  expect(seasonHonours(league,[day])[0]?.winner.name).toBe('A');
  expect(seasonHonours({ ...league, minParticipation: 2 },[day])).toEqual([]);
});
it('does not project a real game into history', () => {
  expect(winScenario(league,[day],'C')?.qualified).toBe(true);
  expect(day.participants[2]?.points).toBe(0);
});
it('requires qualified places', () => {
  expect(championshipDraft({ ...league, qualificationSpots: 1 },[day],'F',100,0)).toBeNull();
});
it('blocks mixed funds and invalid rates', () => {
  expect(finalFund([day,{ ...day, currency: 'USD' }],1)).toBeNull();
  expect(finalFund([day],-1)).toBeNull();
});
it('creates a separate draft with exact contributions', () => {
  const draft = championshipDraft(league,[day],'F',500,11,[day,{ ...day, id: 'other' }])!;
  expect(draft.payout.addedMoney).toBe(0.66);
  expect(draft.leagueId).toBeUndefined();
  expect(draft.players.map(p => p.name)).toEqual(['A','B']);
});
it('restores bonuses and counts them once in averages', () => {
  const draft = championshipDraft(league,[day],'F',500,0)!;
  const game = freshTournament(parseConfigObject({ ...draft })!);
  expect(game.players.map(p => p.chips)).toEqual([20500,20000]);
  expect(computeAverageStack(game.players,20000,0,0)).toBe(20250);
});

it('deduplicates regulars without losing their order', () => {
  expect(regularNames(['  Beta ', 'A', 'a', ' '])).toEqual(['Beta','A']);
});
it('does not mix two league rosters', () => {
  expect(nextGame(league,[{ ...day, leagueId: 'other' }])).toBeNull();
});
it('uses the last roster without carrying over the ledger', () => {
  const draft = nextGame(league,[day,{ ...day, date: '2026-02-01', participants: day.participants.slice(1) }])!;
  expect(draft.players.map(p => p.name)).toEqual(['B','C']);
  expect(draft.desk).toBeUndefined();
  expect(draft.leagueId).toBe(league.id);
});
it('rejects undersized rosters', () => {
  expect(nextGame(league,[{ ...day, participants: day.participants.slice(1,2) }])).toBeNull();
});

it('keeps seats and rank bonus tied to names, never to positions', () => {
  const players = defaultPlayers(2);
  players[0]!.rankBonus = 500;
  const next = rosterSelection(players, ['New', players[0]!.name], 2, false)!;
  expect(next[1]).toBe(players[0]);
  expect(next[0]?.rankBonus).toBeUndefined();
  expect(rosterSelection(players, ['New'], 2, true)).toBeNull();
  expect(rosterSelection(players, ['New', players[0]!.name], 3, true)).toHaveLength(3);
});
it('keeps private game state out of reusable league rules', () => {
  const cfg = { ...defaultConfig(), buyIn: 31, players: defaultPlayers(3), waitingNames: ['W'], seriesId: 'old', desk: startDesk('old', []) };
  const defaults = extractLeagueConfig(cfg);
  for (const key of ['players','tables','seriesId','waitingNames','desk','dealerIndex']) expect(defaults).not.toHaveProperty(key);
  const draft = nextGame({ ...league, defaultConfig: defaults }, [day])!;
  expect(draft.buyIn).toBe(31);
  expect(draft.levels).toEqual(cfg.levels);
  expect(draft.payout).toEqual(cfg.payout);
  expect(draft.players.every(p => !p.paidAmount && p.status === 'active' && !p.placement)).toBe(true);
});
it('prefers the active season and handles two games on one date', () => {
  const later = { ...day, id: 'later', participants: day.participants.slice(1) };
  const days = [day, later, { ...day, date: '2026-03-01', seasonId: 'old' }];
  expect(nextGame({ ...league, activeSeasonId: 's' }, days)?.players).toHaveLength(2);
});
it('never silently drops participants in large fields', () => {
  const participants = Array.from({ length: 97 }, (_, i) => ({ ...day.participants[0]!, name: 'P' + i }));
  expect(nextGame(league,[{ ...day, participants }])).toBeNull();
  expect(nextGame(league,[{ ...day, participants: participants.slice(1) }])?.fieldLimit).toBe(96);
});

it('rejects unusable payout rows when loading a template', () => {
  for (const entry of [{ place: 1 }, { place: 1, percent: 100 }, { place: 1, value: '100' }, null]) {
    const config = { ...defaultConfig(), payout: { mode: 'percent', entries: [entry] } };
    expect(parseTemplateFile(JSON.stringify({ name: 'broken', config }))).toBeNull();
    expect(parseConfigObject(config)).toBeNull();
  }
});
