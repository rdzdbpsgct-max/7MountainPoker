import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  careerDays, careerProfile, computeExtendedStandings, computePlayerStats, createGameDayFromResult,
  defaultConfig, defaultPlayers, defaultPointSystem, defaultSettings, exportFullBackup, exportLeagueToJSON, getCached,
  getLeaguePlayerNames, initStorage, loadTournamentHistory, parseFullBackup, playerProfiles, previewProfileChange,
  resetStorage, restoreFullBackup, saveAtomically, saveGameDay, saveLeague, saveProfileChange, saveTournamentResult,
  setCached, unlinkProfile,
} from '../src/domain/logic';
import type { League, TournamentResult } from '../src/domain/types';
import { LanguageProvider } from '../src/i18n';
import { PlayerManager } from '../src/components/PlayerManager';
import { StatsDashboard } from '../src/components/StatsDashboard';

const league: League = {
  id: 'club', name: 'Club', pointSystem: defaultPointSystem(), createdAt: '2026-03-01',
  corrections: [{ id: 'bonus', playerName: ' al ', date: '2026-03-01', points: 2, reason: 'Bonus' }],
};

function result(id: string, winner: string, other = 'Bo'): TournamentResult {
  return {
    id, leagueId: league.id, name: id, date: '2026-03-02', playerCount: 2, buyIn: 10, prizePool: 30,
    players: [
      { name: winner, place: 1, entryCount: 2, rebuys: 0, addOn: false, knockouts: 1, totalCost: 20,
        bountyEarned: 0, payout: 30, netBalance: 10, paidAmount: 10, entryPayments: [1000, 0].map(paid => ({
          buyIn: 1000, rebuys: 0, addOn: 0, bounty: 0, due: 1000, paid, open: 1000 - paid,
        })) },
      { name: other, place: 2, rebuys: 0, addOn: false, knockouts: 0, eliminatedBy: winner,
        bountyEarned: 0, payout: 0, netBalance: -10 },
    ],
    bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
    addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 100, levelsPlayed: 1,
  };
}

beforeEach(async () => {
  await initStorage();
  saveLeague(league);
  for (const r of [result('one', 'Al'), result('two', 'Alex')]) {
    saveTournamentResult(r);
    createGameDayFromResult(r, league);
  }
});

it('previews a merge, maps corrections and rivals and leaves original payments, records and exchange files intact', async () => {
  const raw = exportLeagueToJSON(league);
  const preview = previewProfileChange(' AL ', ' alex ')!;
  expect(preview).toMatchObject({ source: 'Al', target: 'Alex', conflict: false, merge: true,
    tournaments: 1, gameDays: 1, corrections: 1 });
  expect(playerProfiles().aliases.size).toBe(0);
  await saveProfileChange(preview);
  const profiles = playerProfiles();
  const results = profiles.results(loadTournamentHistory());
  expect(computePlayerStats(results)).toContainEqual(expect.objectContaining({
    name: 'Alex', tournaments: 2, totalCost: 40, netBalance: 20,
  }));
  expect(careerProfile(careerDays(results), 'Bo').rivals).toMatchObject([{ name: 'Alex', knockedOutBy: 2 }]);
  const rows = computeExtendedStandings(profiles.league(league), profiles.days(getCached('gameDays')));
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({ name: 'Alex', points: 22, corrections: 2 });
  expect(getLeaguePlayerNames(league.id)).toEqual(['Alex', 'Bo']);
  expect(JSON.parse(exportLeagueToJSON(league))).toEqual({ ...JSON.parse(raw), exportedAt: expect.any(String) });
  expect(loadTournamentHistory().find(r => r.id === 'one')).toEqual(result('one', 'Al'));
});

it('restores mappings and original names from a private backup, preserving the ability to unlink', async () => {
  const initial = getCached('players');
  await saveProfileChange(previewProfileChange('Al', 'Alex')!);
  const file = exportFullBackup('test');
  const backup = parseFullBackup(file.content)!;
  expect(backup.stores.players).toContainEqual(expect.objectContaining({ name: 'Al', profileName: 'Alex' }));
  expect(backup.stores.history).toContainEqual(result('one', 'Al'));
  await unlinkProfile(playerProfiles().aliases.get('al')!);
  expect(getCached('players')).toEqual(initial);
  await restoreFullBackup(backup);
  await resetStorage();
  await initStorage();
  expect(playerProfiles().name('AL')).toBe('Alex');
  await unlinkProfile(playerProfiles().aliases.get('al')!);
  expect(playerProfiles().name('Al')).toBe('Al');
  for (const profileName of [33, {}, '', 'x'.repeat(101)]) {
    (backup.stores.players as Record<string, unknown>[])[0]!.profileName = profileName;
    expect(parseFullBackup(JSON.stringify(backup))).toBeNull();
  }
});

it('refuses overlaps in a game or manual day, including indirect collisions, and rejects stale previews', async () => {
  expect(previewProfileChange('Al', ' BO ')).toMatchObject({ conflict: true });
  const merge = previewProfileChange('Al', 'Alex')!;
  const day = getCached('gameDays')[0]!;
  saveGameDay({ ...day, id: 'other', tournamentResultId: undefined, participants:
    day.participants.map((p, i) => ({ ...p, name: i ? 'AL' : 'ALEX' })) });
  await expect(saveProfileChange(merge)).rejects.toThrow();
  const blocked = previewProfileChange('Al', 'Alex')!;
  expect(blocked.conflict).toBe(true);
  await expect(saveProfileChange(blocked)).rejects.toThrow();
  await saveProfileChange(previewProfileChange('Al', 'Ace')!);
  expect(previewProfileChange('Ace', 'Alex')).toMatchObject({ conflict: true });
  expect(playerProfiles().name('Al')).toBe('Ace');
});

