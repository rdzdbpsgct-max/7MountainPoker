import type { GameDay, League, TournamentConfig } from './types';
import { computeExtendedStandings, normalizePlayerName } from './league';
import { defaultConfig } from './configPersistence';
import { defaultPlayers } from './players';
import { defaultPayoutForPlayerCount } from './tournament';

export function seasonHonours(league: League, days: GameDay[]) {
  return (league.seasons ?? []).filter(s => s.endDate).flatMap(s => {
    const winner = computeExtendedStandings(league, days.filter(d => d.seasonId === s.id))
      .find(row => row.meetsMinParticipation !== false);
    return winner ? [{ season: s, winner }] : [];
  });
}

export function finalFund(days: GameDay[], rate: number | undefined) {
  const currency = days[0]?.currency ?? 'EUR';
  const entries = days.reduce((sum, day) => sum + day.participants.length, 0);
  const total = entries * (rate ?? 0);
  if (!days.length || rate === undefined || rate < 0 || !Number.isSafeInteger(rate) ||
      !Number.isSafeInteger(total) || total > 100000000 || days.some(d => (d.currency ?? 'EUR') !== currency)) return null;
  return { entries, currency, total };
}

// Scenario only. Recalculate with one additional win, all others sitting out.
export function winScenario(league: League, days: GameDay[], name: string) {
  const win: GameDay = { id: 'scenario', leagueId: league.id, date: '9999-12-31',
    totalPrizePool: 0, totalBuyIns: 0, cashBalance: 0,
    participants: [{ name, place: 1, points: 0, buyIn: 0, rebuys: 0, addOnCost: 0, payout: 0, netBalance: 0 }] };
  return computeExtendedStandings(league, [...days, win])
    .find(row => normalizePlayerName(row.name) === normalizePlayerName(name));
}

export function championshipDraft(league: League, days: GameDay[], name: string, step: number, rate: number | undefined,
  fundDays = days): TournamentConfig | null {
  const rows = computeExtendedStandings(league, days).filter(r => r.qualified);
  const fund = finalFund(fundDays, rate);
  if (!fund || rows.length < 2 || rows.length > 96 || !Number.isSafeInteger(step) || step < 0 || step > 100000) return null;
  const base = defaultConfig();
  const players = defaultPlayers(rows.length).map((player, index) => ({
    ...player, name: rows[index]!.name, rankBonus: (rows.length - 1 - index) * step,
  }));
  return { ...base, name, players, fieldLimit: players.length > 48 ? 96 : 48, currency: fund.currency,
    payout: { ...defaultPayoutForPlayerCount(players.length), addedMoney: fund.total / 100 } };
}
