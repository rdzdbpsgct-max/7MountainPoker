import { lazy, Suspense } from 'react';
import type { useTournamentDevices } from '../hooks/useTournamentDevices';
import { SectionErrorBoundary } from './ErrorBoundary';
import { LoadingFallback } from './LoadingFallback';

const RemoteHostModal = lazy(() => import('./RemoteControl').then(m => ({ default: m.RemoteHostModal })));
const ShareHub = lazy(() => import('./ShareHub').then(m => ({ default: m.ShareHub })));

interface Props {
  devices: ReturnType<typeof useTournamentDevices>;
  onToggleFullscreen: () => void;
}

export function DeviceDialogs({ devices, onToggleFullscreen }: Props) {
  const { dialog, pairing, sessionId, displayCount, tvWindowActive, openLocalTV } = devices;
  if (!dialog) return null;
  return (
    <SectionErrorBoundary>
      <Suspense fallback={<LoadingFallback />}>
        {dialog === 'remote' ? (
          <RemoteHostModal {...pairing} peerId={sessionId ?? ''} />
        ) : (
          <ShareHub
            {...pairing}
            sessionId={sessionId}
            displayCount={displayCount}
            localTVActive={tvWindowActive}
            onOpenLocalTV={openLocalTV}
            onToggleFullscreen={onToggleFullscreen}
          />
        )}
      </Suspense>
    </SectionErrorBoundary>
  );
}