it('distinguishes re-entries from separate seats and never rewrites an active checkpoint', async () => {
  const base = defaultConfig().players[0] ?? { status: 'active' as const, addOn: false, placement: null, rebuys: 0, knockouts: 0, eliminatedBy: null };
  const first = { ...base, id: 'one', name: 'Al' };
  const second = { ...first, id: 'two', name: 'Alex' };
  const checkpoint = {
    version: 1 as const, settings: defaultSettings(), savedAt: '2026-03-02',
    config: { ...defaultConfig(), players: [first, second] },
    timer: { currentLevelIndex: 0, remainingSeconds: 120 },
  };
  setCached('checkpoint', checkpoint);
  expect(previewProfileChange('Al', 'Alex')!.conflict).toBe(true);
  const reentry = { ...checkpoint, config: { ...checkpoint.config, players: [
    { ...first, status: 'eliminated' as const }, { ...first, id: 'two', originalPlayerId: 'one' },
  ] } };
  setCached('checkpoint', reentry);
  await saveProfileChange(previewProfileChange('Al', 'Alex')!);
  expect(getCached('checkpoint')).toBe(reentry);
  expect(playerProfiles().projection(reentry.config.players).name('Al')).toBe('Alex');
  expect(playerProfiles().projection(checkpoint.config.players).name('Al')).toBe('Al');
});

it('suspends a merge after a later shared appearance, without losing original participation', async () => {
  await saveProfileChange(previewProfileChange('Al', 'Alex')!);
  saveTournamentResult(result('three', 'Al', 'Alex'));
  expect(playerProfiles().blocked.has('alex')).toBe(true);
  expect(playerProfiles().name('Al')).toBe('Al');
  expect(computePlayerStats(playerProfiles().results(loadTournamentHistory()))).toHaveLength(3);
  await unlinkProfile(playerProfiles().aliases.get('al')!);
  expect(playerProfiles().blocked.size).toBe(0);
});

it('supports case-only changes and manual participants missing from the registry', async () => {
  const day = getCached('gameDays')[0]!;
  saveGameDay({ ...day, id: 'manual', tournamentResultId: undefined, participants:
    day.participants.map((p, i) => i ? p : { ...p, name: 'Ace' }) });
  const players = getCached('players');
  await saveProfileChange(previewProfileChange('Ace', 'ACE')!);
  expect(playerProfiles().days(getCached('gameDays')).find(d => d.id === 'manual')?.participants[0]?.name).toBe('ACE');
  await saveProfileChange(previewProfileChange('ACE', 'Zed')!);
  expect(playerProfiles().matches('Zed', 'ACE')).toBe(true);
  expect(playerProfiles().matches('Ace', 'zed')).toBe(true);
  await unlinkProfile(playerProfiles().aliases.get('ace')!);
  expect(getCached('players')).toEqual(players);
});

it('rolls back the cache when saving fails', async () => {
  const players = getCached('players');
  await saveAtomically(() => {});
  const fail = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new Error('quota'); });
  try {
    await expect(saveProfileChange(previewProfileChange('Al', 'Alex')!)).rejects.toThrow();
    expect(getCached('players')).toEqual(players);
    expect(playerProfiles().aliases.size).toBe(0);
  } finally { fail.mockRestore(); }
});

it('shows a preview before applying, refreshes the open dashboard and lets users undo', async () => {
  render(<LanguageProvider><StatsDashboard onClose={vi.fn()} /></LanguageProvider>);
  fireEvent.click(screen.getByText('Spieler umbenennen oder zusammenführen'));
  const table = within(screen.getByRole('table'));
  fireEvent.change(screen.getByLabelText('Bisheriger Name'), { target: { value: 'Al' } });
  fireEvent.change(screen.getByLabelText(/Neuen Namen eingeben/), { target: { value: 'Alex' } });
  fireEvent.click(screen.getByRole('button', { name: 'Änderung prüfen' }));
  expect(table.getByText('Al')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Profile zusammenführen' }));
  await screen.findByText('Zuordnungen gespeichert.');
  expect(table.queryByText('Al')).toBeNull();
  expect(table.getByText('Alex')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Zuordnung lösen Al' }));
  expect(await table.findByText('Al')).toBeInTheDocument();
});

it('keeps dealer, entry ID and rank bonus when regulars replace an alias', async () => {
  await saveProfileChange(previewProfileChange('Al', 'Alex')!);
  const registered = getCached('players');
  setCached('players', [...registered, { id: 'guest', name: 'Bo', createdAt: '2026', lastPlayedAt: '2026' }]);
  const players = defaultPlayers(2);
  const dealer = { ...players[1]!, name: 'Al', rankBonus: 400 };
  const change = vi.fn();
  render(<LanguageProvider><PlayerManager players={[players[0]!, dealer]} dealerIndex={1} onChange={change} /></LanguageProvider>);
  fireEvent.click(screen.getByText('Stammgäste auswählen'));
  fireEvent.click(screen.getByRole('button', { name: 'Alex' }));
  fireEvent.click(screen.getByRole('button', { name: 'Bo' }));
  fireEvent.click(screen.getByRole('button', { name: /Spielerliste ersetzen/ }));
  expect(change).toHaveBeenCalledWith([{ ...dealer, name: 'Alex' }, expect.objectContaining({ name: 'Bo' })], 0);
});
