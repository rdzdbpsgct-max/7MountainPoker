import type { TournamentConfig, TournamentResult } from './types';
import { saveAtomically } from './storage';
import { clearCheckpoint } from './configPersistence';
import { saveTournamentResult } from './historyPersistence';
import { loadLeagues } from './leaguePersistence';
import { createGameDayFromResult, loadGameDaysForLeague } from './league';
import { loadPlayerDatabase } from './playerDatabase';
import { addTournamentToSeries, loadAllSeries, saveSeries } from './series';

/** A correction replaces the same result and linked game day. */
export function finalizeTournament(result: TournamentResult, config: TournamentConfig, label: (n: number) => string) {
  return saveAtomically(() => {
    saveTournamentResult(result);
    const league = loadLeagues().find(l => l.id === config.leagueId);
    if (league) {
      const n = loadGameDaysForLeague(league.id).length + 1;
      createGameDayFromResult(result, league, loadPlayerDatabase(), label(n));
    }
    const series = loadAllSeries().find(s => s.id === config.seriesId);
    if (series) saveSeries(addTournamentToSeries(series, result.id));
    clearCheckpoint();
  });
}
