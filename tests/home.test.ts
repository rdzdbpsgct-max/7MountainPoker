import { championshipDraft, computeAverageStack, finalFund, freshTournament, parseConfigObject, seasonHonours, winScenario } from '../src/domain/logic';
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
