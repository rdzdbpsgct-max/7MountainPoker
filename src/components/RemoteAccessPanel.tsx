import type { RemoteAccess } from '../domain/remote';
import { SpectatorAccess } from './SpectatorAccess';
import { useTranslation } from '../i18n';

interface Props {
  access: RemoteAccess;
  peerId: string;
}

export function RemoteAccessPanel({ access, peerId }: Props) {
  const { t } = useTranslation();
  const roles = {
    admin: t('remote.roleAdmin'), cashier: t('remote.roleCashier'),
    viewer: t('remote.roleViewer'), display: t('shareHub.displayTitle'),
  };
  return (
    <div className="space-y-2 text-sm text-gray-800 dark:text-gray-100">
      <SpectatorAccess peerId={peerId} access={access} />
      <h4 className="font-semibold">{t('spectator.single')}</h4>
      <p className="text-xs text-gray-600 dark:text-gray-300">{t('remote.accessHint')}</p>
      <div aria-live="polite">
        {access.devices.map(({ id, role, status }) => (
          <div key={id} className="flex flex-wrap gap-2 items-center py-1 border-b border-gray-200 dark:border-gray-700">
            <div className="mr-auto">
              <strong>{roles[role]}</strong> <code>{id.slice(0, 6)}</code>
              {status !== 'pending' && <p className="text-xs">{t(status === 'connected' ? 'remote.connected' : 'remote.offline')}</p>}
            </div>
            {status === 'pending' && (
              <button onClick={() => access.approve(id)} className="min-h-11 rounded-lg px-3 btn-accent-gradient text-white">
                {t('remote.approve')}
              </button>
            )}
            <button onClick={() => access.revoke(id)} className="min-h-11 px-2 text-red-700 dark:text-red-300">
              {t(status === 'pending' ? 'remote.deny' : 'remote.revoke')}
            </button>
          </div>
        ))}
      </div>
      <button onClick={access.renew} className="min-h-11 text-xs underline">{t('remote.renew')}</button>
    </div>
  );
}
