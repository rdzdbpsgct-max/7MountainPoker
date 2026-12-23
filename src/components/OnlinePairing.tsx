import type { HostStatus } from '../domain/remote';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useTranslation } from '../i18n';

interface Props {
  status: HostStatus | null;
  onStart: () => void;
  onStop: () => void;
}

const statusLabels = {
  initializing: 'remote.connecting',
  ready: 'shareHub.ready',
  connected: 'remote.connected',
  error: 'remote.error',
} as const;

export function OnlinePairing({ status, onStart, onStop }: Props) {
  const { t } = useTranslation();
  const active = status !== null;
  const online = useOnlineStatus();

  return (
    <section className="space-y-2 rounded-xl border border-gray-200 dark:border-gray-700 p-3">
      <p role="status" className={`text-sm font-semibold ${status === 'error' ? 'text-red-700 dark:text-red-300' : 'text-gray-900 dark:text-white'}`}>
        {t(active ? statusLabels[status] : online ? 'shareHub.localOnly' : 'app.offlineNotice')}
      </p>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        {t(active ? 'shareHub.activeHint' : 'shareHub.connectHint')}
      </p>
      <button
        type="button"
        data-testid={active ? 'pairing-stop' : 'pairing-start'}
        disabled={!active && !online}
        onClick={active ? onStop : onStart}
        className={`disabled:opacity-60 min-h-11 w-full rounded-lg border px-3 py-2 text-sm font-medium active:scale-[0.97] ${
          active
            ? 'border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30'
            : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700'
        }`}
      >
        {t(active ? 'shareHub.disconnectAll' : 'shareHub.connectOnline')}
      </button>
    </section>
  );
}
