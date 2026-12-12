import type { TournamentResult } from './types';
import { loadPlayerDatabase, savePlayerDatabase, syncPlayersToDatabase } from './playerDatabase';
import { getCached, setCached, deleteCachedItem, MAX_HISTORY_ENTRIES } from './storage';

// ---------------------------------------------------------------------------
// Tournament History (backed by IndexedDB cache layer)
// ---------------------------------------------------------------------------

export const MAX_HISTORY = MAX_HISTORY_ENTRIES;

/**
 * Drops the event log of everything beyond the newest MAX_HISTORY entries.
 * Results are never deleted — league, series and player statistics depend on them.
 */
function compactHistory(history: TournamentResult[]): TournamentResult[] {
  if (history.length <= MAX_HISTORY) return history;
  return history.map((r, i) => {
    if (i < MAX_HISTORY || !r.events || r.events.length === 0) return r;
    const rest = { ...r };
    delete rest.events;
    return rest;
  });
}

/** Save a tournament result to history (prepend). Results are never dropped; old event logs are compacted. */
export function saveTournamentResult(result: TournamentResult): void {
  const history = [...getCached('history')];
  history.unshift(result);
  setCached('history', compactHistory(history));

  // Auto-save player names to persistent database
  syncPlayersToDatabase(result.players.map((p) => p.name));
}

/** Save multiple tournament results to history in a single batch (prepend). */
export function saveTournamentResults(results: TournamentResult[]): void {
  const history = [...getCached('history')];
  history.unshift(...results);
  setCached('history', compactHistory(history));
}

/** Load all tournament history from storage cache. */
export function loadTournamentHistory(): TournamentResult[] {
  return getCached('history');
}

/** Delete a single tournament result by id. */
export function deleteTournamentResult(id: string): void {
  deleteCachedItem('history', id);
}

/** Clear all tournament history. */
export function clearTournamentHistory(): void {
  setCached('history', []);
}

/**
 * Import player names from tournament history into the player database.
 * Deduplicates by normalized (lowercased) name.
 */
export function importPlayersFromHistory(): number {
  const history = loadTournamentHistory();
  const db = loadPlayerDatabase();
  const existingNames = new Set(db.map((p) => p.name.toLowerCase()));
  let added = 0;
  const now = new Date().toISOString();

  for (const result of history) {
    for (const player of result.players) {
      const normalized = player.name.trim();
      if (!normalized) continue;
      if (existingNames.has(normalized.toLowerCase())) continue;
      existingNames.add(normalized.toLowerCase());
      db.push({
        id: `rp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${added}`,
        name: normalized,
        createdAt: now,
        lastPlayedAt: result.date,
      });
      added++;
    }
  }

  if (added > 0) savePlayerDatabase(db);
  return added;
}
