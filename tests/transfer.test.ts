import { webcrypto } from 'node:crypto';
import { backupReceipt, codeMatches, lastReceipt, lastRestore, recordRestore, saveReceipt, transferCode } from '../src/domain/transfer';
import { coversApp, offlineState } from '../src/domain/offline';
import { createFullBackup, exportFullBackup, parseFullBackup, restoreFullBackup } from '../src/domain/cloudExport';
import { getLastBackupAt, markBackupDone, shouldShowBackupReminder } from '../src/domain/dataSafety';
import { defaultConfig, defaultSettings, getCached, initStorage, lastTrial, rehearseRestore } from '../src/domain/logic';
import type { TournamentCheckpoint } from '../src/domain/types';

const code = 'ABCDEF012345';
const receipt = { at: 1000, code, tournaments: 1, leagues: 2, gameDays: 3, checkpoint: true };

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('backup handover', () => {
  it('uses the first 12 hexadecimal characters of SHA-256 and detects changed text', async () => {
    vi.stubGlobal('crypto', webcrypto);
    expect(await transferCode('abc')).toBe('BA7816BF8F01');
    expect(await transferCode('abc ')).not.toBe(await transferCode('abc'));
  });

  it('still supports the manual preview when Web Crypto is unavailable', async () => {
    vi.stubGlobal('crypto', {});
    expect(await transferCode('test')).toBe('');
    expect(codeMatches('', 'abcd')).toBe(false);
  });

  it('accepts case and separators but rejects incomplete or modified codes', () => {
    expect(codeMatches(code, '')).toBe(true);
    expect(codeMatches(code, 'abcd-ef01 2345')).toBe(true);
    expect(codeMatches(code, 'abcd')).toBe(false);
    expect(codeMatches(code, 'ABCDEF012346')).toBe(false);
  });

  it('keeps only counts, timestamp, snapshot presence and code after confirmation', () => {
    const b = { _backupVersion: 1, _exportedAt: new Date(1000).toISOString(), _appVersion: '7.16.0',
      stores: { history: [{ name: 'Private' }], leagues: [{}, {}], gameDays: [{}, {}, {}], checkpoint: { name: 'Private' } } };
    const summary = backupReceipt(b, code);
    expect(getLastBackupAt()).toBeNull();
    saveReceipt(summary);
    expect(lastReceipt()).toEqual(receipt);
    expect(localStorage.getItem('poker-timer-backup-receipt')).not.toContain('Private');
    expect(lastRestore()).toBeNull();
  });

  it('does not associate a stale receipt with a new timestamp', () => {
    saveReceipt(receipt);
    markBackupDone(2000);
    expect(lastReceipt()).toBeNull();
  });

  it('discards malformed receipt metadata', () => {
    markBackupDone(1000);
    for (const patch of [{ code: 'invalid' }, { tournaments: -1 }, { leagues: 1.1 }, { checkpoint: 'yes' }]) {
      localStorage.setItem('poker-timer-backup-receipt', JSON.stringify({ ...receipt, ...patch }));
      expect(lastReceipt()).toBeNull();
    }
    localStorage.setItem('poker-timer-backup-receipt', '{');
    expect(lastReceipt()).toBeNull();
  });

  it('a safety copy before restore cannot silence reminders for the incoming data', () => {
    saveReceipt(receipt);
    expect(shouldShowBackupReminder(3, 0, 1100)).toBe(false);
    recordRestore(code, 1200);
    expect(lastRestore()).toEqual({ at: 1200, code });
    expect(shouldShowBackupReminder(3, 0, 1300)).toBe(true);
    recordRestore('', 1400);
    expect(lastRestore()).toEqual({ at: 1400, code: '' });
    markBackupDone(1500);
    expect(shouldShowBackupReminder(3, 0, 1600)).toBe(false);
  });

  it('exports the live timer snapshot without overwriting the cached checkpoint', async () => {
    await initStorage();
    const snapshot: TournamentCheckpoint = {
      version: 1, savedAt: new Date().toISOString(), config: defaultConfig(), settings: defaultSettings(),
      timer: { currentLevelIndex: 0, remainingSeconds: 37, wasRunning: false },
    };
    const before = getCached('checkpoint');
    const exported = parseFullBackup(exportFullBackup('7.16.0', snapshot).content);
    expect(exported?.stores.checkpoint).toMatchObject({ timer: { remainingSeconds: 37 } });
    expect(getCached('checkpoint')).toBe(before);
  });

  it('keeps rehearsal separate from both confirmations and restores', async () => {
    await initStorage();
    const backup = createFullBackup('7.16.0');
    expect(await rehearseRestore(JSON.stringify(backup))).toBe(true);
    expect(lastTrial()).toBeGreaterThan(0);
    expect(lastRestore()).toBeNull();
    expect(getLastBackupAt()).toBeNull();
  });

  it('writes no restore code for an invalid backup', async () => {
    await initStorage();
    const backup = createFullBackup('7.16.0');
    backup.stores.checkpoint = { version: 0 };
    await expect(restoreFullBackup(backup, code)).rejects.toThrow();
    expect(lastRestore()).toBeNull();
  });
});

describe('offline files', () => {
  const base = 'https://example.test/7MountainPoker/';
  const files = ['assets/index-hash.js', 'assets/index-style.css', 'assets/extra-123.js'];
  const entry = base + files[0];
  const cached = [...files, 'index.html', 'audio-index.json', 'offline-index.json'].map(f => base + f + '?__WB_REVISION__=hash');

  it('recognizes the current build under a subpath including lazy chunks', () => {
    expect(coversApp({ files }, base, entry, cached)).toBe(true);
  });

  it('rejects missing files including the voice file index and the HTML shell', () => {
    for (const url of cached) expect(coversApp({ files }, base, entry, cached.filter(v => v !== url))).toBe(false);
  });

  it('rejects an old entry or a different site scope', () => {
    expect(coversApp({ files }, base, base + 'assets/old.js', cached)).toBe(false);
    expect(coversApp({ files }, base, entry, cached.map(s => s.replace('/7MountainPoker/', '/')))).toBe(false);
  });

  it('does not trust invalid or incomplete file indexes', () => {
    for (const index of [null, {}, { files: [] }, { files: [files[0]] }, { files: [...files, '../foo.js'] }]) {
      expect(coversApp(index, base, entry, cached)).toBe(false);
    }
  });

  it('reserves full readiness for all four successful checks', () => {
    const ok = { app: true, storage: true, tv: true, voice: true };
    expect(offlineState(ok)).toBe('complete');
    expect(offlineState({ ...ok, voice: false })).toBe('core');
    expect(offlineState({ ...ok, tv: false })).toBe('core');
    expect(offlineState({ ...ok, app: false })).toBe('incomplete');
    expect(offlineState({ ...ok, storage: false })).toBe('incomplete');
  });
});
