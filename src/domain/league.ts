import { playerProfiles } from './playerIdentities';
import { parseCurrency, type Currency } from './types';
import { localDate, moneyDigits } from './format';
import { normalizePlayerName } from './helpers';
import { careerProfile } from './career';
import type {
  GameDay,
  GameDayParticipant,
  League,
  ExtendedLeagueStanding,
  RankingAlgorithm,
  TournamentResult,
  TiebreakerConfig,
  Season,
  HeadToHeadEntry,
  HeadToHeadMatrix,
  PointSystem,
  TournamentConfig,
} from './types';
import { csvSafe, buildTournamentResult, computePayouts } from './tournament';
import { progressiveBounties } from './progressiveBounty';
import { cents, fromCents } from './settlement';
import { getCached, setCachedItem, deleteCachedItem } from './storage';

// ---------------------------------------------------------------------------
// Point System Validation
// ---------------------------------------------------------------------------

/** Validate a PointSystem and return a sanitized copy with only valid entries. */
export function validatePointSystem(ps: PointSystem | undefined | null): PointSystem {
  if (!ps || !Array.isArray(ps.entries) || ps.entries.length === 0) {
    return { entries: [
      { place: 1, points: 10 }, { place: 2, points: 7 }, { place: 3, points: 5 },
      { place: 4, points: 4 }, { place: 5, points: 3 }, { place: 6, points: 2 }, { place: 7, points: 1 },
    ] };
  }

  // Filter out invalid entries: place must be positive integer, points must be finite non-negative
  const valid = ps.entries.filter(
    (e) => Number.isInteger(e.place) && e.place > 0 && Number.isFinite(e.points) && e.points >= 0,
  );

  // Deduplicate by place (keep first occurrence)
  const seen = new Set<number>();
  const deduped = valid.filter((e) => {
    if (seen.has(e.place)) return false;
    seen.add(e.place);
    return true;
  });

  // Sort by place ascending
  deduped.sort((a, b) => a.place - b.place);

  // If nothing survived validation, return default
  if (deduped.length === 0) {
    return validatePointSystem(undefined);
  }

  return { entries: deduped };
}

export { normalizePlayerName } from './helpers';

/**
 * Compute participant cost from recorded payout/netBalance when available.
 * This keeps standings consistent with historical game day records that may
 * use per-result rebuy/add-on costs differing from buy-in.
 */
function computeParticipantTotalCost(p: GameDayParticipant): number {
  const derived = p.payout + (p.bountyEarned ?? 0) - p.netBalance;
  if (Number.isFinite(derived) && derived >= 0) {
    return fromCents(cents(derived));
  }
  // Backward-compatible fallback for malformed legacy records.
  return p.buyIn + (p.rebuys * p.buyIn) + p.addOnCost;
}

// ---------------------------------------------------------------------------
// GameDay CRUD (backed by IndexedDB cache layer)
// ---------------------------------------------------------------------------

/** Load all game days from storage cache. */
export function loadGameDays(): GameDay[] {
  return getCached('gameDays');
}

/** Load game days for a specific league. */
export function loadGameDaysForLeague(leagueId: string): GameDay[] {
  return getCached('gameDays').filter((gd) => gd.leagueId === leagueId);
}

/**
 * Extract unique player names from recent game days for a league.
 * Returns names from the most recent game days, deduplicated and sorted.
 */
