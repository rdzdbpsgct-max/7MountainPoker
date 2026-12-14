import { useState, useRef, useLayoutEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { RemoteHost, type RemoteCommand, type HostStatus, type RemoteAccess } from '../domain/remote';

interface UseRemoteControlOptions {
  onCommand: (cmd: RemoteCommand) => void;
  enabled: boolean;
  tournamentId?: string | undefined;
}

interface Session {
  peerId: string;
  tournamentId?: string | undefined;
  status: HostStatus;
  access: RemoteAccess;
}

export function useRemoteControl({ onCommand, enabled, tournamentId }: UseRemoteControlOptions) {
  const hostRef = useRef<RemoteHost | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [showRemoteModal, setShowRemoteModal] = useState(false);
  const onCommandRef = useRef(onCommand);
  useLayoutEffect(() => { onCommandRef.current = onCommand; }, [onCommand]);

  const startHost = useCallback(() => {
    if (!enabled) return;
    if (!hostRef.current) {
      const host: RemoteHost = new RemoteHost({
        // Commit each validated operation before checking the next controller's game rules.
        onCommand: cmd => flushSync(() => onCommandRef.current(cmd)),
        onStatusChange: status => setSession({ tournamentId, peerId: host.peerId, status, access: host.access }),
        onPairingRequest: () => setShowRemoteModal(true),
      });
      hostRef.current = host;
      setSession({ tournamentId, peerId: host.peerId, status: host.status, access: host.access });
    }
  }, [enabled, tournamentId]);

  const stopHost = useCallback(() => {
    hostRef.current?.destroy();
    hostRef.current = null;
    setSession(null);
  }, []);

  if ((!enabled && (session || showRemoteModal)) || (session && session.tournamentId !== tournamentId)) {
    setSession(null);
    setShowRemoteModal(false);
  }

  useLayoutEffect(() => () => {
    hostRef.current?.destroy();
    hostRef.current = null;
  }, [enabled, tournamentId]);

  return {
    hostRef,
    hostPeerId: session?.peerId ?? null,
    access: session?.access ?? null,
    hostStatus: session?.status ?? null,
    controllerCount: session?.access.devices.filter(d => d.role !== 'display' && d.status === 'connected').length ?? 0,
    showRemoteModal: showRemoteModal && enabled,
    setShowRemoteModal,
    startHost,
    stopHost,
  };
}
