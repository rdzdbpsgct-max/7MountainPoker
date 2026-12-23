import { QRCodeSVG } from 'qrcode.react';
import { buildSpectatorUrl, MAX_SPECTATORS, type RemoteAccess } from '../domain/remote';
import { showToast } from '../domain/toast';
import { useTranslation } from '../i18n';

interface Props {
  peerId: string;
  access: RemoteAccess;
}

export function SpectatorAccess({ peerId, access }: Props) {
  const { t } = useTranslation();
  const { spectators } = access;
  const url = spectators && buildSpectatorUrl(peerId, spectators.secret);

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t('log.copied'));
    } catch {
      showToast(t('clipboard.copyFailed'));
    }
  }

  return (
    <section className="space-y-2 rounded-xl border border-gray-200 dark:border-gray-700 p-3">
      <h4 className="font-semibold">{t('spectator.title')}</h4>
      <p>{t('spectator.scope', { max: MAX_SPECTATORS })}</p>
      <p className="text-xs text-gray-600 dark:text-gray-300">{t('spectator.network')}</p>
      <button
        type="button"
        onClick={() => access.setSpectatorsEnabled(!spectators)}
        className={`min-h-11 w-full rounded-lg border px-3 py-2 font-medium ${spectators
          ? 'border-red-300 dark:border-red-700 text-red-700 dark:text-red-300'
          : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800'}`}
      >
        {t(spectators ? 'spectator.stop' : 'spectator.start')}
      </button>
      {spectators && url && (
        <>
          <p role="status">{t('spectator.active', { count: spectators.count, max: MAX_SPECTATORS })}</p>
          <button type="button" className="min-h-11 w-full rounded-lg px-3 btn-accent-gradient text-white" onClick={copy}>
            {t('spectator.copy')}
          </button>
          <details>
            <summary className="min-h-11 cursor-pointer py-3 text-center">{t('spectator.qr')}</summary>
            <QRCodeSVG value={url} title={t('spectator.qr')} className="mx-auto max-w-full h-auto rounded-lg" size={220} marginSize={4} level="M" />
          </details>
        </>
      )}
    </section>
  );
}
