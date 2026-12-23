// Data safety helpers: backup bookkeeping, reminder logic and persistent
// storage. All data lives only in this browser profile (IndexedDB), so these
// helpers are the main protection against data loss.

import type { FullBackup } from './cloudExport';

// The old key recorded download attempts, including blocked or cancelled ones.
export const LAST_BACKUP_KEY = 'poker-timer-last-confirmed-backup';
const BACKUP_SNOOZE_KEY = 'poker-timer-backup-snooze-until';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Remind again when the last real backup is older than this. */
export const BACKUP_REMINDER_DAYS = 14;
/** "Later" hides the reminder for this many days without counting as a backup. */
export const BACKUP_SNOOZE_DAYS = 7;

function readNumber(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** Timestamp (ms) of the last user-confirmed backup, or null if none was confirmed. */
export function getLastBackupAt(): number | null {
  return readNumber(LAST_BACKUP_KEY);
}

/** Only call after the user confirms that they saved the validated file. */
export function markBackupDone(now: number = Date.now()): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(now));
    localStorage.removeItem(BACKUP_SNOOZE_KEY);
  } catch { /* private mode */ }
}

/** Hides the reminder for a few days — explicitly NOT counted as a backup. */
export function snoozeBackupReminder(now: number = Date.now()): void {
  try {
    localStorage.setItem(BACKUP_SNOOZE_KEY, String(now + BACKUP_SNOOZE_DAYS * DAY_MS));
  } catch { /* private mode */ }
}

export interface BackupReminderInput {
  historyCount: number;
  gameDayCount: number;
  lastBackupAt: number | null;
  snoozedUntil: number | null;
  now: number;
}

/** Pure decision: should the backup reminder be visible? */
export function shouldRemindBackup(input: BackupReminderInput): boolean {
  const { historyCount, gameDayCount, lastBackupAt, snoozedUntil, now } = input;
  if (snoozedUntil !== null && now < snoozedUntil) return false;
  // Worth protecting: any league game day, or a handful of tournaments.
  const hasValuableData = gameDayCount > 0 || historyCount >= 3;
  if (!hasValuableData) return false;
  if (lastBackupAt === null) return true;
  return now - lastBackupAt >= BACKUP_REMINDER_DAYS * DAY_MS;
}

export function lastRestoreAt(): number | null {
  const value = readNumber('poker-timer-last-restore');
  return value !== null && value > 0 ? value : null;
}

export function shouldShowBackupReminder(historyCount: number, gameDayCount: number, now: number = Date.now()): boolean {
  const restored = lastRestoreAt();
  const saved = getLastBackupAt();
  return shouldRemindBackup({
    historyCount,
    gameDayCount,
    lastBackupAt: restored && saved && restored > saved ? null : saved,
    snoozedUntil: readNumber(BACKUP_SNOOZE_KEY),
    now,
  });
}

export interface BackupSummary {
  exportedAt: string | null;
  appVersion: string | null;
  tournaments: number;
  leagues: number;
  gameDays: number;
  templates: number;
  series: number;
  players: number;
}

function countOf(stores: Record<string, unknown>, key: string): number {
  const value = stores[key];
  return Array.isArray(value) ? value.length : 0;
}

/** What a backup file contains — shown before it replaces the current data. */
export function summarizeBackup(backup: FullBackup): BackupSummary {
  const stores = backup.stores as Record<string, unknown>;
  return {
    exportedAt: typeof backup._exportedAt === 'string' ? backup._exportedAt : null,
    appVersion: typeof backup._appVersion === 'string' ? backup._appVersion : null,
    tournaments: countOf(stores, 'history'),
    leagues: countOf(stores, 'leagues'),
    gameDays: countOf(stores, 'gameDays'),
    templates: countOf(stores, 'templates'),
    series: countOf(stores, 'series'),
    players: countOf(stores, 'players'),
  };
}

export type PersistState = 'persisted' | 'best-effort' | 'unsupported';

export interface StorageStatus {
  persist: PersistState;
  usageBytes: number | null;
  quotaBytes: number | null;
}

/** Reads whether the browser has granted persistent storage, plus usage numbers. */
export async function getStorageStatus(): Promise<StorageStatus> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage || typeof storage.persisted !== 'function') {
    return { persist: 'unsupported', usageBytes: null, quotaBytes: null };
  }
  let persisted = false;
  try { persisted = await storage.persisted(); } catch { /* ignore */ }
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (typeof storage.estimate === 'function') {
      const est = await storage.estimate();
      usageBytes = est.usage ?? null;
      quotaBytes = est.quota ?? null;
    }
  } catch { /* ignore */ }
  return { persist: persisted ? 'persisted' : 'best-effort', usageBytes, quotaBytes };
}

/**
 * Asks the browser to exempt this app's data from automatic eviction
 * (storage pressure, Safari's 7-day rule). Chrome/Edge decide silently,
 * Firefox may show a prompt — so call it after a meaningful user action.
 */
export async function requestPersistentStorage(): Promise<PersistState> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage || typeof storage.persist !== 'function') return 'unsupported';
  try {
    if (typeof storage.persisted === 'function' && await storage.persisted()) return 'persisted';
    return (await storage.persist()) ? 'persisted' : 'best-effort';
  } catch {
    return 'best-effort';
  }
}

/** Human-readable size, e.g. "3.4 MB". */
export function formatBytes(bytes: number, locale = 'en'): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024).toLocaleString(locale)} KB`;
  const mb = bytes < 1024 * 1024 * 1024;
  const size = bytes / (mb ? 1024 * 1024 : 1024 * 1024 * 1024);
  return `${size.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${mb ? 'MB' : 'GB'}`;
}
