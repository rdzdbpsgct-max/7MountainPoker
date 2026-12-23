import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../domain/logic';
import { RemoteController, type ControllerStatus, type SpectatorState } from '../domain/remote';
import { useWakeLock } from '../hooks/useWakeLock';
import { useTranslation } from '../i18n';

interface Props {
  peerId: string;
  secret: string;
}

export function SpectatorView({ peerId, secret }: Props) {
  const { t } = useTranslation();
  const client = useRef<RemoteController | null>(null);
  const [status, setStatus] = useState<ControllerStatus | null>(null);
  const [state, setState] = useState<SpectatorState | null>(null);
  useWakeLock(status === 'connected');

  useEffect(() => () => client.current?.destroy(), []);

  function disconnect() {
    client.current?.destroy();
    client.current = null;
    setStatus(null);
    setState(null);
  }

  function connect() {
    disconnect();
    setStatus('connecting');
    client.current = new RemoteController(peerId, {
      onSpectatorState: setState,
      onStatusChange(next) {
        setStatus(next);
        if (next !== 'connected') setState(null);
      },
    }, secret, 'spectator');
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-50 text-center p-4">
      <div className="min-w-0 w-full max-w-2xl space-y-6">
        <h1 className="font-semibold text-xl">{t('spectator.view')}</h1>
        {state ? (
          <section className="space-y-4 tabular-nums">
            <p role="status" className="font-semibold text-(--accent-text)">{t(`timer.${state.timerStatus}`)}</p>
            <p role="timer" className="text-[clamp(2rem,18vw,8rem)] leading-none font-bold tracking-tight">
              {formatTime(state.remainingSeconds)}
            </p>
            <p className="text-3xl font-semibold wrap-anywhere">
              {state.isBreak ? t('timer.break') : (
                <>
                  {state.smallBlind} / {state.bigBlind}
                  {state.ante > 0 && <span className="block text-lg">{t('timer.ante')} {state.ante}</span>}
                </>
              )}
            </p>
            <p>{t('remote.players')} {state.activePlayerCount} / {state.totalPlayerCount}</p>
          </section>
        ) : status === 'denied' || status === 'error' ? (
          <p role="alert">{t(status === 'denied' ? 'spectator.denied' : 'remote.error')}</p>
        ) : status ? (
          <p role="status">{t(status === 'reconnecting' ? 'remote.reconnecting' : 'remote.connecting')}</p>
        ) : (
          <p className="mx-auto max-w-sm">{t('spectator.network')}</p>
        )}
        {(!status || status === 'denied' || status === 'error') && (
          <button type="button" className="min-h-11 px-5 rounded-lg btn-accent-gradient text-white" onClick={connect}>
            {t(status ? 'remote.retry' : 'spectator.watch')}
          </button>
        )}
        {status && status !== 'denied' && (
          <button type="button" className="min-h-11 px-5 underline" onClick={disconnect}>
            {t('remote.disconnect')}
          </button>
        )}
      </div>
    </main>
  );
}
