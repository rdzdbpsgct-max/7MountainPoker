import type { FullBackup } from './cloudExport';
import { getLastBackupAt, lastRestoreAt, markBackupDone, summarizeBackup } from './dataSafety';
import { record } from './importValidation';

const receiptKey = 'poker-timer-backup-receipt';
const restoreKey = 'poker-timer-last-restore';
const restoreCodeKey = 'poker-timer-restore-code';

export interface BackupReceipt {
  at: number;
  code: string;
  tournaments: number;
  leagues: number;
  gameDays: number;
  checkpoint: boolean;
}

// Short comparison aid for an accidental mix-up, never an authenticity check.
export async function transferCode(text: string): Promise<string> {
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes, 0, 6), n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
  } catch { return ''; }
}

export function codeMatches(code: string, input: string): boolean {
  return !input.trim() || (!!code && input.toUpperCase().replace(/[\s-]/g, '') === code);
}

export function backupReceipt(backup: FullBackup, code: string): BackupReceipt {
  const { tournaments, leagues, gameDays } = summarizeBackup(backup);
  return { at: Date.parse(backup._exportedAt), code, tournaments, leagues, gameDays,
    checkpoint: !!backup.stores.checkpoint };
}

export function saveReceipt(receipt: BackupReceipt): void {
  markBackupDone(receipt.at);
  try { localStorage.setItem(receiptKey, JSON.stringify(receipt)); } catch { /* Optional metadata. */ }
}

const validCode = (code: unknown): code is string => typeof code === 'string' && /^[A-F0-9]{12}$/.test(code);

export function lastReceipt(): BackupReceipt | null {
  try {
    const r: unknown = JSON.parse(localStorage.getItem(receiptKey) ?? 'null');
    if (!record(r) || typeof r.at !== 'number' || r.at !== getLastBackupAt() ||
        !(r.code === '' || validCode(r.code)) || typeof r.checkpoint !== 'boolean') return null;
    const { at, code, tournaments, leagues, gameDays, checkpoint } = r;
    const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
    if (!count(tournaments) || !count(leagues) || !count(gameDays)) return null;
    return { at, code, tournaments, leagues, gameDays, checkpoint };
  } catch { return null; }
}

export function recordRestore(code: string, now = Date.now()) {
  try {
    localStorage.removeItem(restoreCodeKey);
    localStorage.setItem(restoreKey, String(now));
    if (validCode(code)) localStorage.setItem(restoreCodeKey, code);
  } catch { /* A committed restore does not depend on optional metadata. */ }
}

export function lastRestore() {
  try {
    const at = lastRestoreAt();
    const code = localStorage.getItem(restoreCodeKey);
    return at ? { at, code: validCode(code) ? code : '' } : null;
  } catch { return null; }
}
