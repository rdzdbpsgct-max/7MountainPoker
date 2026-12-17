import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import type { DisplayStatePayload } from '../../domain/displayChannel';
import { RemoteController, type ControllerStatus } from '../../domain/remote';
import { type DisplayClock, receiveDisplayClock, applyDisplayTick, deserializeColorUpMap } from '../../domain/displayChannel';
import { sanitizeBranding } from '../../domain/branding';
import { useTranslation } from '../../i18n';
import { DisplayMode } from './DisplayMode';
import { useWakeLock } from '../../hooks/useWakeLock';

const CallTheClock = lazy(() => import('../CallTheClock').then((m) => ({ default: m.CallTheClock })));

interface Props {
  hostPeerId: string;
  secret: string;
}

/**
 * CrossDeviceDisplay — PeerJS-based remote display client.
 *
 * Connects to a host peer, receives DisplayStatePayload messages,
 * and renders the full DisplayMode with timer interpolation for smooth
 * countdown display. Auto-reconnect with exponential backoff.
 */
export function CrossDeviceDisplay({ hostPeerId, secret }: Props) {
  const { t } = useTranslation();

  const [code, setCode] = useState('');
  const [status, setStatus] = useState<ControllerStatus>('connecting');
  const [state, setState] = useState<DisplayStatePayload | null>(null);

  // Call the Clock overlay
  const [ctcPayload, setCtcPayload] = useState<DisplayClock | null>(null);

  const controller = useRef<RemoteController | null>(null);
  useEffect(() => {
    let levelCount = 0;
    let anchor: { seconds: number; receivedAt: number } | null = null;
    const client = new RemoteController(hostPeerId, {
      onStatusChange: setStatus,
      onCode: setCode,
      onDisplay: (msg) => {
        switch (msg.type) {
          case 'full-state':
          case 'timer-tick': {
            if (msg.type === 'full-state') levelCount = msg.payload.levels.length;
            else if (msg.payload.currentLevelIndex >= levelCount) break;
            const clock = msg.type === 'full-state' ? msg.payload.timerState : msg.payload;
            anchor = clock.status === 'running' ? { seconds: clock.remainingSeconds, receivedAt: Date.now() } : null;
            if (msg.type === 'full-state') setState(msg.payload);
            else setState(previous => applyDisplayTick(previous, msg.payload));
            break;
          }
          case 'call-the-clock':
            setCtcPayload(receiveDisplayClock(msg.payload));
            break;
          case 'call-the-clock-dismiss':
            setCtcPayload(null);
            break;
          case 'close':
            window.close();
            break;
        }
      },
    }, secret, 'display');
    controller.current = client;

    // Bridge gaps between host updates, including a temporary loss of connectivity.
    // The next host time always wins, even after extending or resetting a running level.
    const tickId = setInterval(() => {
      if (!anchor) return;
      const seconds = Math.max(0, anchor.seconds - (Date.now() - anchor.receivedAt) / 1000);
      setState(previous => {
        if (!previous || previous.timerState.status !== 'running'
          || Math.floor(previous.timerState.remainingSeconds) === Math.floor(seconds)) return previous;
        return { ...previous, timerState: { ...previous.timerState, remainingSeconds: seconds } };
      });
    }, 100);

    return () => {
      clearInterval(tickId);
      client.destroy();
      controller.current = null;
    };
  }, [hostPeerId, secret]);

  // Force dark mode
  useEffect(() => {
    document.documentElement.classList.add('dark');
    return () => {
      document.documentElement.classList.remove('dark');
    };
  }, []);

  // Auto-fullscreen on first click
  const handleFullscreen = useCallback(() => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => { /* ignore */ });
      } else if ((el as unknown as { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen) {
        (el as unknown as { webkitRequestFullscreen: () => void }).webkitRequestFullscreen();
      }
    } catch {
      // Fullscreen not available
    }
  }, []);

  const handleRetry = useCallback(() => controller.current?.retry(), []);

  // Network back / screen woke up → retry right away instead of waiting for the backoff.
  useEffect(() => {
    const retryIfDown = () => {
      if (document.visibilityState === 'visible' && (status === 'error' || status === 'reconnecting')) {
        handleRetry();
      }
    };
    window.addEventListener('online', retryIfDown);
    document.addEventListener('visibilitychange', retryIfDown);
    return () => {
      window.removeEventListener('online', retryIfDown);
      document.removeEventListener('visibilitychange', retryIfDown);
    };
  }, [status, handleRetry]);

  // Keep the TV/tablet screen on while it shows the tournament.
  useWakeLock(true);

  // --- Render ---

  if (status === 'confirming' || status === 'denied') {
    return <p role="status" className="p-8 text-2xl text-white">
      {status === 'denied' ? t('remote.newInvite') : t('remote.compareCode')} {status === 'confirming' && <code>{code}</code>}
    </p>;
  }
  // Connecting state
  if (status === 'connecting' && !state) {
    return (
      <div
        className="fixed inset-0 bg-gray-950 text-white flex flex-col items-center justify-center select-none cursor-pointer"
        onClick={handleFullscreen}
      >
        <div className="animate-pulse text-center">
          <p className="text-4xl mb-4">{String.fromCodePoint(0x1F4FA)}</p>
          <p className="text-xl text-gray-400">{t('share.display.connecting' as Parameters<typeof t>[0])}</p>
          <p className="text-sm text-gray-600 mt-4">{t('display.clickForFullscreen')}</p>
        </div>
      </div>
    );
  }

  // Error state (exhausted reconnects, no state yet)
  if (status === 'error' && !state) {
    return (
      <div
        className="fixed inset-0 bg-gray-950 text-white flex flex-col items-center justify-center select-none"
        onClick={handleFullscreen}
      >
        <div className="text-center space-y-4 px-6">
          <div className="text-5xl">{String.fromCodePoint(0x274C)}</div>
          <p className="text-lg text-red-400">{t('share.display.connectionError' as Parameters<typeof t>[0])}</p>
          <button
            onClick={handleRetry}
            className="px-6 py-3 text-white rounded-xl text-sm font-medium active:scale-95 transition-transform"
            style={{ backgroundColor: 'var(--accent-700)' }}
          >
            {t('remote.retry' as Parameters<typeof t>[0])}
          </button>
        </div>
      </div>
    );
  }

  // Waiting for first full-state (connected but no data yet)
  if (!state) {
    return (
      <div
        className="fixed inset-0 bg-gray-950 text-white flex flex-col items-center justify-center select-none cursor-pointer"
        onClick={handleFullscreen}
      >
        <div className="animate-pulse text-center">
          <p className="text-4xl mb-4">{String.fromCodePoint(0x1F4FA)}</p>
          <p className="text-xl text-gray-400">{t('share.display.waitingForState' as Parameters<typeof t>[0])}</p>
        </div>
      </div>
    );
  }

  // Reconstruct colorUpMap from serialized schedule
  const colorUpMap = deserializeColorUpMap(state.colorUpSchedule);

  return (
    <div onClick={handleFullscreen}>
      {/* Reconnecting banner overlay */}
      {status === 'reconnecting' && (
        <div className="fixed top-0 left-0 right-0 z-[60] bg-amber-500/20 border-b border-amber-500/30 px-4 py-2 text-center text-sm text-amber-400">
          {t('remote.reconnecting' as Parameters<typeof t>[0])}
        </div>
      )}

      {/* Error banner overlay (when we have state but lost connection) */}
      {status === 'error' && (
        <div className="fixed top-0 left-0 right-0 z-[60] bg-red-500/20 border-b border-red-500/30 px-4 py-2 text-center text-sm text-red-400 flex items-center justify-center gap-3">
          <span>{t('share.display.connectionError' as Parameters<typeof t>[0])} {t('display.autoRetry')}</span>
          <button
            onClick={handleRetry}
            className="px-3 py-1 text-white rounded-lg text-xs font-medium active:scale-95 transition-transform"
            style={{ backgroundColor: 'var(--accent-700)' }}
          >
            {t('remote.retry' as Parameters<typeof t>[0])}
          </button>
        </div>
      )}

      <DisplayMode
        timerState={state.timerState}
        levels={state.levels}
        chipConfig={state.chipConfig}
        colorUpMap={colorUpMap}
        tournamentName={state.tournamentName}
        activePlayerCount={state.activePlayerCount}
        totalPlayerCount={state.totalPlayerCount}
        isBubble={state.isBubble}
        isLastHand={state.isLastHand}
        isHandForHand={state.isHandForHand}
        onExit={() => window.close()}
        players={state.players}
        dealerIndex={state.dealerIndex}
        buyIn={state.buyIn}
        payout={state.payout}
        rebuy={state.rebuy}
        addOn={state.addOn}
        bounty={state.bounty}
        averageStack={state.averageStack}
        tournamentElapsed={state.tournamentElapsed}
        tables={state.tables}
        showDealerBadges={state.showDealerBadges}
        leagueName={state.leagueName}
        highlights={state.highlights}
        leagueStandings={state.leagueStandings}
        sidePotData={state.sidePotData}
        displayScreens={state.displayScreens}
        displayRotationInterval={state.displayRotationInterval}
        displayLayout={state.displayLayout}
        branding={sanitizeBranding(state.branding)}
        currency={state.currency}
      />
      {ctcPayload && (
        <Suspense fallback={null}>
          <CallTheClock
            {...ctcPayload}
            onClose={() => setCtcPayload(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
