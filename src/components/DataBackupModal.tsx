import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { lastTrial, probeLocalServices, rehearseRestore } from '../domain/logic';
import { OfflineVoiceButton } from './OfflineVoiceButton';
import { BottomSheet } from './BottomSheet';
import { exportFullBackup, parseFullBackup, restoreFullBackup, requestBackupDownload, type FullBackup } from '../domain/cloudExport';
import {
  formatBytes,
  getLastBackupAt,
  getStorageStatus,
  markBackupDone,
  requestPersistentStorage,
  summarizeBackup,
  type StorageStatus,
} from '../domain/dataSafety';
import { BACKUP_STORES, MAX_IMPORT_BYTES } from '../domain/importValidation';
import { fallbackStores, fallbackUpdatedAt, markFallbackExported, hasAudioFile, storageMode } from '../domain/storage';
import { showToast } from '../domain/toast';

interface Props {
  onClose: () => void;
}

type DownloadPurpose = 'export' | 'recovery' | 'beforeRestore';
type Download = ReturnType<typeof requestBackupDownload> & { purpose: DownloadPurpose };

/** Central place for everything that protects the user's data. */
export function DataBackupModal({ onClose }: Props) {
  const { t, language } = useTranslation();
  const [trial, setTrial] = useState(lastTrial);
  const [verified, setVerified] = useState<boolean>();
  const [checks, setChecks] = useState<Awaited<ReturnType<typeof probeLocalServices>>>();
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
  const [pending, setPending] = useState<FullBackup | null>(null);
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

  const requestDownload = (purpose: DownloadPurpose) => {
    if (busy || (purpose === 'recovery' && !recovery)) return;
    setError('');
    setDownload(null);
    try {
      const file = purpose === 'recovery' && recovery ? {
        filename: '7mountain-fallback.json',
        mimeType: 'application/json',
        content: JSON.stringify({ _backupVersion: 1, _exportedAt: new Date(recovery).toISOString(),
          _appVersion: __APP_VERSION__, stores: fallbackStores() }),
      } : exportFullBackup(__APP_VERSION__);
      setDownload({ purpose, ...requestBackupDownload(file) });
    } catch { setError(t('backup.downloadFailed')); }
  };

  const confirmDownload = () => {
    if (download?.exportedAt == null) return;
    if (download.purpose === 'recovery') {
      markFallbackExported();
      setRecovery(null);
    } else {
      markBackupDone(download.exportedAt);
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
    setDownload(null);
    setSaveCurrentFirst(true);
    setError('');
    if (file.size > MAX_IMPORT_BYTES) { setError(t('backup.tooLarge')); return; }
    setBusy(true);
    try {
      const backup = parseFullBackup(await file.text());
      if (backup) setPending(backup);
      else setError(t('backup.invalidFile'));
    } catch { setError(t('backup.invalidFile')); }
    finally { setBusy(false); }
  };

  const backupReady = download?.purpose === 'beforeRestore' && download.exportedAt !== null;
  const confirmRestore = async () => {
    if (!pending || busy || (saveCurrentFirst && !backupReady)) return;
    setBusy(true);
    setError('');
    try {
      if (saveCurrentFirst) confirmDownload();
      await restoreFullBackup(pending);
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
          {download.purpose !== 'beforeRestore' && (
            <button type="button" disabled={busy} onClick={confirmDownload} className="min-h-11 underline"
              data-testid="backup-confirm-saved">
              {t('backup.confirmSaved')}
            </button>
          )}
        </>}
    </div>
  );

  const unchanged = pending ? BACKUP_STORES.filter(key => !Object.prototype.hasOwnProperty.call(pending.stores, key)) : [];
  const missing = Array.isArray(pending?.stores.audioMappings)
    ? pending.stores.audioMappings.filter(mapping => !hasAudioFile(mapping.audioFileId)).length : 0;
  const summary = pending ? summarizeBackup(pending) : null;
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

        <p className="text-sm text-gray-600 dark:text-gray-300">{t('backup.localOnlyHint')}</p>

        <p className="text-sm text-gray-700 dark:text-gray-200">{t('backup.audio')}</p>
        {busy && <p role="status">{t('backup.busy')}</p>}
        {storageMode() !== 'ready' && <p role="alert">{t('storage.limited')}</p>}

        {recovery && <aside className="text-sm text-amber-900 dark:text-amber-200">
          {t('storage.recovery')} {new Date(recovery).toLocaleString(language)}
          <button type="button" disabled={busy} className="min-h-11 px-2 underline" onClick={() => requestDownload('recovery')}>
            {t('storage.download')}
          </button>
          {download?.purpose === 'recovery' && downloadNotice}
        </aside>}
        <OfflineVoiceButton />
        <section className="space-y-2 text-sm text-gray-800 dark:text-gray-100">
          <button className="desk-btn" disabled={busy} onClick={async () => {
            setBusy(true);
            try { setChecks(await probeLocalServices(language)); }
            finally { setBusy(false); }
          }}>{t('desk.probe')}</button>
          {checks && <div role="status">
            <p>{t('desk.storage')} · {t(checks.storage && storageMode() === 'ready' ? 'desk.yes' : 'desk.no')}</p>
            <p>{t('desk.tv')} · {t(checks.tv ? 'desk.yes' : 'desk.no')}</p>
            <p>{t('desk.voice')} · {t(checks.voice ? 'desk.yes' : 'desk.no')}</p>
          </div>}
          <details>
            <summary className="cursor-pointer min-h-11 py-3 font-medium">{t('desk.trial')}</summary>
            <p>{t('desk.trialHint')}</p>
            <input className="desk-field" type="file" accept=".json,application/json" aria-label={t('desk.trial')}
              data-testid="trial-input" disabled={busy} onChange={checkTrial} />
            {verified !== undefined && <p role="status" data-testid="trial-status">{t(verified ? 'desk.trialOk' : 'desk.trialFail')}</p>}
            {trial && <p>{t('desk.lastTrial')} · {new Date(trial).toLocaleString(language)}</p>}
          </details>
        </section>
        {/* Status */}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700/40 p-3">
          <dt className="text-gray-500 dark:text-gray-400">{t('backup.lastConfirmed')}</dt>
          <dd className="text-gray-900 dark:text-gray-100 font-medium" data-testid="last-backup">
            {lastBackupAt ? new Date(lastBackupAt).toLocaleString(language) : t('backup.never')}
          </dd>
          <dt className="text-gray-500 dark:text-gray-400">{t('backup.persistLabel')}</dt>
          <dd className="text-gray-900 dark:text-gray-100 font-medium">{persistLabel}</dd>
          {status?.usageBytes != null && (
            <>
              <dt className="text-gray-500 dark:text-gray-400">{t('backup.usage')}</dt>
              <dd className="text-gray-900 dark:text-gray-100">
                {formatBytes(status.usageBytes)}
                {status.quotaBytes ? ` / ${formatBytes(status.quotaBytes)}` : ''}
              </dd>
            </>
          )}
        </dl>

        {status?.persist === 'best-effort' && (
          <button
            onClick={() => { void askPersist(); }}
            className="w-full min-h-11 px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            {t('backup.persistRequest')}
          </button>
        )}

        <button
          disabled={busy} onClick={() => requestDownload('export')}
          className="w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-semibold text-white btn-accent-gradient"
          data-testid="backup-export"
        >
          {t('backup.export')}
        </button>
        {download?.purpose === 'export' && downloadNotice}

        <div className="space-y-2">
          <label className="w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-medium flex items-center justify-center cursor-pointer bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white">
            {t('backup.import')}
            <input disabled={busy || storageMode() !== 'ready'} type="file" accept=".json,application/json" className="sr-only" onChange={onFile} data-testid="backup-import-input" />
          </label>
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </div>

        {summary && (
          <div role="alertdialog" aria-labelledby="restore-title" className="rounded-xl border-2 border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-950/30 p-4 space-y-3">
            <p id="restore-title" className="font-semibold text-red-700 dark:text-red-300">{t('backup.restoreTitle')}</p>
            <p className="text-sm text-gray-700 dark:text-gray-200">
              {summary.exportedAt
                ? t('backup.restoreFrom', { date: new Date(summary.exportedAt).toLocaleString(language) })
                : t('backup.restoreUnknownDate')}
            </p>
            <ul className="text-sm text-gray-700 dark:text-gray-200 list-disc pl-5">
              <li>{t('backup.countTournaments', { n: summary.tournaments })}</li>
              <li>{t('backup.countLeagues', { n: summary.leagues, days: summary.gameDays })}</li>
              <li>{t('backup.countTemplates', { n: summary.templates })}</li>
              <li>{t('backup.preview', { series: summary.series, missing })}</li>
              {unchanged.length > 0 && <li>{t('backup.partial', { stores: unchanged.join(', ') })}</li>}
              <li>{t('backup.countPlayers', { n: summary.players })}</li>
            </ul>
            <p className="text-sm font-medium text-red-700 dark:text-red-300">{t('backup.restoreWarning')}</p>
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
            {(!saveCurrentFirst || backupReady) && (
              <button
                disabled={busy} onClick={confirmRestore}
                className="w-full min-h-11 px-2 py-2 rounded-lg text-sm font-semibold text-white bg-red-700 hover:bg-red-800"
                data-testid="backup-restore-confirm"
              >
                {saveCurrentFirst ? t('backup.confirmAndRestore') : t('backup.restoreConfirm')}
              </button>
            )}
            <button
              disabled={busy} onClick={() => { setDownload(null); setPending(null); setError(''); }}
              className="w-full min-h-11 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100"
            >
              {t('common.cancel')}
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
