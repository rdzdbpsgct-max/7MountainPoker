import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { GameDayEditor } from '../src/components/GameDayEditor';
import { buildTournamentResult, createGameDayFromResult, defaultConfig, defaultPlayers, defaultPointSystem,
  initStorage, loadGameDays, saveTournamentResult } from '../src/domain/logic';
import type { GameDay, League } from '../src/domain/types';

const league: League = { id: 'club', name: 'Club', pointSystem: defaultPointSystem(), createdAt: '2026-03-01' };

async function openDay() {
  await initStorage();
  const config = defaultConfig();
  config.leagueId = league.id;
  config.buyIn = 10;
  config.rebuy = { ...config.rebuy, enabled: true, rebuyCost: 3.25 };
  config.bounty = { enabled: true, amount: 5.01, type: 'progressive' };
  const [a, b, c] = defaultPlayers(3);
  config.players = [
    { ...a!, name: 'A', rebuys: 1, knockouts: 1 },
    { ...b!, name: 'B', status: 'eliminated', placement: 2, knockouts: 1, eliminatedBy: a!.id },
    { ...c!, name: 'C', status: 'eliminated', placement: 3, eliminatedBy: b!.id },
  ];
  const result = buildTournamentResult(config, 600, 1);
  saveTournamentResult(result);
  const day = createGameDayFromResult(result, league, [{ name: 'A', id: 'registered-A' }]);
  renderDay(day);
  return day;
}

function renderDay(day?: GameDay) {
  const changedRules = { ...league, pointSystem: { entries: [{ place: 1, points: 99 }] } };
  render(<LanguageProvider><GameDayEditor league={changedRules} editingGameDay={day}
    onClose={vi.fn()} onSaved={vi.fn()} currency="EUR" /></LanguageProvider>);
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Spieltag speichern' }));
  return loadGameDays()[0]!;
}

it('keeps PKO payouts, historical points, player links and actual costs when a guest flag changes', async () => {
  const before = await openDay();
  fireEvent.click(screen.getByRole('checkbox', { name: 'B · Gast' }));
  const after = save();
  expect(after.participants).toEqual(before.participants.map(p => p.name === 'B' ? { ...p, isGuest: true } : p));
  expect(after).toMatchObject({ totalBuyIns: 48.28, totalPrizePool: 48.28, cashBalance: 0 });
});

it('carries the original financials through a reorder and applies payout and rebuy changes in cents', async () => {
  const before = await openDay();
  const a = before.participants.find(p => p.name === 'A')!;
  fireEvent.click(screen.getAllByRole('button', { name: /nach unten/i })[0]!);
  fireEvent.change(screen.getByLabelText('A · Rebuys'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('A · Auszahlung'), { target: { value: String(a.payout + 0.25) } });
  const after = save();
  expect(after.participants[0]).toMatchObject({ name: 'B', knockouts: 1, points: 99, bountyEarned: 2.51 });
  expect(after.participants[1]).toMatchObject({ name: 'A', registeredPlayerId: 'registered-A',
    place: 2, rebuys: 2, bountyEarned: 12.52, netBalance: 7.88 });
  expect(after).toMatchObject({ totalBuyIns: 51.53, totalPrizePool: 48.53, cashBalance: 3 });
});

it('keeps manual rebuy costs tied to the edited buy-in', async () => {
  await initStorage();
  renderDay();
  for (const value of ['A', 'B']) {
    fireEvent.change(screen.getByLabelText('Spieler-Name'), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: /Hinzufügen/ }));
  }
  fireEvent.change(screen.getByLabelText('A · Rebuys'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('A · Startgeld'), { target: { value: '4.25' } });
  expect(save().participants[0]).toMatchObject({ name: 'A', buyIn: 4.25, rebuys: 2, netBalance: -12.75 });
});
