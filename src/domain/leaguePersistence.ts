import { publicFields } from './desk';
import type {
  TournamentConfig,
  TournamentResult,
  League,
  PointSystem,
  GameDay,
} from './types';
import { parseConfigObject } from './configPersistence';
import { validCompetition, parseImportJSON } from './importValidation';
import { generateId } from './helpers';
import { syncPlayersToDatabase } from './playerDatabase';
import { loadTournamentHistory, saveTournamentResults } from './historyPersistence';
import { loadGameDaysForLeague, saveGameDay, deleteGameDay } from './league';
import { saveAtomically, getCached, setCachedItem, deleteCachedItem } from './storage';

// ---------------------------------------------------------------------------
// Leagues (backed by IndexedDB cache layer)
// ---------------------------------------------------------------------------

/** Return the default point system for new leagues. */
export function defaultPointSystem(): PointSystem {
  return {
    entries: [
      { place: 1, points: 10 },
      { place: 2, points: 7 },
      { place: 3, points: 5 },
      { place: 4, points: 4 },
      { place: 5, points: 3 },
      { place: 6, points: 2 },
      { place: 7, points: 1 },
    ],
  };
}

/** Load all leagues from storage cache. */
export function loadLeagues(): League[] {
  return getCached('leagues');
}

/** Upsert a league: update existing by id, or append if new. */
export function saveLeague(league: League): League {
  setCachedItem('leagues', league);
  return league;
}

/** Delete a league by id. Also cascade-deletes all associated game days. */
export function deleteLeague(id: string): void {
  // Cascade: delete all game days belonging to this league
  const gameDays = loadGameDaysForLeague(id);
  for (const gd of gameDays) {
    deleteGameDay(gd.id);
  }
  deleteCachedItem('leagues', id);
}

/**
 * Extract league-relevant config fields from a TournamentConfig.
 * Strips per-tournament data (players, dealerIndex, tables, leagueId)
 * so only structural settings (blinds, buy-in, payout, rebuy, etc.) remain.
 */
export function extractLeagueConfig(config: TournamentConfig): Partial<TournamentConfig> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { players: _p, dealerIndex: _d, tables: _t, leagueId: _l, desk: _desk, waitingNames: _queue, seriesId: _series, ...leagueConfig } = config;
  return leagueConfig;
}

// ---------------------------------------------------------------------------
// League Export / Import
// ---------------------------------------------------------------------------

export interface LeagueExport {
  version: 1 | 2;
  league: League;
  results: TournamentResult[];
  gameDays?: GameDay[] | undefined;
  exportedAt: string;
}

/** Export a league and all its data as a JSON string. */
export function exportLeagueToJSON(league: League): string {
  const history = loadTournamentHistory();
  const results = history.filter((r) => r.leagueId === league.id);
  const gameDays = loadGameDaysForLeague(league.id);
  const payload: LeagueExport = {
    version: 2,
    league,
    results,
    gameDays: gameDays.length > 0 ? gameDays : undefined,
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, publicFields, 2);
}

/** Parse a JSON string into a LeagueExport, or null if invalid. */
export function parseLeagueFile(json: string): LeagueExport | null {
  try {
    const parsed = parseImportJSON(json) as LeagueExport;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.league || typeof parsed.league.id !== 'string' || typeof parsed.league.name !== 'string') return null;
    if (parsed.version !== 1 && parsed.version !== 2) return null;
    if (!validCompetition([parsed.league], parsed.results, parsed.gameDays ?? [])) return null;
    if (parsed.results.some(r => r.desk !== undefined || (r.leagueId !== undefined && r.leagueId !== parsed.league.id))) return null;
    // Normalize defaultConfig if present (backward compat)
    if (parsed.league.defaultConfig && typeof parsed.league.defaultConfig === 'object') {
      const normalized = parseConfigObject(parsed.league.defaultConfig as Record<string, unknown>);
      if (normalized) {
        parsed.league.defaultConfig = extractLeagueConfig(normalized);
      } else {
        delete parsed.league.defaultConfig;
      }
    }
    // Backward compat: v1 files have no gameDays field
    if (!parsed.gameDays) parsed.gameDays = [];
    return parsed as LeagueExport;
  } catch {
    return null;
  }
}

/** Import a league from exported data. Generates new IDs to avoid collisions. */
export async function importLeague(data: LeagueExport): Promise<League> {
  const validated = parseLeagueFile(JSON.stringify(data));
  if (!validated) throw new Error('Invalid league');
  const league = { ...validated.league, id: generateId() };
  const idMap = new Map(validated.results.map(r => [r.id, generateId()]));
  const results = validated.results.map(r => ({
    ...r, id: idMap.get(r.id)!, leagueId: league.id,
    configSnapshot: r.configSnapshot ? { ...r.configSnapshot, leagueId: league.id, seriesId: undefined } : undefined,
  }));
  await saveAtomically(() => {
    saveLeague(league);
    saveTournamentResults(results);
    syncPlayersToDatabase(results.flatMap(r => r.players.map(p => p.name)));
    for (const day of validated.gameDays ?? []) {
      saveGameDay({
        ...day, id: generateId(), leagueId: league.id,
        tournamentResultId: day.tournamentResultId ? idMap.get(day.tournamentResultId) : undefined,
        participants: day.participants.map(p => ({ ...p, registeredPlayerId: undefined })),
      });
    }
  });
  return league;
}
