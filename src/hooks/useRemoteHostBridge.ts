import { toggleAudio } from '../domain/audioService';
import { breakLabel } from '../domain/logic';
import { useLayoutEffect } from 'react';
import type { SetStateAction } from 'react';
import type { RemoteCommand, RemotePlayerInfo } from '../domain/remote';
import type { Level, Player, Settings, TimerState, TournamentConfig, TournamentEvent } from '../domain/types';
import type { TranslationKey } from '../i18n';
import { canPlayerRebuy, computePrizePool, computeAverageStackInBB, createEvent, computePlayerOpen } from '../domain/logic';
import { useRemoteControl } from './useRemoteControl';

type AppMode = 'setup' | 'game' | 'league';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

interface TimerControls {
  toggleStartPause: () => void;
  start: () => void;
  pause: () => void;
  nextLevel: () => void;
  previousLevel: () => void;
  resetLevel: () => void;
  extendLevel: (additionalSeconds: number) => void;
}

interface UseRemoteHostBridgeParams {
  mode: AppMode;
  tournamentId?: string | undefined;
  config: TournamentConfig;
  settings: Settings;
  timerState: TimerState;
  timerControls: TimerControls;
  activePlayerCount: number;
  bubbleActive: boolean;
  rebuyActive: boolean;
  addOnWindowOpen: boolean;
  bountyEnabled: boolean;
  averageStack: number;
  tournamentElapsed: number;
  isItm: boolean;
  onAdvanceDealer: () => void;
  onEliminatePlayer: (playerId: string, eliminatedBy: string | null) => void;
  onUpdatePlayerRebuys: (playerId: string, newCount: number) => void;
  onUpdatePlayerAddOn: (playerId: string, hasAddOn: boolean) => void;
  onTogglePlayerPaid?: ((playerId: string) => void) | undefined;
  setShowCallTheClock: (value: SetStateAction<boolean>) => void;
  setSettings: (value: SetStateAction<Settings>) => void;
  onAppendEvent: (event: TournamentEvent) => void;
  t: Translate;
}


function buildNextLevelLabel(levels: Level[], currentIndex: number, t: (key: string, params?: Record<string, string | number>) => string): string | undefined {
  const next = levels[currentIndex + 1];
  if (!next) return undefined;
  if (next.type === 'break') {
    const mins = Math.round(next.durationSeconds / 60);
    return `${breakLabel(next.label, t)} ${mins} min`;
  }
  const nextPlayNumber = levels.slice(0, currentIndex + 2).filter((l) => l.type === 'level').length;
  return `Level ${nextPlayNumber}: ${next.smallBlind}/${next.bigBlind}${next.ante ? ` (${next.ante})` : ''}`;
}

function buildRemotePlayerList(players: Player[], config: Pick<TournamentConfig, 'buyIn' | 'rebuy' | 'addOn' | 'bounty'>): RemotePlayerInfo[] {
  return players.map((p) => ({
    canRebuy: canPlayerRebuy(p, config.rebuy),
    id: p.id,
    n: p.name.slice(0, 15),
    s: p.status === 'eliminated' ? 'e' as const : 'a' as const,
    r: p.rebuys,
    ao: p.addOn,
    o: computePlayerOpen(p, config),
  }));
}