export function getLeaguePlayerNames(leagueId: string, maxGameDays = 5): string[] {
  const gameDays = loadGameDaysForLeague(leagueId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, maxGameDays);
  const names = new Set<string>();
  const profiles = playerProfiles();
  for (const gd of gameDays) {
    for (const p of gd.participants) {
      names.add(profiles.name(p.name));
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Load game days for a specific league season. */
export function loadGameDaysForSeason(leagueId: string, seasonId: string): GameDay[] {
  return getCached('gameDays').filter((gd) => gd.leagueId === leagueId && gd.seasonId === seasonId);
}

/** Upsert a game day: update existing by id, or append if new. */
export function saveGameDay(gameDay: GameDay): GameDay {
  setCachedItem('gameDays', gameDay);
  return gameDay;
}

/** Delete a game day by id. */
export function deleteGameDay(id: string): void {
  deleteCachedItem('gameDays', id);
}

// ---------------------------------------------------------------------------
// Auto-Create GameDay from TournamentResult
// ---------------------------------------------------------------------------

/**
 * Create a GameDay from a finished tournament result.
 * Maps PlayerResult[] → GameDayParticipant[] with points from the league's point system.
 * Optionally accepts registered players to populate registeredPlayerId for stable identity.
 */
export function createGameDayFromResult(
  result: TournamentResult,
  league: League,
  registeredPlayers?: { id: string; name: string }[],
  gameDayLabel?: string,
): GameDay {
  const participants = buildGameDayParticipants(result, league, registeredPlayers);
  const { totalBuyIns, totalPrizePool, cashBalance } = gameDayFinances(participants);

  // Determine next game day number for this league (max existing + 1 to avoid gaps after deletions)
  const existingGameDays = loadGameDaysForLeague(league.id);
  const existing = existingGameDays.find((day) => day.tournamentResultId === result.id);
  const maxNumber = existingGameDays.reduce((max, gd) => {
    const m = gd.label?.match(/\d+/);
    return m ? Math.max(max, parseInt(m[0], 10)) : max;
  }, 0);
  const nextNumber = maxNumber + 1;

  // Validate activeSeasonId refers to an existing season
  const validSeasonId = league.activeSeasonId && league.seasons?.some(s => s.id === league.activeSeasonId)
    ? league.activeSeasonId
    : undefined;

  const gameDay: GameDay = {
    ...existing,
    id: existing?.id ?? `gd_${league.id}_${result.id}`,
    leagueId: league.id,
    seasonId: existing ? existing.seasonId : validSeasonId,
    date: existing?.date ?? result.date,
    label: existing?.label ?? gameDayLabel ?? `Spieltag ${nextNumber}`,
    tournamentResultId: result.id,
    participants,
    totalPrizePool,
    totalBuyIns,
    cashBalance,
    ...(result.currency ? { currency: result.currency } : {}),
  };

  saveGameDay(gameDay);
  return gameDay;
}

/** Economic totals exclude payments already made and include all bounty chips. */
export function gameDayFinances(participants: GameDayParticipant[]) {
  let costs = 0;
  let prizes = 0;
  for (const p of participants) {
    costs += cents(computeParticipantTotalCost(p));
    prizes += cents(p.payout) + cents(p.bountyEarned ?? 0);
  }
  return { totalBuyIns: fromCents(costs), totalPrizePool: fromCents(prizes), cashBalance: fromCents(costs - prizes) };
}

/**
 * Map tournament PlayerResults to GameDayParticipants (points from the league's
 * point system, costs, net balance). Pure — does not persist anything.
 */
export function buildGameDayParticipants(
  result: TournamentResult,
  league: League,
  registeredPlayers?: { id: string; name: string }[],
): GameDayParticipant[] {
  const entries = league.pointSystem?.entries ?? [];
  const pointMap = new Map(entries.map((e) => [e.place, e.points]));

  // Build a name→id lookup for registered players (case-insensitive)
  const playerIdMap = new Map<string, string>();
  if (registeredPlayers) {
    for (const rp of registeredPlayers) {
      playerIdMap.set(normalizePlayerName(rp.name), rp.id);
    }
  }

  return result.players.map((p) => {
    const entryCount = p.entryCount ?? 1;
    const buyIn = cents(result.buyIn) * entryCount;
    const addOnCost = cents(result.addOnCost ?? result.buyIn) * (p.addOnCount ?? Number(p.addOn));
    const bountyEarned = cents(p.bountyEarned ?? 0);
    // Only older results need reconstruction from individual price settings.
    const cost = p.totalCost !== undefined ? cents(p.totalCost)
      : buyIn + addOnCost
        + (result.rebuyEnabled ? p.rebuys * cents(result.rebuyCost ?? result.buyIn) : 0)
        + (result.bountyEnabled ? entryCount * cents(result.bountyAmount) : 0);
    const registeredPlayerId = playerIdMap.get(normalizePlayerName(p.name));
    return {
      name: p.name,
      place: p.place,
      points: pointMap.get(p.place) ?? 0,
      buyIn: fromCents(buyIn),
      rebuys: p.rebuys,
      addOnCost: fromCents(addOnCost),
      payout: p.payout,
      ...(bountyEarned ? { bountyEarned: fromCents(bountyEarned) } : {}),
      netBalance: fromCents(cents(p.payout) + bountyEarned - cost),
      knockouts: p.knockouts,
      ...(p.eliminatedBy ? { eliminatedBy: p.eliminatedBy } : {}),
      ...(registeredPlayerId ? { registeredPlayerId } : {}),
    };
  });
}

// ---------------------------------------------------------------------------
// Head-to-Head Matrix
// ---------------------------------------------------------------------------

/**
 * Compute head-to-head comparison matrix from game day data.
 * For each pair of players who both participated in a game day,
 * tracks who finished above whom.
 */
export function computeHeadToHeadMatrix(
  gameDays: GameDay[],
  filterPlayers?: string[],
): HeadToHeadMatrix {
  // Collect all player names (normalized → display name)
  const nameMap = new Map<string, string>();
  const meetingsMap = new Map<string, { wins: number; losses: number; meetings: number }>();

  const pairKey = (a: string, b: string) => `${a}|||${b}`;

  for (const gd of gameDays) {
    const participants = gd.participants;
    for (let i = 0; i < participants.length; i++) {
      const pi = participants[i]!;
      const keyI = normalizePlayerName(pi.name);
      if (!nameMap.has(keyI)) nameMap.set(keyI, pi.name);

      for (let j = i + 1; j < participants.length; j++) {
        const pj = participants[j]!;
        const keyJ = normalizePlayerName(pj.name);
        if (!nameMap.has(keyJ)) nameMap.set(keyJ, pj.name);

        // Update i vs j
        const keyIJ = pairKey(keyI, keyJ);
        let entryIJ = meetingsMap.get(keyIJ);
        if (!entryIJ) { entryIJ = { wins: 0, losses: 0, meetings: 0 }; meetingsMap.set(keyIJ, entryIJ); }
        entryIJ.meetings++;
        if (pi.place < pj.place) entryIJ.wins++;
        else if (pj.place < pi.place) entryIJ.losses++;

        // Update j vs i
        const keyJI = pairKey(keyJ, keyI);
        let entryJI = meetingsMap.get(keyJI);
        if (!entryJI) { entryJI = { wins: 0, losses: 0, meetings: 0 }; meetingsMap.set(keyJI, entryJI); }
        entryJI.meetings++;
        if (pj.place < pi.place) entryJI.wins++;
        else if (pi.place < pj.place) entryJI.losses++;
      }
    }
  }

  // Determine player list
  let playerKeys = [...nameMap.keys()];
  if (filterPlayers) {
    const filterSet = new Set(filterPlayers.map(normalizePlayerName));
    playerKeys = playerKeys.filter((k) => filterSet.has(k));
  }

  // Count total meetings per player for sorting
  const totalMeetings = new Map<string, number>();
  for (const key of playerKeys) {
    let total = 0;
    for (const otherKey of playerKeys) {
      if (key === otherKey) continue;
      const entry = meetingsMap.get(pairKey(key, otherKey));
      if (entry) total += entry.meetings;
    }
    totalMeetings.set(key, total);
  }

  // Sort by total meetings DESC
  playerKeys.sort((a, b) => (totalMeetings.get(b) ?? 0) - (totalMeetings.get(a) ?? 0));

  const players = playerKeys.map((k) => nameMap.get(k)!);
  const matrix: (HeadToHeadEntry | null)[][] = [];

  for (let i = 0; i < playerKeys.length; i++) {
    const row: (HeadToHeadEntry | null)[] = [];
    for (let j = 0; j < playerKeys.length; j++) {
      if (i === j) {
        row.push(null);
        continue;
      }
      const entry = meetingsMap.get(pairKey(playerKeys[i]!, playerKeys[j]!));
      if (!entry || entry.meetings === 0) {
        row.push({ wins: 0, losses: 0, meetings: 0, winRate: null });
      } else {
        row.push({
          wins: entry.wins,
          losses: entry.losses,
          meetings: entry.meetings,
          winRate: entry.wins / entry.meetings,
        });
      }
    }
    matrix.push(row);
  }

  return { players, matrix };
}

// ---------------------------------------------------------------------------
// ELO Rating System
// ---------------------------------------------------------------------------

/**
 * Compute ELO ratings from game day history.
 * Processes game days chronologically, running pairwise ELO updates
 * for all player pairs where one finished above the other.
 */
export function computeEloRatings(
  gameDays: GameDay[],
  startRating: number = 1200,
  kFactor: number = 32,
): Map<string, number> {
  const ratings = new Map<string, number>();
  const sorted = [...gameDays].sort((a, b) => a.date.localeCompare(b.date));

  // Initialize all players with startRating
  for (const gd of sorted) {
    for (const p of gd.participants) {
      const key = normalizePlayerName(p.name);
      if (!ratings.has(key)) ratings.set(key, startRating);
    }
  }

  // Process each game day
  for (const gd of sorted) {
    const participants = gd.participants;
    for (let i = 0; i < participants.length; i++) {
      for (let j = i + 1; j < participants.length; j++) {
        const pi = participants[i]!;
        const pj = participants[j]!;
        if (pi.place === pj.place) continue; // tie — skip

        const winnerKey = pi.place < pj.place ? normalizePlayerName(pi.name) : normalizePlayerName(pj.name);
        const loserKey = pi.place < pj.place ? normalizePlayerName(pj.name) : normalizePlayerName(pi.name);

        const ratingWinner = ratings.get(winnerKey)!;
        const ratingLoser = ratings.get(loserKey)!;

        const expectedWin = 1 / (1 + Math.pow(10, (ratingLoser - ratingWinner) / 400));
        ratings.set(winnerKey, ratingWinner + kFactor * (1 - expectedWin));
        ratings.set(loserKey, ratingLoser + kFactor * (0 - (1 - expectedWin)));
      }
    }
  }

  return ratings;
}

// ---------------------------------------------------------------------------
// Weighted Points
// ---------------------------------------------------------------------------

// A removed place is worth zero under the current rules. Stored scores belong to history.
function pointsForPlace(pointMap: ReadonlyMap<number, number>, player: GameDayParticipant) {
  return (pointMap.get(player.place) ?? 0) + (player.nightBonus ?? 0);
}

// The screen, print sheet and PDF must all describe the score used for ranking.
export function leagueScoreColumn(algorithm: RankingAlgorithm = 'points') {
  if (algorithm === 'elo') return { field: 'eloRating', label: 'league.ranking.eloColumn' } as const;
  if (algorithm === 'weightedPoints') return { field: 'weightedPoints', label: 'league.ranking.weightedColumn' } as const;
  return { field: 'points', label: 'league.standings.points' } as const;
}

export function formatLeagueScore(row: ExtendedLeagueStanding, algorithm: RankingAlgorithm | undefined, locale: string) {
  if (algorithm === 'elo') return String(Math.round(row.eloRating ?? 0));
  if (algorithm === 'weightedPoints') {
    return (row.weightedPoints ?? 0).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  return row.points.toLocaleString(locale);
}

/**
 * Compute weighted points where more recent tournaments are worth more.
 * weight = decayFactor^(totalGameDays - 1 - index) where index 0 = oldest.
 */
export function computeWeightedPoints(
  gameDays: GameDay[],
  pointSystem: PointSystem,
  decayFactor: number = 0.9,
): Map<string, number> {
  const { entries } = validatePointSystem(pointSystem);
  const pointMap = new Map(entries.map((e) => [e.place, e.points]));
  const sorted = [...gameDays].sort((a, b) => a.date.localeCompare(b.date));
  const total = sorted.length;
  const result = new Map<string, number>();

  for (let i = 0; i < total; i++) {
    const weight = Math.pow(decayFactor, total - 1 - i);
    for (const p of sorted[i]!.participants) {
      const key = normalizePlayerName(p.name);
      const pts = pointsForPlace(pointMap, p);
      result.set(key, (result.get(key) ?? 0) + pts * weight);
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Extended League Standings
// ---------------------------------------------------------------------------

/**
 * Compute extended standings from game days, including financial data,
 * participation rate, corrections, and tiebreaker sorting.
 */
export function computeExtendedStandings(
  league: League,
  sourceDays: GameDay[],
  options?: { excludeGuests?: boolean; omitFinances?: boolean | undefined; financeCurrency?: Currency | undefined },
): ExtendedLeagueStanding[] {
  // A legacy import can repeat a name. Use the same first appearance as careerProfile,
  // including when ranking via ELO, weighted points or a head-to-head tiebreaker.
  const gameDays = sourceDays.map(day => {
    const seen = new Set<string>();
    const participants = day.participants.filter(player => {
      const key = normalizePlayerName(player.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return participants.length === day.participants.length ? day : { ...day, participants };
  });
  const currency = options?.financeCurrency ?? parseCurrency(gameDays[0]?.currency);
  const validated = validatePointSystem(league.pointSystem);
  const pointMap = new Map(validated.entries.map((e) => [e.place, e.points]));
  const map = new Map<string, ExtendedLeagueStanding>();
  const resultPoints = new Map<string, number[]>();

  for (const gd of gameDays) {
    for (const p of gd.participants) {
      if (options?.excludeGuests && p.isGuest) continue;

      const key = normalizePlayerName(p.name);
      let standing = map.get(key);
      if (!standing) {
        standing = {
          name: p.name,
          points: 0,
          tournaments: 0,
          wins: 0,
          cashes: 0,
          avgPlace: 0,
          bestPlace: Infinity,
          totalCost: 0,
          totalPayout: 0,
          netBalance: 0,
          participationRate: 0,
          knockouts: 0,
          corrections: 0,
          rank: 0,
        };
        map.set(key, standing);
      }
      standing.tournaments++;
      const gdPoints = pointsForPlace(pointMap, p);
      standing.points += gdPoints;
      const list = resultPoints.get(key) ?? [];
      list.push(gdPoints);
      resultPoints.set(key, list);
      if (p.place === 1) standing.wins++;
      if (p.payout > 0) standing.cashes++;
      standing.avgPlace += p.place;
      if (p.place < standing.bestPlace) standing.bestPlace = p.place;
      standing.knockouts += p.knockouts ?? 0;
      if (!options?.omitFinances && parseCurrency(gd.currency) === currency) {
        standing.totalCost += computeParticipantTotalCost(p);
        standing.totalPayout += p.payout + (p.bountyEarned ?? 0);
        standing.netBalance += p.netBalance;
      }
    }
  }

  // Drop results: only the best N game days count (corrections are added afterwards)
  const bestN = league.countBestResults;
  if (bestN != null && bestN > 0) {
    for (const [key, standing] of map) {
      const list = resultPoints.get(key) ?? [];
      if (list.length <= bestN) continue;
      const counted = [...list].sort((a, b) => b - a).slice(0, bestN).reduce((sum, v) => sum + v, 0);
      standing.droppedPoints = standing.points - counted;
      standing.points = counted;
    }
  }

  // Apply corrections
  if (league.corrections) {
    for (const correction of league.corrections) {
      const key = normalizePlayerName(correction.playerName);
      const standing = map.get(key);
      if (standing) {
        standing.points += correction.points;
        standing.corrections += correction.points;
      }
    }
  }

  const totalGameDays = gameDays.length;
  const standings = [...map.values()];
  for (const s of standings) {
    s.avgPlace = s.tournaments > 0 ? Math.round((s.avgPlace / s.tournaments) * 10) / 10 : 0;
    if (s.bestPlace === Infinity) s.bestPlace = 0;
    s.participationRate = totalGameDays > 0 ? s.tournaments / totalGameDays : 0;
    // Normalize accumulated floats to avoid display artifacts like "-0.00"
    s.totalCost = Math.round(s.totalCost * 100) / 100;
    s.totalPayout = Math.round(s.totalPayout * 100) / 100;
    s.netBalance = Math.round(s.netBalance * 100) / 100;
  }

  // Apply minimum participation flag
  if (league.minParticipation != null && league.minParticipation > 0) {
    for (const s of standings) {
      s.meetsMinParticipation = s.tournaments >= league.minParticipation!;
    }
  }

  const algorithm = league.rankingAlgorithm ?? 'points';

  if (algorithm === 'elo') {
    // Compute ELO ratings and attach to standings
    const eloConfig = league.eloConfig;
    const eloMap = computeEloRatings(
      gameDays,
      eloConfig?.startRating ?? 1200,
      eloConfig?.kFactor ?? 32,
    );
    for (const s of standings) {
      s.eloRating = eloMap.get(normalizePlayerName(s.name)) ?? (eloConfig?.startRating ?? 1200);
    }
    // Sort by ELO rating DESC
    standings.sort((a, b) => (b.eloRating ?? 0) - (a.eloRating ?? 0));
  } else if (algorithm === 'weightedPoints') {
    // Compute weighted points and attach to standings
    const decay = league.weightedPointsConfig?.decayFactor ?? 0.9;
    const wpMap = computeWeightedPoints(gameDays, league.pointSystem, decay);
    for (const s of standings) {
      s.weightedPoints = wpMap.get(normalizePlayerName(s.name)) ?? 0;
    }
    // Sort by weighted points DESC
    standings.sort((a, b) => (b.weightedPoints ?? 0) - (a.weightedPoints ?? 0));
  } else {
    // Default: points DESC, then avgPlace ASC
    standings.sort((a, b) => b.points - a.points || a.avgPlace - b.avgPlace);

    // Apply tiebreaker if configured (only for points mode)
    if (league.tiebreaker) {
      applyTiebreaker(standings, gameDays, league.tiebreaker);
    }
  }

  // Assign ranks
  for (let i = 0; i < standings.length; i++) {
    standings[i]!.rank = i + 1;
  }

  // Qualification spots (players below the minimum participation never qualify)
  const spots = league.qualificationSpots;
  if (spots != null && spots > 0) {
    let filled = 0;
    for (const s of standings) {
      const eligible = s.meetsMinParticipation !== false;
      s.qualified = eligible && filled < spots;
      if (s.qualified) filled++;
    }
  }

  return standings;
}

// ---------------------------------------------------------------------------
// Tiebreaker
// ---------------------------------------------------------------------------

/**
 * Re-sort standings in-place by applying tiebreaker criteria to groups with equal points.
 */
export function applyTiebreaker(
  standings: ExtendedLeagueStanding[],
  gameDays: GameDay[],
  config: TiebreakerConfig,
): ExtendedLeagueStanding[] {
  // Pre-sort by points descending to ensure correct grouping (defensive)
  const preSorted = [...standings].sort((a, b) => b.points - a.points);

  // Group by points (using pre-sorted input)
  const groups: ExtendedLeagueStanding[][] = [];
  let currentGroup: ExtendedLeagueStanding[] = [];
  for (const s of preSorted) {
    if (currentGroup.length === 0 || currentGroup[0]!.points === s.points) {
      currentGroup.push(s);
    } else {
      groups.push(currentGroup);
      currentGroup = [s];
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  // Sort within each group
  const sorted: ExtendedLeagueStanding[] = [];
  for (const group of groups) {
    if (group.length <= 1) {
      sorted.push(...group);
      continue;
    }
    group.sort((a, b) => {
      for (const criterion of config.criteria) {
        let diff = 0;
        switch (criterion) {
          case 'avgPlace':
            diff = a.avgPlace - b.avgPlace; // lower is better
            break;
          case 'wins':
            diff = b.wins - a.wins; // more is better
            break;
          case 'cashes':
            diff = b.cashes - a.cashes; // more is better
            break;
          case 'lastResult': {
            // Compare last game day placement (lower is better) — sort by date to ensure chronological order
            const sortedGDs = [...gameDays].sort((x, y) => x.date.localeCompare(y.date));
            const lastGD = sortedGDs.length > 0 ? sortedGDs[sortedGDs.length - 1] : null;
            if (lastGD) {
              const aLast = lastGD.participants.find((p) => normalizePlayerName(p.name) === normalizePlayerName(a.name));
              const bLast = lastGD.participants.find((p) => normalizePlayerName(p.name) === normalizePlayerName(b.name));
              diff = (aLast?.place ?? 999) - (bLast?.place ?? 999);
            }
            break;
          }
          case 'headToHead':
            // Head-to-head: count how often a placed higher than b across all game days
            {
              let aWins = 0;
              let bWins = 0;
              for (const gd of gameDays) {
                const aP = gd.participants.find((p) => normalizePlayerName(p.name) === normalizePlayerName(a.name));
                const bP = gd.participants.find((p) => normalizePlayerName(p.name) === normalizePlayerName(b.name));
                if (aP && bP) {
                  if (aP.place < bP.place) aWins++;
                  else if (bP.place < aP.place) bWins++;
                }
              }
              diff = bWins - aWins; // more wins → better → comes first
            }
            break;
        }
        if (diff !== 0) return diff;
      }
      return 0;
    });
    sorted.push(...group);
  }

  // Replace standings in-place
  for (let i = 0; i < sorted.length; i++) {
    standings[i] = sorted[i]!;
  }
  return standings;
}

// ---------------------------------------------------------------------------
// League Finances
// ---------------------------------------------------------------------------

export interface LeagueFinanceSummary {
  totalBuyIns: number;
  totalPayouts: number;
  totalCashBalance: number;
  perGameDay: {
    id: string;
    date: string;
    label: string;
    cashBalance: number;
    cumulative: number;
  }[];
}

export function computeLeagueFinances(gameDays: GameDay[]): LeagueFinanceSummary {
  let totalBuyIns = 0;
  let totalPayouts = 0;
  let cumulative = 0;

  // Sort game days by date for correct cumulative calculation
  const sorted = [...gameDays].sort((a, b) => a.date.localeCompare(b.date));

  const perGameDay = sorted.map((gd) => {
    totalBuyIns += cents(gd.totalBuyIns);
    totalPayouts += cents(gd.totalPrizePool);
    cumulative += cents(gd.cashBalance);
    return {
      id: gd.id,
      date: gd.date,
      label: gd.label ?? gd.date,
      cashBalance: gd.cashBalance,
      cumulative: fromCents(cumulative),
    };
  });

  return {
    totalBuyIns: fromCents(totalBuyIns),
    totalPayouts: fromCents(totalPayouts),
    totalCashBalance: fromCents(cumulative),
    perGameDay,
  };
}

// ---------------------------------------------------------------------------
// Season Helpers
// ---------------------------------------------------------------------------

export function getActiveSeason(league: League): Season | undefined {
  if (!league.seasons || !league.activeSeasonId) return undefined;
  return league.seasons.find((s) => s.id === league.activeSeasonId);
}

export function getGameDaysInSeason(gameDays: GameDay[], seasonId: string): GameDay[] {
  return gameDays.filter((gd) => gd.seasonId === seasonId);
}

// Repeated names and start dates are legal. Use the stable position in the saved list.
export function seasonLabel(seasons: Season[], id: string): string {
  const index = seasons.findIndex(s => s.id === id);
  const name = seasons[index]?.name ?? '';
  return seasons.some((season, i) => i !== index && season.name.trim().toLowerCase() === name.trim().toLowerCase())
    ? name + ' (#' + (index + 1) + ')' : name;
}

/** The active season is on the right. Stable sorting preserves creation order on the same date. */
export function defaultSeasonPair(league: League): [string, string] | null {
  const seasons = [...(league.seasons ?? [])];
  if (seasons.every(s => typeof s.startDate === 'string' && s.startDate)) {
    seasons.sort((a, b) => a.startDate.localeCompare(b.startDate));
  }
  if (seasons.length < 2) return null;
  const active = seasons.findIndex(s => s.id === league.activeSeasonId);
  const current = active < 0 ? seasons.length - 1 : active;
  return [seasons[current === 0 ? 1 : current - 1]!.id, seasons[current]!.id];
}

/** Standings use the league's current scoring rules. Records include every completed appearance. */
export function playerSeasonSummary(league: League, days: GameDay[], seasonId: string, name: string) {
  if (!league.seasons?.some(s => s.id === seasonId)) return null;
  const completed = getGameDaysInSeason(days, seasonId).filter(day =>
    day.leagueId === league.id && day.id !== LIVE_GAME_DAY_ID && day.participants.length > 0 &&
    day.participants.every(p => Number.isInteger(p.place) && p.place > 0));
  const key = normalizePlayerName(name);
  const row = computeExtendedStandings(league, completed, { omitFinances: true })
    .find(s => normalizePlayerName(s.name) === key);
  if (!row) return null;

  const { totals, bestDays } = careerProfile(completed, name);
  let recordedPoints: number | null = 0;
  let hasKOs = false;
  for (const day of completed) {
    const player = day.participants.find(p => normalizePlayerName(p.name) === key);
    if (!player) continue;
    if (!Number.isFinite(player.points)) recordedPoints = null;
    else if (recordedPoints !== null) recordedPoints += player.points;
    if (player.knockouts != null) hasKOs = true;
  }
  return {
    rank: row.rank, points: row.points, recordedPoints, droppedPoints: row.droppedPoints ?? 0,
    rescoredPoints: row.points + (row.droppedPoints ?? 0) - row.corrections,
    corrections: row.corrections, eloRating: row.eloRating, weightedPoints: row.weightedPoints,
    played: totals.played, wins: totals.wins, winRate: totals.wins / totals.played,
    bestPlace: row.bestPlace, bestWins: totals.bestWins, mostKOs: hasKOs ? totals.mostKOs : null, bestDays,
  };
}

export function createSeason(name: string): Season {
  return {
    id: `season_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    startDate: localDate(),
  };
}

// ---------------------------------------------------------------------------
// Export Helpers
// ---------------------------------------------------------------------------

export function formatLeagueStandingsAsText(
  league: League,
  standings: ExtendedLeagueStanding[],
  currencySymbol = '€',
  locale = 'en',
): string {
  const lines: string[] = [];
  lines.push(`\u2660 ${league.name}`);
  lines.push('');
  for (const s of standings) {
    const medal = s.rank === 1 ? '\u{1F3C6}' : s.rank === 2 ? '\u{1F948}' : s.rank === 3 ? '\u{1F949}' : `${s.rank}.`;
    const balance = s.netBalance.toLocaleString(locale, { ...moneyDigits, signDisplay: 'exceptZero' });
    const de = locale.startsWith('de');
    lines.push(`${medal} ${s.name} — ${s.points} ${de ? 'Pkt.' : 'Pts'} (${s.tournaments} T, ${s.wins} ${de ? 'S' : 'W'}, ${balance} ${currencySymbol})`);
  }
  return lines.join('\n');
}

export function formatLeagueStandingsAsCSV(
  standings: ExtendedLeagueStanding[],
): string {
  const header = 'Rank,Name,Points,GameDays,Wins,Cashes,AvgPlace,BestPlace,Knockouts,TotalCost,TotalPayout,NetBalance,ParticipationRate,Corrections';
  const rows = standings.map((s) =>
    `${s.rank},${csvSafe(s.name)},${s.points},${s.tournaments},${s.wins},${s.cashes},${s.avgPlace},${s.bestPlace},${s.knockouts},${s.totalCost.toFixed(2)},${s.totalPayout.toFixed(2)},${s.netBalance.toFixed(2)},${(s.participationRate * 100).toFixed(0)}%,${s.corrections}`,
  );
  return [header, ...rows].join('\n');
}

export function formatLeagueFinancesAsCSV(
  gameDays: GameDay[],
): string {
  const finances = computeLeagueFinances(gameDays);
  const header = 'Date,Label,BuyIns,Payouts,CashBalance,Cumulative';
  const rows = finances.perGameDay.map((gd) =>
    `${csvSafe(gd.date)},${csvSafe(gd.label)},${gameDays.find((g) => g.id === gd.id)?.totalBuyIns.toFixed(2) ?? '0.00'},${gameDays.find((g) => g.id === gd.id)?.totalPrizePool.toFixed(2) ?? '0.00'},${gd.cashBalance.toFixed(2)},${gd.cumulative.toFixed(2)}`,
  );
  return [header, ...rows].join('\n');
}

// ---------------------------------------------------------------------------
// League Player Stats (Phase 3)
// ---------------------------------------------------------------------------

export interface LeaguePlayerStats {
  name: string;
  pointsHistory: { gameDayId: string; date: string; points: number | null; cumulative: number | null }[];
  placeDistribution: Record<number, number>;
  streaks: { currentWin: number; bestWin: number; currentCash: number; bestCash: number };
  formLast5: ('W' | 'C' | 'X')[];
  headToHead: Record<string, { wins: number; losses: number }>;
}

export function computeLeaguePlayerStats(
  playerName: string,
  gameDays: GameDay[],
): LeaguePlayerStats {
  const key = normalizePlayerName(playerName);
  const sorted = [...gameDays].sort((a, b) => a.date.localeCompare(b.date));

  const pointsHistory: LeaguePlayerStats['pointsHistory'] = [];
  const placeDistribution: Record<number, number> = {};
  const headToHead: Record<string, { wins: number; losses: number }> = Object.create(null);
  let cumulative: number | null = 0;
  let currentWin = 0;
  let bestWin = 0;
  let currentCash = 0;
  let bestCash = 0;
  const form: ('W' | 'C' | 'X')[] = [];

  for (const gd of sorted) {
    const participant = gd.participants.find((p) => normalizePlayerName(p.name) === key);
    if (!participant) continue;

    const points = Number.isFinite(participant.points) ? participant.points : null;
    cumulative = cumulative !== null && points !== null ? cumulative + points : null;
    pointsHistory.push({
      gameDayId: gd.id,
      date: gd.date,
      points,
      cumulative,
    });

    placeDistribution[participant.place] = (placeDistribution[participant.place] ?? 0) + 1;

    // Streaks
    if (participant.place === 1) {
      currentWin++;
      bestWin = Math.max(bestWin, currentWin);
    } else {
      currentWin = 0;
    }
    if (participant.payout > 0) {
      currentCash++;
      bestCash = Math.max(bestCash, currentCash);
    } else {
      currentCash = 0;
    }

    // Form
    if (participant.place === 1) form.push('W');
    else if (participant.payout > 0) form.push('C');
    else form.push('X');

    // Head-to-head
    for (const other of gd.participants) {
      if (normalizePlayerName(other.name) === key) continue;
      const otherKey = normalizePlayerName(other.name);
      if (!headToHead[otherKey]) headToHead[otherKey] = { wins: 0, losses: 0 };
      if (participant.place < other.place) headToHead[otherKey].wins++;
      else if (participant.place > other.place) headToHead[otherKey].losses++;
    }
  }

  return {
    name: playerName,
    pointsHistory,
    placeDistribution,
    streaks: { currentWin, bestWin, currentCash, bestCash },
    formLast5: form.slice(-5),
    headToHead,
  };
}

// ---------------------------------------------------------------------------
// QR Encoding for League Standings (Phase 3)
// ---------------------------------------------------------------------------

export function encodeLeagueStandingsForQR(
  league: League,
  standings: ExtendedLeagueStanding[],
): string {
  // Compact format: leagueName|rank:name:points:tournaments:wins:netBalance;...
  // URL-encode league name and player names individually to protect delimiters
  const safeName = (n: string) => encodeURIComponent(n);
  const players = standings.map((s) =>
    `${s.rank}:${safeName(s.name)}:${s.points}:${s.tournaments}:${s.wins}:${s.netBalance.toFixed(2)}`,
  ).join(';');
  const encoded = encodeURIComponent(`${safeName(league.name)}|${players}`);
  return `#ls=${encoded}`;
}

export function decodeLeagueStandingsFromQR(hash: string): { leagueName: string; standings: { rank: number; name: string; points: number; tournaments: number; wins: number; netBalance: number }[] } | null {
  try {
    if (!hash.startsWith('#ls=')) return null;
    if (hash.length > 8192) return null;
    const decoded = decodeURIComponent(hash.slice(4));
    // Split on first | only — league name may be URL-encoded
    const pipeIdx = decoded.indexOf('|');
    if (pipeIdx < 0) return null;
    const leagueName = decodeURIComponent(decoded.slice(0, pipeIdx));
    const playersStr = decoded.slice(pipeIdx + 1);
    if (!leagueName || !playersStr) return null;
    const standings = playersStr.split(';').filter(Boolean).slice(0, 200).map((entry) => {
      const [rank, name, points, tournaments, wins, netBalance] = entry.split(':');
      const rankNum = parseInt(rank ?? '', 10);
      // Player names may be URL-encoded
      const decodedName = decodeURIComponent(name ?? '');
      const pointsNum = parseInt(points ?? '', 10);
      const tournamentsNum = parseInt(tournaments ?? '', 10);
      const winsNum = parseInt(wins ?? '', 10);
      const balanceNum = parseFloat(netBalance ?? '');
      if (!decodedName || [rankNum, pointsNum, tournamentsNum, winsNum, balanceNum].some(isNaN)) {
        return null;
      }
      return {
        rank: rankNum,
        name: decodedName,
        points: pointsNum,
        tournaments: tournamentsNum,
        wins: winsNum,
        netBalance: balanceNum,
      };
    }).filter(<T,>(v: T | null): v is T => v !== null);
    if (standings.length === 0) return null;
    return { leagueName, standings };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Live League Standings (running tournament)
// ---------------------------------------------------------------------------

/** Pseudo id for the provisional game day of the running tournament */
export const LIVE_GAME_DAY_ID = 'gd_live';

/**
 * Game days that make up the league table currently in focus:
 * the active season's game days when a valid season is active, otherwise all.
 */
export function loadLeagueScopeGameDays(league: League): GameDay[] {
  const season = getActiveSeason(league);
  return season ? loadGameDaysForSeason(league.id, season.id) : loadGameDaysForLeague(league.id);
}

/**
 * Build a provisional game day from the running tournament.
 *
 * - Eliminated players get their final place (points + payout are final).
 * - Players still in the tournament get the worst place they can still reach
 *   (= number of players still in), i.e. their guaranteed minimum points and payout.
 *   A fixed self-bounty is only granted once a single player is left.
 * - Re-entries are aggregated per person (same rules as the final result).
 *
 * Returns null when the tournament has fewer than 2 players.
 */
export function buildLiveGameDay(config: TournamentConfig, league: League): GameDay | null {
  if (config.players.length < 2) return null;
  // Setup can still contain an incomplete draft while the host edits the rules.
  if (config.bounty.enabled && config.bounty.type === 'progressive' && !progressiveBounties(config.players, config.bounty)) return null;

  // Re-entry groups: a person is "in" when any of their entries is active
  const groups = new Map<string, TournamentConfig['players']>();
  for (const p of config.players) {
    const key = p.originalPlayerId ?? p.id;
    const group = groups.get(key) ?? [];
    group.push(p);
    groups.set(key, group);
  }
  const activeNames = new Set<string>();
  for (const group of groups.values()) {
    const active = group.find((p) => p.status === 'active');
    if (active) activeNames.add(normalizePlayerName(active.name));
  }
  const activeCount = activeNames.size;

  const result = buildTournamentResult(config, 0, 0);
  const payoutMap = new Map(computePayouts(config.payout, result.prizePool).map((p) => [p.place, p.amount]));
  const selfBounty = config.bounty.enabled && config.bounty.type === 'fixed' ? config.bounty.amount : 0;

  const players = result.players.map((p) => {
    if (activeCount === 0 || !activeNames.has(normalizePlayerName(p.name))) return p;
    // Single player left = winner: the regular result (place 1, payout, self-bounty) is final
    if (activeCount === 1) return p;
    const guaranteedPlace = activeCount;
    return {
      ...p,
      place: guaranteedPlace,
      payout: payoutMap.get(guaranteedPlace) ?? 0,
      bountyEarned: Math.max(0, p.bountyEarned - selfBounty),
    };
  });

  const participants = buildGameDayParticipants({ ...result, players }, league);
  const validSeasonId = getActiveSeason(league)?.id;
  return {
    id: LIVE_GAME_DAY_ID,
    leagueId: league.id,
    seasonId: validSeasonId,
    date: result.date,
    participants,
    ...gameDayFinances(participants),
    ...(config.currency ? { currency: config.currency } : {}),
  };
}

export interface LiveLeagueTable {
  /** Standings including the running tournament (live fields set for today's players) */
  standings: ExtendedLeagueStanding[];
  /** True when the running tournament is included provisionally */
  isLive: boolean;
}

/**
 * Compute the league table including the running tournament.
 * Each standing of a player taking part today carries liveStatus/livePlace/livePoints;
 * rankChange compares with the table before today's tournament.
 *
 * Pass `finishedResultId` once the tournament is over: if its game day has already been
 * saved, the saved game day is used instead of the provisional one (no double counting).
 */
export function computeLiveLeagueStandings(
  league: League,
  scopeGameDays: GameDay[],
  config: TournamentConfig,
  finishedResultId?: string | null,
): LiveLeagueTable {
  const alreadySaved = !!finishedResultId && scopeGameDays.some((gd) => gd.tournamentResultId === finishedResultId);
  const liveGameDay = alreadySaved ? null : buildLiveGameDay(config, league);
  if (!liveGameDay) {
    return { standings: computeExtendedStandings(league, scopeGameDays), isLive: false };
  }

  const before = computeExtendedStandings(league, scopeGameDays);
  const beforeRank = new Map(before.map((s) => [normalizePlayerName(s.name), s.rank]));
  const standings = computeExtendedStandings(league, [...scopeGameDays, liveGameDay]);

  // Live status per person (active = still in the running tournament)
  const activeNames = new Set(
    config.players.filter((p) => p.status === 'active').map((p) => normalizePlayerName(p.name)),
  );
  const todayByName = new Map(liveGameDay.participants.map((p) => [normalizePlayerName(p.name), p]));

  for (const s of standings) {
    const key = normalizePlayerName(s.name);
    const prev = beforeRank.get(key);
    s.rankChange = prev !== undefined ? prev - s.rank : undefined;
    const today = todayByName.get(key);
    if (!today) continue;
    s.livePoints = today.points;
    if (activeNames.has(key)) {
      s.liveStatus = 'active';
    } else {
      s.liveStatus = 'eliminated';
      s.livePlace = today.place;
    }
  }

  return { standings, isLive: true };
}
