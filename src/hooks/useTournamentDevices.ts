import { useCallback, useMemo } from 'react';
import { trackFeatureUsed } from '../domain/monetizationTelemetry';
import { useRemoteHostBridge } from './useRemoteHostBridge';
import { useDisplayBridge } from './useDisplayBridge';
import type { useTimer } from './useTimer';
import type { useModalManager } from './useModalManager';
import type { useFeatureGate } from './useFeatureGate';
import type { GameComputedState } from './useGameComputedState';

type Host = Parameters<typeof useRemoteHostBridge>[0];
type Display = Parameters<typeof useDisplayBridge>[0];

interface Props extends Pick<Host, 'tournamentId' | 'mode' | 'config' | 'settings' | 't'> {
  timer: ReturnType<typeof useTimer>;
  computed: GameComputedState;
  ui: Pick<Display, 'lastHandActive' | 'handForHandActive' | 'showDealerBadges' | 'sidePotData'>;
  modals: Pick<ReturnType<typeof useModalManager>,
    'setShowCallTheClock' | 'callTheClockStartedAt' | 'showShareHub' | 'setShowShareHub'>;
  canUseTVDisplay: boolean;
  canUseRemoteControl: boolean;
  openFeatureGate: ReturnType<typeof useFeatureGate>['openFeatureGate'];
  actions: Pick<Host, 'onAdvanceDealer' | 'onEliminatePlayer' | 'onUpdatePlayerRebuys' |
    'onUpdatePlayerAddOn' | 'onTogglePlayerPaid' | 'onAppendEvent' | 'setSettings'>;
}

export function useTournamentDevices({
  tournamentId, mode, config, settings, timer, computed, t, actions, ui,
  modals, canUseTVDisplay, canUseRemoteControl, openFeatureGate,
}: Props) {
  // Always forward the guarded timer actions, including the hand readiness check.
  const host = useRemoteHostBridge({
    tournamentId, mode, config, settings, t, ...actions,
    timerState: timer.timerState, timerControls: timer,
    activePlayerCount: computed.activePlayerCount,
    bubbleActive: computed.bubbleActive,
    rebuyActive: computed.rebuyActive,
    addOnWindowOpen: computed.addOnWindowOpen,
    bountyEnabled: config.bounty.enabled,
    averageStack: computed.averageStack,
    tournamentElapsed: computed.tournamentElapsed,
    isItm: computed.inTheMoney,
    setShowCallTheClock: modals.setShowCallTheClock,
  });

  // One deadline for the host, local popup and externally approved displays.
  const { callTheClockStartedAt, showShareHub, setShowShareHub } = modals;
  const decisionClock = useMemo(() => callTheClockStartedAt === null ? null : {
    endsAt: callTheClockStartedAt + settings.callTheClockSeconds * 1000,
    durationSeconds: settings.callTheClockSeconds,
    soundEnabled: settings.soundEnabled,
    voiceEnabled: settings.voiceEnabled,
  }, [callTheClockStartedAt, settings.callTheClockSeconds, settings.soundEnabled, settings.voiceEnabled]);

  const display = useDisplayBridge({
    mode, config, settings, timerState: timer.timerState, computed, ...ui, decisionClock,
    remoteHostRef: host.remoteHostRef,
    remoteHostStatus: host.remoteHostStatus,
    connectedDisplays: host.remoteAccess?.devices.filter(d => d.role === 'display' && d.status === 'connected').length ?? 0,
  });

  const { handleToggleTVWindow } = display;
  const toggleTVWithGate = useCallback(() => {
    if (!canUseTVDisplay) {
      openFeatureGate('tvDisplay');
      return;
    }
    trackFeatureUsed('tvDisplay', 'game');
    handleToggleTVWindow();
  }, [canUseTVDisplay, openFeatureGate, handleToggleTVWindow]);

  function closeDialogs() {
    host.setShowRemoteControl(false);
    setShowShareHub(false);
  }

  function startPairing() {
    if (!canUseRemoteControl) {
      closeDialogs();
      openFeatureGate('remoteControl');
      return;
    }
    trackFeatureUsed('remoteControl', 'game');
    host.startRemoteHost();
  }

  function openLocalTV() {
    if (!canUseTVDisplay) setShowShareHub(false);
    toggleTVWithGate();
  }

  return {
    ...display, decisionClock, toggleTVWithGate,
    remoteHostStatus: host.remoteHostStatus,
    setShowRemoteControl: host.setShowRemoteControl,
    dialog: showShareHub ? 'share' : host.showRemoteControl && mode === 'game' ? 'remote' : null,
    pairing: {
      status: host.remoteHostStatus, access: host.remoteAccess, controllerCount: host.remoteControllerCount,
      onStart: startPairing, onStop: host.stopRemoteHost, onClose: closeDialogs,
    },
    sessionId: host.remoteHostPeerId, openLocalTV,
  };
}
