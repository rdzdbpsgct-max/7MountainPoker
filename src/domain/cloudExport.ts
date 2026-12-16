import { recordRestore } from './transfer';
import { publicFields } from './desk';
// Cloud Export — unified export module for tournament data.
// Provides JSON, CSV, and share-ready formats for tournament results and league data.
// All client-side — no server needed. Uses Web Share API or File System Access API.

import type { TournamentResult, TournamentConfig, TournamentCheckpoint } from './types';
import { formatResultAsCSV, formatResultAsText } from './tournament';
import { getCached, replaceStores } from './storage';
import { BACKUP_STORES, parseImportJSON, record, validBackupStores } from './importValidation';

export type ExportFormat = 'json' | 'csv' | 'text';

export interface ExportResult {
  filename: string;
  mimeType: string;
  content: string;
}

/**
 * Export tournament result in the specified format.
 */
export function exportTournamentResult(
  result: TournamentResult,
  format: ExportFormat,
): ExportResult {
  const date = new Date(result.date).toISOString().split('T')[0];
  const safeName = (result.name || 'tournament').replace(/[^a-zA-Z0-9-_]/g, '_');

  switch (format) {
    case 'json':
      return {
        filename: `${safeName}_${date}.json`,
        mimeType: 'application/json',
        content: JSON.stringify(result, publicFields, 2),
      };
    case 'csv':
      return {
        filename: `${safeName}_${date}.csv`,
        mimeType: 'text/csv',
        content: formatResultAsCSV(result),
      };
    case 'text':
      return {
        filename: `${safeName}_${date}.txt`,
        mimeType: 'text/plain',
        content: formatResultAsText(result),
      };
  }
}

/**
 * Export full tournament config as JSON (for backup/transfer).
 */
export function exportConfigBackup(config: TournamentConfig): ExportResult {
  const safeName = (config.name || 'config').replace(/[^a-zA-Z0-9-_]/g, '_');
  return {
    filename: `${safeName}_backup.json`,
    mimeType: 'application/json',
    content: JSON.stringify(config, publicFields, 2),
  };
}

/**
 * Download an export result as a file using Blob + URL.
 */
export function downloadExport(result: ExportResult): void {
  const blob = new Blob([result.content], { type: result.mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  try { a.click(); } finally { URL.revokeObjectURL(url); }
}

/**
 * Share an export result via Web Share API (mobile).
 * Returns true if shared, false if unsupported.
 */
export async function shareExport(result: ExportResult): Promise<boolean> {
  if (!navigator.share) return false;
  try {
    const file = new File([result.content], result.filename, { type: result.mimeType });
    await navigator.share({ files: [file] });
    return true;
  } catch {
    // User cancelled or share failed
    return false;
  }
}

// ---------------------------------------------------------------------------
// Full Database Backup / Restore
// ---------------------------------------------------------------------------

const BACKUP_VERSION = 1;
export interface FullBackup {
  _backupVersion: number;
  _exportedAt: string;
  _appVersion: string;
  stores: Record<string, unknown>;
}

/**
 * Create a full backup of all IndexedDB stores as a JSON-serializable object.
 * Note: CustomAudio data (ArrayBuffers) are excluded as they can't be serialized to JSON.
 */
export function createFullBackup(appVersion: string): FullBackup {
  const stores: Record<string, unknown> = {};
  for (const key of BACKUP_STORES) {
    stores[key] = getCached(key);
  }
  return {
    _backupVersion: BACKUP_VERSION,
    _exportedAt: new Date().toISOString(),
    _appVersion: appVersion,
    stores,
  };
}

/**
 * Export a full backup as a downloadable JSON file.
 */
export function exportFullBackup(appVersion: string, snapshot?: TournamentCheckpoint): ExportResult {
  const backup = createFullBackup(appVersion);
  if (snapshot) backup.stores.checkpoint = snapshot;
  const date = backup._exportedAt.replace(/[:.]/g, '-');
  return {
    filename: `7mountain-poker-backup_${date}.json`,
    mimeType: 'application/json',
    content: JSON.stringify(backup, null, 2),
  };
}

/**
 * Validate and parse a full backup JSON string.
 * Returns the parsed backup or null if invalid.
 */
export function parseFullBackup(json: string): FullBackup | null {
  try {
    const data = parseImportJSON(json);
    if (!record(data) || data._backupVersion !== BACKUP_VERSION || !record(data.stores)
      || typeof data._exportedAt !== 'string' || !Number.isFinite(Date.parse(data._exportedAt))
      || typeof data._appVersion !== 'string' || !validBackupStores(data.stores)) return null;
    return data as unknown as FullBackup;
  } catch {
    return null;
  }
}

/**
 * Check the exact file against the import limits and schema. Even legacy data
 * that cannot be restored must remain downloadable for manual recovery.
 * Browsers do not confirm whether the requested download reached disk.
 */
export function requestBackupDownload(file: ExportResult) {
  const backup = parseFullBackup(file.content);
  downloadExport(file);
  return { filename: file.filename, exportedAt: backup ? Date.parse(backup._exportedAt) : null };
}

// Older backups replace history but omit series. Preserve all matching links.
export function retainedSeriesImpact(backup: FullBackup) {
  if (backup.stores.series !== undefined) return null;
  const ids = new Set((backup.stores.history as TournamentResult[]).map(r => r.id));
  let count = 0;
  const series = getCached('series').map(item => {
    const tournamentIds = item.tournamentIds.filter(id => ids.has(id));
    count += item.tournamentIds.length - tournamentIds.length;
    return { ...item, tournamentIds };
  });
  return count ? { count, series } : null;
}

export async function restoreFullBackup(backup: FullBackup, code = '', allowUnlink = false): Promise<void> {
  const checked = parseFullBackup(JSON.stringify(backup));
  if (!checked) throw new Error('Invalid backup');
  const impact = retainedSeriesImpact(checked);
  if (impact && !allowUnlink) throw new Error('Series links require confirmation');
  await replaceStores(impact ? { ...checked.stores, series: impact.series } : checked.stores);
  recordRestore(code);
}

/**
 * Save using File System Access API (for cloud-synced folders).
 * Returns true if saved, false if unsupported or cancelled.
 */
export async function saveToFileSystem(result: ExportResult): Promise<boolean> {
  if (!('showSaveFilePicker' in window)) return false;
  try {
    const handle = await (window as unknown as { showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
      suggestedName: result.filename,
      types: [{
        description: result.mimeType.includes('json') ? 'JSON' : result.mimeType.includes('csv') ? 'CSV' : 'Text',
        accept: { [result.mimeType]: [`.${result.filename.split('.').pop()}`] },
      }],
    });
    const writable = await handle.createWritable();
    await writable.write(result.content);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}
