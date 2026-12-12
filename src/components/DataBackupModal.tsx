import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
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

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const backup = parseFullBackup(String(reader.result ?? ''));
      if (!backup) {
        setError(t('backup.invalidFile'));
        setPending(null);
        return;
      }
      setError('');
      setPending(backup);
    };
    reader.readAsText(file);
  };

  const confirmRestore = () => {
    if (!pending) return;
    if (saveCurrentFirst) {
      downloadExport(exportFullBackup(__APP_VERSION__));
    }
    restoreFullBackup(pending);
    showToast(t('toast.backupRestored'));
    // Give the download a moment to start before reloading.
    window.setTimeout(() => window.location.reload(), saveCurrentFirst ? 600 : 0);
  };

  const summary = pending ? summarizeBackup(pending) : null;
  const persistLabel = status === null
    ? '…'
    : status.persist === 'persisted'
      ? t('backup.persistOn')
      : status.persist === 'best-effort'
        ? t('backup.persistOff')
        : t('backup.persistUnsupported');

  return (
    <BottomSheet onClose={onClose} ariaLabelledBy="data-backup-title" maxWidth="max-w-md">
      <div className="p-5 space-y-4 overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <h2 id="data-backup-title" className="text-lg font-bold text-gray-900 dark:text-white">
            💾 {t('backup.title')}
          </h2>
          <button
            onClick={onClose}
            aria-label={t('common.close')}
            className="w-11 h-11 -mt-2 -mr-2 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            ✕
          </button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300">{t('backup.localOnlyHint')}</p>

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
          onClick={exportNow}
          className="w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-semibold text-white btn-accent-gradient"
          data-testid="backup-export"
        >
          {t('backup.export')}
        </button>

        <div className="space-y-2">
          <label className="w-full min-h-11 px-4 py-2.5 rounded-lg text-sm font-medium flex items-center justify-center cursor-pointer bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white">
            {t('backup.import')}
            <input type="file" accept=".json,application/json" className="sr-only" onChange={onFile} data-testid="backup-import-input" />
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
              <li>{t('backup.countPlayers', { n: summary.players })}</li>
            </ul>
            <p className="text-sm font-medium text-red-700 dark:text-red-300">{t('backup.restoreWarning')}</p>
            <label className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-100">
              <input type="checkbox" checked={saveCurrentFirst} onChange={(e) => setSaveCurrentFirst(e.target.checked)} className="w-5 h-5" />
              {t('backup.saveCurrentFirst')}
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setPending(null)}
                className="flex-1 min-h-11 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={confirmRestore}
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
