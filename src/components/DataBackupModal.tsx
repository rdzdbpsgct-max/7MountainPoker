import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { backupReceipt, codeMatches, lastReceipt, lastRestore, lastTrial, rehearseRestore, saveReceipt, transferCode, type BackupReceipt } from '../domain/logic';
import type { TournamentCheckpoint } from '../domain/types';
import { OfflineCheck } from './OfflineCheck';
import { RestorePreview } from './RestorePreview';
import { BottomSheet } from './BottomSheet';
import { exportFullBackup, parseFullBackup, restoreFullBackup, retainedSeriesImpact, requestBackupDownload, type FullBackup } from '../domain/cloudExport';
import {
  formatBytes,
  getLastBackupAt,
  getStorageStatus,
  requestPersistentStorage,
  type StorageStatus,
} from '../domain/dataSafety';
import { MAX_IMPORT_BYTES } from '../domain/importValidation';
import { fallbackStores, fallbackUpdatedAt, markFallbackExported, storageMode } from '../domain/storage';
import { showToast } from '../domain/toast';

interface Props {
  onClose: () => void;
  inGame: boolean;
  snapshot?: (() => TournamentCheckpoint) | undefined;
}

type DownloadPurpose = 'export' | 'recovery' | 'beforeRestore';
type Download = ReturnType<typeof requestBackupDownload> & { purpose: DownloadPurpose; receipt: BackupReceipt | null };

