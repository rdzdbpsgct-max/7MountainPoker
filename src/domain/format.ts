import type { Level, TournamentResult } from './types';
import { t as moduleT } from '../i18n/translations';

// ---------------------------------------------------------------------------
// Format
// ---------------------------------------------------------------------------

/** Formats seconds as `MM:SS`, clamped to zero. */
export function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Formats seconds as `H:MM:SS` for elapsed tournament time display. */
export function formatElapsedTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Level label helpers
// ---------------------------------------------------------------------------

/** Returns the display label for a level — break name or sequential play-level number (e.g. "Level 3"). */
export function getLevelLabel(level: Level, index: number, levels: Level[], t = moduleT): string {
  if (level.type === 'break') {
    return breakLabel(level.label, t);
  }
  const playLevels = levels.slice(0, index + 1).filter(l => l.type === 'level');
  return t('logic.levelN', { n: playLevels.length });
}

/** Returns formatted blinds string like "100 / 200 - Ante 25". Returns empty string for breaks. */
export function getBlindsText(level: Level, t = moduleT, locale?: string): string {
  if (level.type === 'break') return '';
  const number = (value: number) => locale ? value.toLocaleString(locale, { maximumFractionDigits: 20 }) : String(value);
  const parts = [number(level.smallBlind ?? 0) + ' / ' + number(level.bigBlind ?? 0)];
  if (level.ante && level.ante > 0) parts.push(t('logic.ante') + ' ' + number(level.ante));
  return parts.join(' - ');
}

// ---------------------------------------------------------------------------
// General-purpose format helpers (moved from pdfExport.ts for tree-shaking)
// ---------------------------------------------------------------------------

/**
 * Sanitize a string for use as a filename (remove special characters, collapse spaces).
 */
export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9äöüÄÖÜß _-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .toLowerCase()
    .slice(0, 80) || 'tournament';
}

/**
 * Format seconds into a human-readable duration string (e.g. "2h 15m").
 */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// Results group re-entries into one row per person. The stored count includes all entries.
export function formatResultPlayers(
  result: Pick<TournamentResult, 'players' | 'playerCount'>,
  t = moduleT,
  withLabel = true,
): string {
  const people = result.players.length || result.playerCount;
  const count = withLabel ? String(people) + ' ' + t('finished.players') : String(people);
  if (result.playerCount <= people) return count;
  return count + ' (' + t('settle.entries', { n: result.playerCount }) + ')';
}

export const moneyDigits = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

export function breakLabel(label: string | undefined, t = moduleT): string {
  return !label || label === 'Pause' || label === 'Break' ? t('logic.defaultBreakLabel') : label;
}

/** A date-only league entry refers to the same calendar day in every time zone. */
export function calendarDate(value: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00' : value);
}

/** A manually recorded game can lack a calendar date. */
export function gameDayDate(value: string, language: string) {
  const date = calendarDate(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(language) : null;
}

/** Calendar day for date inputs. Keep instants (results, checkpoints) in UTC. */
export function localDate(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}