export function useRemoteHostBridge({
  tournamentId,
  mode,
  config,
  settings,
  timerState,
  timerControls,
  activePlayerCount,
  bubbleActive,
  rebuyActive,
  addOnWindowOpen,
  bountyEnabled,
  averageStack,
  tournamentElapsed,
  isItm,
  onAdvanceDealer,
  onEliminatePlayer,
  onUpdatePlayerRebuys,
  onUpdatePlayerAddOn,
  onTogglePlayerPaid,
  setShowCallTheClock,
  setSettings,
  onAppendEvent,
  t,
}: UseRemoteHostBridgeParams) {
  function handleRemoteCommand(cmd: RemoteCommand) {
    const index = timerState.currentLevelIndex;
    const level = config.levels[index];
    const player = config.players.find(p => p.id === cmd.payload?.playerId);
    if (mode !== 'game' || !level || activePlayerCount < 2) return;
    if (cmd.action === 'togglePaid') {
      if (player) onTogglePlayerPaid?.(player.id);
      return;
    }
    switch (cmd.action) {
      case 'toggle':
        timerControls.toggleStartPause();
        break;
      case 'play':
        if (timerState.status !== 'running') timerControls.start();
        break;
      case 'pause':
        if (timerState.status === 'running') timerControls.pause();
        break;
      case 'next':
        if (index + 1 < config.levels.length) timerControls.nextLevel();
        break;
      case 'prev':
        if (index > 0) timerControls.previousLevel();
        break;
      case 'reset':
        timerControls.resetLevel();
        break;
      case 'call-the-clock':
        setShowCallTheClock(value => !value);
        break;
      case 'advanceDealer':
        onAdvanceDealer();
        break;
      case 'toggleSound':
        setSettings(toggleAudio);
        break;
      case 'eliminatePlayer': {
        if (player?.status !== 'active') return;
        const by = cmd.payload?.eliminatedBy;
        if (!bountyEnabled && by === null) onEliminatePlayer(player.id, null);
        if (bountyEnabled && typeof by === 'string' && by !== player.id
          && config.players.some(p => p.id === by && p.status === 'active')) onEliminatePlayer(player.id, by);
        break;
      }
      case 'rebuyPlayer':
        if (player?.status === 'active' && rebuyActive && config.rebuy.enabled && canPlayerRebuy(player, config.rebuy)) {
          onUpdatePlayerRebuys(player.id, player.rebuys + 1);
        }
        break;
      case 'addOnPlayer':
        if (player?.status === 'active' && !player.addOn && addOnWindowOpen && config.addOn.enabled && cmd.payload?.hasAddOn === true) {
          onUpdatePlayerAddOn(player.id, true);
        }
        break;
      case 'skipBreak':
        if (level.type !== 'break' || index + 1 >= config.levels.length) return;
        timerControls.nextLevel();
        onAppendEvent(createEvent('break_skipped', index, {}));
        break;
      case 'extendBreak': {
        const seconds = cmd.payload?.seconds;
        if (level.type !== 'break' || typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 1 || seconds > 600) return;
        timerControls.extendLevel(seconds);
        onAppendEvent(createEvent('break_extended', index, { seconds }));
        break;
      }
    }
  }

  const {
    hostRef: remoteHostRef,
    hostPeerId: remoteHostPeerId,
    access: remoteAccess,
    hostStatus: remoteHostStatus,
    controllerCount: remoteControllerCount,
    showRemoteModal: showRemoteControl,
    setShowRemoteModal: setShowRemoteControl,
    startHost: startRemoteHost,
    stopHost: stopRemoteHost,
  } = useRemoteControl({
    onCommand: handleRemoteCommand,
    enabled: mode === 'game' && activePlayerCount >= 2,
    tournamentId,
  });

  // Keep a fresh snapshot even without peers. Approval and reconnect synchronously
  // send that snapshot, including when a paused timer never triggers another tick.
  const remainingSeconds = Math.floor(timerState.remainingSeconds);
  useLayoutEffect(() => {
    const host = remoteHostRef.current;
    if (!host || mode !== 'game') return;
    const currentLevel = config.levels[timerState.currentLevelIndex];
    const levelLabel = currentLevel?.type === 'break'
      ? (breakLabel(currentLevel.label, t))
      : `Level ${config.levels.slice(0, timerState.currentLevelIndex + 1).filter((level) => level.type === 'level').length}`;

    const smallBlind = currentLevel?.type === 'level' ? currentLevel.smallBlind : 0;
    const bigBlind = currentLevel?.type === 'level' ? currentLevel.bigBlind : 0;
    const ante = currentLevel?.type === 'level' ? currentLevel.ante : undefined;

    const isBreak = currentLevel?.type === 'break';
    const prizePool = computePrizePool(
      config.players, config.buyIn,
      config.rebuy.enabled ? config.rebuy.rebuyCost : undefined,
      config.addOn.enabled ? config.addOn.cost : undefined,
      config.rebuy.separatePot,
      config.payout,
    );
    const avgStackBB = bigBlind && bigBlind > 0
      ? computeAverageStackInBB(averageStack, bigBlind)
      : 0;

    host.sendState({
      timerStatus: timerState.status === 'running' ? 'running' : 'paused',
      remainingSeconds,
      currentLevelIndex: timerState.currentLevelIndex,
      levelLabel,
      smallBlind: smallBlind ?? 0,
      bigBlind: bigBlind ?? 0,
      ante,
      activePlayerCount,
      totalPlayerCount: config.players.length,
      isBubble: bubbleActive,
      tournamentName: config.name,
      soundEnabled: settings.soundEnabled || settings.voiceEnabled,
      players: buildRemotePlayerList(config.players, { buyIn: config.buyIn, rebuy: config.rebuy, addOn: config.addOn, bounty: config.bounty }),
      bountyEnabled,
      rebuyActive,
      addOnWindowOpen,
      prizePool,
      currency: config.currency,
      avgStackBB,
      elapsedSeconds: tournamentElapsed,
      nextLevelLabel: buildNextLevelLabel(config.levels, timerState.currentLevelIndex, t as (key: string) => string),
      isBreak,
      isItm,
    });
  }, [
    mode, remoteHostRef, remoteHostPeerId, remoteHostStatus, remainingSeconds, averageStack, tournamentElapsed,
    timerState.status, timerState.currentLevelIndex, config, activePlayerCount, bubbleActive, rebuyActive,
    addOnWindowOpen, bountyEnabled, isItm, settings.soundEnabled, settings.voiceEnabled, t,
  ]);

  return {
    remoteHostRef,
    remoteHostPeerId,
    remoteAccess,
    remoteHostStatus,
    remoteControllerCount,
    showRemoteControl,
    setShowRemoteControl,
    startRemoteHost,
    stopRemoteHost,
  };
}