/** Central place for everything that protects the user's data. */
export function DataBackupModal({ onClose, snapshot, inGame }: Props) {
  const { t, language } = useTranslation();
  const [trial, setTrial] = useState(lastTrial);
  const [verified, setVerified] = useState<boolean>();
  const [receipt, setReceipt] = useState(lastReceipt);
  const [restored] = useState(lastRestore);
  const [input, setInput] = useState('');
  const checkTrial = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setVerified(undefined);
    try {
      setVerified(file.size <= MAX_IMPORT_BYTES && await rehearseRestore(await file.text()));
      setTrial(lastTrial());
    } catch { setVerified(false); }
    finally { setBusy(false); }
  };
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() => getLastBackupAt());
  const [pending, setPending] = useState<{ backup: FullBackup; code: string; links: number } | null>(null);
  const [allowUnlink, setAllowUnlink] = useState(false);
  const [saveCurrentFirst, setSaveCurrentFirst] = useState(true);
  const [download, setDownload] = useState<Download | null>(null);
  const [recovery, setRecovery] = useState(fallbackUpdatedAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    void getStorageStatus().then((s) => { if (alive) setStatus(s); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (pending) document.getElementById('restore-title')?.focus();
  }, [pending]);

  const requestDownload = async (purpose: DownloadPurpose) => {
    if (busy || (purpose === 'recovery' && !recovery)) return;
    setBusy(true);
    setError('');
    setDownload(null);
    try {
      const file = purpose === 'recovery' && recovery ? {
        filename: '7mountain-fallback.json',
        mimeType: 'application/json',
        content: JSON.stringify({ _backupVersion: 1, _exportedAt: new Date(recovery).toISOString(),
          _appVersion: __APP_VERSION__, stores: fallbackStores() }),
      } : exportFullBackup(__APP_VERSION__, snapshot?.());
      // Start the download in the click handler before awaiting the comparison code.
      const request = requestBackupDownload(file);
      const receipt = request.exportedAt === null ? null
        : backupReceipt(JSON.parse(file.content) as FullBackup, await transferCode(file.content));
      setDownload({ purpose, ...request, receipt });
    } catch { setError(t('backup.downloadFailed')); }
    finally { setBusy(false); }
  };

  const confirmDownload = () => {
    if (download?.exportedAt == null) return;
    if (download.purpose === 'recovery') {
      markFallbackExported();
      setRecovery(null);
    } else {
      if (!download.receipt) return;
      saveReceipt(download.receipt);
      const stored = lastReceipt();
      if (stored?.at !== download.exportedAt) setError(t('transfer.notRecorded'));
      setReceipt(stored);
      setLastBackupAt(getLastBackupAt());
    }
    setDownload(null);
  };

  const askPersist = async () => {
    const result = await requestPersistentStorage();
    setStatus(await getStorageStatus());
    showToast(result === 'persisted' ? t('backup.persistGranted') : t('backup.persistDenied'));
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPending(null);
    setInput('');
    setDownload(null);
    setAllowUnlink(false);
    setSaveCurrentFirst(true);
    setError('');
    if (file.size > MAX_IMPORT_BYTES) { setError(t('backup.tooLarge')); return; }
    setBusy(true);
    try {
      const text = await file.text();
      const backup = parseFullBackup(text);
      if (!backup) { setError(t('backup.invalidFile')); return; }
      if (!await rehearseRestore(text).catch(() => false)) { setError(t('desk.trialFail')); return; }
      setTrial(lastTrial());
      setPending({ backup, links: retainedSeriesImpact(backup)?.count ?? 0, code: await transferCode(text) });
    } catch { setError(t('backup.invalidFile')); }
    finally { setBusy(false); }
  };

  const matches = !!pending && (!pending.links || allowUnlink) && codeMatches(pending.code, input);
  const backupReady = download?.purpose === 'beforeRestore' && download.exportedAt !== null;
  const confirmRestore = async () => {
    if (inGame || !pending || !matches || busy || storageMode() !== 'ready' || (saveCurrentFirst && !backupReady)) return;
    setBusy(true);
    setError('');
    try {
      if (saveCurrentFirst) confirmDownload();
      await restoreFullBackup(pending.backup, pending.code, allowUnlink);
      try { sessionStorage.setItem('poker-timer-restored', '1'); } catch { /* optional confirmation */ }
      window.location.reload();
    } catch {
      setError(t('backup.failed'));
      setBusy(false);
    }
  };

  const downloadNotice = download && (
    <div className="text-sm text-gray-800 dark:text-gray-100 space-y-1">
      {download.exportedAt === null
        ? <p role="alert" className="text-amber-900 dark:text-amber-200">{t('backup.rawOnly')}</p>
        : <>
          <p role="status" data-testid="backup-download-status">
            {t('backup.downloadRequested')}
            <span className="block break-all font-mono text-xs">{download.filename}</span>
          </p>
          {download.purpose !== 'beforeRestore' && download.receipt && (
            download.receipt.code
              ? <p>{t('transfer.code')} · <strong className="font-mono" data-testid="export-code">{download.receipt.code}</strong></p>
              : <p>{t('transfer.noCode')}</p>
          )}
          {download.purpose !== 'beforeRestore' && (
            <button type="button" disabled={busy} onClick={confirmDownload} className="min-h-11 underline"
              data-testid="backup-confirm-saved">
              {t('backup.confirmSaved')}
            </button>
          )}
        </>}
    </div>
  );

  const persistLabel = status === null
    ? '…'
    : status.persist === 'persisted'
      ? t('backup.persistOn')
      : status.persist === 'best-effort'
        ? t('backup.persistOff')
        : t('backup.persistUnsupported');

  return (
    <BottomSheet onClose={() => { if (!busy) onClose(); }} ariaLabelledBy="data-backup-title" maxWidth="max-w-md">
      <div className="p-5 space-y-4 overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <h2 id="data-backup-title" className="text-lg font-bold text-gray-900 dark:text-white">
            💾 {t('backup.title')}
          </h2>
          <button
            disabled={busy} onClick={onClose}
            aria-label={t('common.close')}
            className="w-11 h-11 -mt-2 -mr-2 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            ✕
          </button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300">{t('transfer.local')} {t('backup.audio')}</p>
        <details data-testid="move-guide" className="rounded-xl bg-gray-100 dark:bg-gray-800 px-3 text-gray-900 dark:text-gray-100 text-sm">
          <summary className="cursor-pointer min-h-11 py-3 font-semibold">{t('transfer.guide')}</summary>
          <div className="pb-3 space-y-3">
            <p className="font-mono break-all text-xs">{location.origin + import.meta.env.BASE_URL}</p>
            {(['source', 'target', 'finish'] as const).map(step => (
              <div key={step}>
                <h3 className="font-semibold">{t(`transfer.${step}`)}</h3>
                <p>{t(`transfer.${step}Hint`)}</p>
              </div>
            ))}
          </div>
        </details>
        {inGame && <p className="text-sm text-amber-900 dark:text-amber-200">{t('transfer.live')}</p>}
        {busy && <p role="status">{t('backup.busy')}</p>}
        {storageMode() !== 'ready' && <p role="alert">{t('storage.limited')}</p>}

        {recovery && <aside className="text-sm text-amber-900 dark:text-amber-200">
          {t('storage.recovery')} {new Date(recovery).toLocaleString(language)}
          <button type="button" disabled={busy || !!pending} className="min-h-11 px-2 underline" onClick={() => requestDownload('recovery')}>
            {t('storage.download')}
          </button>
          {download?.purpose === 'recovery' && downloadNotice}
        </aside>}
        {/* Status */}
        <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700/40 p-3">
          <dt className="text-gray-500 dark:text-gray-400">{t('backup.lastConfirmed')}</dt>
          <dd className="text-gray-900 dark:text-gray-100 font-medium" data-testid="last-backup">
            {lastBackupAt ? new Date(lastBackupAt).toLocaleString(language) : t('backup.never')}
          </dd>
          {receipt && <dd data-testid="saved-scope" className="col-span-2 text-gray-800 dark:text-gray-100 break-words">
            <p>{t('transfer.savedScope', { games: receipt.tournaments, leagues: receipt.leagues, days: receipt.gameDays })}</p>
            <p>{t(receipt.checkpoint ? 'transfer.withGame' : 'transfer.noGame')}</p>
            {receipt.code && <p>{t('transfer.code')} · <strong className="font-mono">{receipt.code}</strong></p>}
          </dd>}
          {trial && <>
            <dt className="text-gray-600 dark:text-gray-300">{t('desk.lastTrial')}</dt>
            <dd className="text-gray-900 dark:text-gray-100" data-testid="last-trial">{new Date(trial).toLocaleString(language)}</dd>
          </>}
          {restored && <>
            <dt className="text-gray-600 dark:text-gray-300">{t('transfer.restored')}</dt>
            <dd className="text-gray-900 dark:text-gray-100 break-all" data-testid="last-restore">
              {new Date(restored.at).toLocaleString(language)}
              {restored.code && <strong className="block font-mono">{restored.code}</strong>}
            </dd>
          </>}
          <dt className="text-gray-500 dark:text-gray-400">{t('backup.persistLabel')}</dt>
          <dd className="text-gray-900 dark:text-gray-100 font-medium">{persistLabel}</dd>
          {status?.usageBytes != null && (
            <>
              <dt className="text-gray-500 dark:text-gray-400">{t('backup.usage')}</dt>
              <dd className="text-gray-900 dark:text-gray-100">
                {formatBytes(status.usageBytes, language)}
                {status.quotaBytes ? ` / ${formatBytes(status.quotaBytes, language)}` : ''}
              </dd>
            </>
          )}
        </dl>

        {restored && lastBackupAt && restored.at > lastBackupAt && (
          <p className="text-sm text-amber-900 dark:text-amber-200">{t('transfer.afterRestore')}</p>
        )}
        {status?.persist === 'best-effort' && (
          <button
            onClick={() => { void askPersist(); }}
            className="w-full min-h-11 px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            {t('backup.persistRequest')}
          </button>
        )}

        <button
          disabled={busy || !!pending} onClick={() => requestDownload('export')}
          className="w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-semibold text-white btn-accent-gradient"
          data-testid="backup-export"
        >
          {t('backup.export')}
        </button>
        {download?.purpose === 'export' && downloadNotice}

        <div className="space-y-2">
          {inGame ? <p className="text-sm text-gray-700 dark:text-gray-200">{t('transfer.setupOnly')}</p> :
          <label className="focus-within:ring-2 w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-medium flex items-center justify-center cursor-pointer bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white">
            {t('backup.import')}
            <input disabled={busy || storageMode() !== 'ready'} type="file" accept=".json,application/json" className="sr-only" onChange={onFile} data-testid="backup-import-input" />
          </label>}
          {error && !pending && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </div>

        {pending && (
          <div role="alertdialog" aria-labelledby="restore-title" className="rounded-xl border-2 border-gray-300 dark:border-gray-600 p-3 space-y-3 text-sm text-gray-900 dark:text-gray-100">
            <RestorePreview unlink={pending.links > 0} backup={pending.backup} code={pending.code} input={input} disabled={busy} onInput={setInput} />
            <h3 className="font-bold">{t('transfer.safeguard')}</h3>
            {pending.links > 0 && (
              <label className="flex min-h-11 items-center gap-2 text-amber-900 dark:text-amber-200">
                <input type="checkbox" className="w-5 h-5 shrink-0" disabled={busy} data-testid="allow-unlink"
                  checked={allowUnlink} onChange={e => setAllowUnlink(e.target.checked)} />
                {t('quality.unlink', { n: pending.links })}
              </label>
            )}
            <label className="flex min-h-11 items-center gap-2 text-sm text-gray-800 dark:text-gray-100">
              <input disabled={busy} type="checkbox" checked={saveCurrentFirst} onChange={(e) => {
                setDownload(null);
                setSaveCurrentFirst(e.target.checked);
              }} className="w-5 h-5 shrink-0" />
              {t('backup.saveCurrentFirst')}
            </label>
            {saveCurrentFirst && (
              <button type="button" disabled={busy} onClick={() => requestDownload('beforeRestore')}
                data-testid="backup-restore-download"
                className="w-full min-h-11 px-2 py-2 rounded-lg text-sm font-semibold text-white btn-accent-gradient">
                {t('backup.downloadBeforeRestore')}
              </button>
            )}
            {download?.purpose === 'beforeRestore' && downloadNotice}
            {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
            {(!saveCurrentFirst || backupReady) && <>
              <h3 className="font-bold">{t('transfer.replace')}</h3>
              <p className="text-red-700 dark:text-red-300">{t('backup.restoreWarning')} {!saveCurrentFirst && t('transfer.skip')}</p>
              <button
                disabled={busy || !matches || storageMode() !== 'ready'} onClick={confirmRestore}
                className="w-full min-h-11 px-2 py-2 rounded-lg text-sm font-semibold text-white bg-red-700 hover:bg-red-800"
                data-testid="backup-restore-confirm"
              >
                {saveCurrentFirst ? t('backup.confirmAndRestore') : t('backup.restoreConfirm')}
              </button>
            </>}
            <button
              disabled={busy} onClick={() => { setDownload(null); setPending(null); setError(''); }}
              className="w-full min-h-11 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100"
            >
              {t('common.cancel')}
            </button>
          </div>
        )}
        {!pending && <section className="text-sm text-gray-800 dark:text-gray-100">
          <details>
            <summary className="cursor-pointer min-h-11 py-3 font-medium">{t('desk.trial')}</summary>
            <p>{t('desk.trialHint')}</p>
            <input className="desk-field" type="file" accept=".json,application/json" aria-label={t('desk.trial')}
              data-testid="trial-input" disabled={busy} onChange={checkTrial} />
            {verified !== undefined && <p role="status" data-testid="trial-status">{t(verified ? 'desk.trialOk' : 'desk.trialFail')}</p>}
          </details>
          <OfflineCheck key={language} disabled={busy} />
        </section>}
      </div>
    </BottomSheet>
  );
}
