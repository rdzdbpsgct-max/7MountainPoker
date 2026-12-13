import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { OfflineVoiceButton } from './OfflineVoiceButton';
import { BottomSheet } from './BottomSheet';
import { exportFullBackup, parseFullBackup, restoreFullBackup, downloadExport, type FullBackup } from '../domain/cloudExport';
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

/** Central place for everything that protects the user's data. */
export function DataBackupModal({ onClose }: Props) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() => getLastBackupAt());
  const [pending, setPending] = useState<FullBackup | null>(null);
  const [saveCurrentFirst, setSaveCurrentFirst] = useState(true);
  const [recovery, setRecovery] = useState(fallbackUpdatedAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    void getStorageStatus().then((s) => { if (alive) setStatus(s); });
    return () => { alive = false; };
  }, []);

  const exportNow = () => {
    downloadExport(exportFullBackup(__APP_VERSION__));
    markBackupDone();
    setLastBackupAt(getLastBackupAt());
    showToast(t('backup.exported'));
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

  const confirmRestore = async () => {
    if (!pending || busy) return;
    setBusy(true);
    setError('');
    try {
      if (saveCurrentFirst) {
        downloadExport(exportFullBackup(__APP_VERSION__));
        markBackupDone();
        setLastBackupAt(getLastBackupAt());
      }
      await restoreFullBackup(pending);
      try { sessionStorage.setItem('poker-timer-restored', '1'); } catch { /* optional confirmation */ }
      window.location.reload();
    } catch {
      setError(t('backup.failed'));
      setBusy(false);
    }
  };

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
          {t('storage.recovery')} {new Date(recovery).toLocaleString()}
          <button type="button" className="min-h-11 px-2 underline" onClick={() => {
            try {
              const content = JSON.stringify({ _backupVersion: 1, _exportedAt: new Date(recovery).toISOString(),
                _appVersion: __APP_VERSION__, stores: fallbackStores() });
              downloadExport({ filename: '7mountain-fallback.json', mimeType: 'application/json', content });
              markFallbackExported();
              setRecovery(null);
            } catch { setError(t('backup.invalidFile')); }
          }}>{t('storage.download')}</button>
        </aside>}
        <OfflineVoiceButton />
        {/* Status */}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700/40 p-3">
          <dt className="text-gray-500 dark:text-gray-400">{t('backup.lastBackup')}</dt>
          <dd className="text-gray-900 dark:text-gray-100 font-medium" data-testid="last-backup">
            {lastBackupAt ? new Date(lastBackupAt).toLocaleString() : t('backup.never')}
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
          disabled={busy} onClick={exportNow}
          className="w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-semibold text-white btn-accent-gradient"
          data-testid="backup-export"
        >
          {t('backup.export')}
        </button>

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
                ? t('backup.restoreFrom', { date: new Date(summary.exportedAt).toLocaleString() })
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
            <label className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-100">
              <input disabled={busy} type="checkbox" checked={saveCurrentFirst} onChange={(e) => setSaveCurrentFirst(e.target.checked)} className="w-5 h-5" />
              {t('backup.saveCurrentFirst')}
            </label>
            <div className="flex gap-2">
              <button
                disabled={busy} onClick={() => setPending(null)}
                className="flex-1 min-h-11 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100"
              >
                {t('common.cancel')}
              </button>
              <button
                disabled={busy} onClick={confirmRestore}
                className="flex-1 min-h-11 rounded-lg text-sm font-semibold text-white bg-red-700 hover:bg-red-800"
                data-testid="backup-restore-confirm"
              >
                {t('backup.restoreConfirm')}
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
