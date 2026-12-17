import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import type { TournamentConfig, Settings, TournamentCheckpoint, Table, TableMove } from './domain/types';
import {
  defaultConfig,
  defaultSettings,
  saveConfig,
  loadConfig,
  saveSettings,
  loadSettings,
  loadCheckpoint,
  getCached,
  fallbackUpdatedAt,
  loadAudioBytes,
  storageMode,
  markPaid, readyForNextHand, resetSeatChecks,
  isTournamentFinished,
  saveTemplate,
  saveAtomically,
  createEvent,
  computePrizePool,
} from './domain/logic';
import { UndoStack } from './domain/undoStack';
import { useGameUiState } from './hooks/useGameUiState';
import { useEntitlements } from './hooks/useEntitlements';
import { useUndoManager } from './hooks/useUndoManager';
import { useTimer } from './hooks/useTimer';
import { useVoiceAnnouncements } from './hooks/useVoiceAnnouncements';
import { useGameEvents } from './hooks/useGameEvents';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTournamentActions } from './hooks/useTournamentActions';
import { useTournamentModeTransitions } from './hooks/useTournamentModeTransitions';
import { useDisplayBridge } from './hooks/useDisplayBridge';
import { useWakeLock } from './hooks/useWakeLock';
import { useAudioBlocked } from './hooks/useAudioBlocked';
import { initAudio } from './domain/sounds';
import { useVisibleViewport } from './hooks/useVisibleViewport';
import { useDialogA11y } from './hooks/useDialogA11y';
import { useConfirmDialog } from './hooks/useConfirmDialog';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useVoiceCacheWarmup } from './hooks/useVoiceCacheWarmup';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useTranslation } from './i18n';
import { showToast } from './domain/toast';
import {
  getRequiredTier,
} from './domain/entitlements';
import { trackFeatureUsed } from './domain/monetizationTelemetry';
import {
  announceLastHand,
  announceHandForHand,
  announceTableMove,
  announceFinalTable,
  announceLateRegistrationClosed,
  announceBreakSkipped,
  announceBreakExtended,
  initSpeech,
} from './domain/speech';
import { setAudioMasterVolume, setAudioLanguage, setAudioCategories } from './domain/audioService';
// Setup-mode components (static imports — used immediately on load)
import { isTourCompleted } from './domain/configPersistence';
import { useModalManager } from './hooks/useModalManager';
import { useAppHeaderCallbacks } from './hooks/useAppHeaderCallbacks';
import { ToastContainer } from './components/Toast';
import { useRemoteHostBridge } from './hooks/useRemoteHostBridge';
import { collectStartErrors } from './domain/startValidation';
import { useTournamentFinish } from './hooks/useTournamentFinish';
import { generatePlayerId } from './domain/helpers';
import { shouldShowWhatsNew, markVersionSeen, getUnseenReleases } from './domain/whatsNew';
import type { WhatsNewRelease } from './domain/whatsNew';
import { SectionErrorBoundary } from './components/ErrorBoundary';
import { LoadingFallback } from './components/LoadingFallback';
import { SetupModeContainer } from './components/modes/SetupModeContainer';
const LeagueModeContainer = lazy(() => import('./components/modes/LeagueModeContainer').then(m => ({ default: m.LeagueModeContainer })));
const TournamentFinishedContainer = lazy(() => import('./components/modes/TournamentFinishedContainer').then(m => ({ default: m.TournamentFinishedContainer })));
import { GameModeContainer } from './components/modes/GameModeContainer';
import { AppHeader } from './components/AppHeader';
import { FeatureGateModal } from './components/FeatureGateModal';
import { useFeatureGate } from './hooks/useFeatureGate';
import { usePrintViewWarmup } from './hooks/usePrintViewWarmup';
import { useSharedPayloads } from './hooks/useSharedPayloads';
import { useGameComputedState } from './hooks/useGameComputedState';
import { useTournamentEventLog } from './hooks/useTournamentEventLog';
import { useCheckpointManager } from './hooks/useCheckpointManager';

// Game-mode components (lazy — only needed after tournament starts)
// DisplayMode is now rendered in a separate TV window via TVDisplayWindow
const SetupWizard = lazy(() => import('./components/SetupWizard').then(m => ({ default: m.SetupWizard })));
const PrintView = lazy(() => import('./components/PrintView').then(m => ({ default: m.PrintView })));
const SharedResultView = lazy(() => import('./components/SharedResultView').then(m => ({ default: m.SharedResultView })));
const SharedLeagueView = lazy(() => import('./components/SharedLeagueView').then(m => ({ default: m.SharedLeagueView })));
const CallTheClock = lazy(() => import('./components/CallTheClock').then(m => ({ default: m.CallTheClock })));
const SeatingOverlay = lazy(() => import('./components/SeatingOverlay').then(m => ({ default: m.SeatingOverlay })));
const RemoteHostModal = lazy(() => import('./components/RemoteControl').then(m => ({ default: m.RemoteHostModal })));
const OnboardingTour = lazy(() => import('./components/OnboardingTour').then(m => ({ default: m.OnboardingTour })));
const PWAInstallGuide = lazy(() => import('./components/PWAInstallGuide').then(m => ({ default: m.PWAInstallGuide })));
const HelpCenter = lazy(() => import('./components/HelpCenter').then(m => ({ default: m.HelpCenter })));
const StatsDashboard = lazy(() => import('./components/StatsDashboard').then(m => ({ default: m.StatsDashboard })));
const TemplateManager = lazy(() => import('./components/TemplateManager').then(m => ({ default: m.TemplateManager })));
const TournamentHistory = lazy(() => import('./components/TournamentHistory').then(m => ({ default: m.TournamentHistory })));
const TournamentLog = lazy(() => import('./components/TournamentLog').then(m => ({ default: m.TournamentLog })));
const PayoutOverlay = lazy(() => import('./components/PayoutOverlay').then(m => ({ default: m.PayoutOverlay })));
const SeriesManager = lazy(() => import('./components/SeriesManager').then(m => ({ default: m.SeriesManager })));
const CustomAudioEditor = lazy(() => import('./components/CustomAudioEditor').then(m => ({ default: m.CustomAudioEditor })));
const ShareHub = lazy(() => import('./components/ShareHub').then(m => ({ default: m.ShareHub })));
const IcmCalculator = lazy(() => import('./components/IcmCalculator').then(m => ({ default: m.IcmCalculator })));
const LeagueLiveTable = lazy(() => import('./components/LeagueLiveTable').then(m => ({ default: m.LeagueLiveTable })));
const DataBackupModal = lazy(() => import('./components/DataBackupModal').then(m => ({ default: m.DataBackupModal })));
const LicenseActivation = lazy(() => import('./components/LicenseActivation').then(m => ({ default: m.LicenseActivation })));
const GameSettingsModal = lazy(() => import('./components/GameSettingsModal').then(m => ({ default: m.GameSettingsModal })));

type Mode = 'setup' | 'game' | 'league';

const DEFAULT_NAME_PATTERN = /^(Spieler|Player) (\d+)$/;

function App() {
  useVisibleViewport();
  const { t, language } = useTranslation();
  const {
    entitlements, refreshEntitlements, showLicenseActivation, setShowLicenseActivation,
    setPendingFeature, consumePendingFeature,
    canUseTVDisplay, canUseRemoteControl, canUseLeagueMode, canUseMultiTable,
    canUseSidePot, canUseCustomAccent, canUseCustomBackground, canUseCustomLayout,
    canUseCustomAudio, canUseSeries, canUseIcm,
  } = useEntitlements();

  // Sync speech language with app language
  useEffect(() => {
    setAudioLanguage(language);
  }, [language]);

  const [mode, setMode] = useState<Mode>('setup');
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [whatsNewReleases] = useState<WhatsNewRelease[]>(
    () => (shouldShowWhatsNew() ? getUnseenReleases() : []),
  );
  const [showWhatsNew, setShowWhatsNew] = useState(() => whatsNewReleases.length > 0);
  const closeNews = () => { markVersionSeen(); setShowWhatsNew(false); };

  useEffect(() => {
    const handler = () => setUpdateAvailable(true);
    window.addEventListener('sw-update-available', handler);
    return () => window.removeEventListener('sw-update-available', handler);
  }, []);

  // New version but no unseen release notes — mark as seen without showing the modal.
  // markVersionSeen is idempotent, so re-runs are harmless.
  useEffect(() => {
    if (shouldShowWhatsNew() && whatsNewReleases.length === 0) {
      markVersionSeen();
    }
  }, [whatsNewReleases.length]);

  const {
    invalidShare,
    setInvalidShare,
    sharedResult,
    setSharedResult,
    sharedLeague,
    setSharedLeague,
    importedTemplate,
    setImportedTemplate,
  } = useSharedPayloads();
  const [copyingTemplate, setCopyingTemplate] = useState(false);

  async function copySharedTemplate() {
    if (!importedTemplate || copyingTemplate) return;
    setCopyingTemplate(true);
    try {
      await saveAtomically(() => saveTemplate(importedTemplate.name, importedTemplate));
      setImportedTemplate(null);
      showToast(t('interchange.templateImported'));
    } catch {
      showToast(t('shared.copyFailed'));
    } finally {
      setCopyingTemplate(false);
    }
  }

  const [config, setConfig] = useState<TournamentConfig>(
    () => {
      const persisted = loadConfig();
      return persisted && persisted.levels.length > 0 ? persisted : defaultConfig();
    },
  );
  const [settings, setSettings] = useState<Settings>(
    () => {
      const persisted = loadSettings();
      return persisted ? { ...defaultSettings(), ...persisted } : defaultSettings();
    },
  );
  // League mode gate — render-phase adjustment instead of an effect
  // (https://react.dev/learn/you-might-not-need-an-effect)
  if (mode === 'league' && !canUseLeagueMode) {
    setMode('setup');
  }
  const modals = useModalManager();
  // Give an explicit share link priority. Only one startup dialog may own focus.
  const sharedDialog = !!(sharedResult || sharedLeague);
  const newsVisible = showWhatsNew && !sharedDialog && !modals.showInstallGuide && !modals.showShareHub;
  const newsRef = useDialogA11y(closeNews, { open: newsVisible });
  const printViewReady = usePrintViewWarmup();
  const {
    lastHandActive, setLastHandActive, handForHandActive, setHandForHandActive,
    showDealerBadges, setShowDealerBadges, sidePotData, setSidePotData,
    recentTableMoves, setRecentTableMoves, addOnEndLevelIndex, setAddOnEndLevelIndex,
  } = useGameUiState();
  const { confirmAction, dialogRef: confirmDialogRef, confirm: confirmBeforeAction, dismiss: dismissConfirm, execute: executeConfirm } = useConfirmDialog();

  const [session, setSession] = useState({ id: '', restored: false });

  const [pendingCheckpoint, setPendingCheckpoint] = useState<TournamentCheckpoint | null>(() => {
    const checkpoint = loadCheckpoint();
    return checkpoint && !isTournamentFinished(checkpoint.config.players) ? checkpoint : null;
  });
  const [reviewCheckpoint] = useState(() => !!getCached('checkpoint') && !pendingCheckpoint);

  // Clock display in game mode — re-render exactly at each minute boundary
  const [clockTime, setClockTime] = useState(() => new Date().toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' }));
  useEffect(() => {
    if (mode !== 'game') return;
    let id: ReturnType<typeof setTimeout>;
    const update = () => {
      const now = new Date();
      setClockTime(now.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' }));
      id = setTimeout(update, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
    };
    update();
    return () => clearTimeout(id);
  }, [mode, language]);

  // Index of the last rebuy level (for level-based rebuy).
  // Used by addOnPauseLevelIndex, addOnWindowOpen, and voice announcements.
  const lastRebuyLevelIndex = useMemo(() => {
    if (!config.rebuy.enabled || config.rebuy.limitType !== 'levels') return -1;
    let playCount = 0;
    for (let i = 0; i < config.levels.length; i++) {
      if (config.levels[i]!.type === 'level') {
        playCount++;
        if (playCount === config.rebuy.levelLimit) return i;
      }
    }
    return -1;
  }, [config.rebuy, config.levels]);

  // When add-on is enabled and no break follows the last rebuy level,
  // the timer should pause at that level so players can take their add-on.
  const addOnPauseLevelIndex = useMemo(() => {
    if (!config.addOn.enabled || lastRebuyLevelIndex < 0) return undefined;
    const nextIdx = lastRebuyLevelIndex + 1;
    if (nextIdx >= config.levels.length) return undefined;
    // Only pause if there's NO break — breaks already give players time
    if (config.levels[nextIdx]?.type === 'break') return undefined;
    return nextIdx;
  }, [config.addOn.enabled, lastRebuyLevelIndex, config.levels]);

  const clock = useTimer(config.levels, settings, addOnPauseLevelIndex);
  const startHand = useCallback(() => {
    if (!readyForNextHand(config)) {
      showToast(t('desk.wait'));
      return;
    }
    if (config.desk?.hand && clock.timerState.status !== 'running') {
      setConfig(prev => !prev.desk?.hand ? prev : { ...prev, desk: { ...prev.desk,
        hand: { round: prev.desk.hand.round + 1, ready: [] } } });
    }
    clock.start();
  }, [config, clock, t]);
  const timer = useMemo(() => config.desk?.hand ? { ...clock, start: startHand,
    nextLevel: () => { clock.nextLevel(); if (clock.timerState.status !== 'running') clock.pause(); },
    previousLevel: () => { clock.previousLevel(); if (clock.timerState.status !== 'running') clock.pause(); },
    toggleStartPause: clock.timerState.status === 'running' ? clock.pause : startHand } : clock, [clock, config.desk?.hand, startHand]);

  // Tournament event log (state + timer/mode/finish event effects)
  const {
    tournamentEvents,
    setTournamentEvents,
    handleAppendEvent,
  } = useTournamentEventLog({
    mode,
    currentLevelIndex: timer.timerState.currentLevelIndex,
    timerStatus: timer.timerState.status,
    tournamentFinished: isTournamentFinished(config.players),
    pendingCheckpoint: session.restored,
  });

  // --- Undo/Redo stack ---
  const { undoStack, setUndoStack, pushUndoSnapshot, handleUndo, handleRedo } = useUndoManager({
    players: config.players,
    tables: config.tables,
    tournamentEvents,
    dealerIndex: config.dealerIndex,
    setConfig,
    setTournamentEvents,
    showToast,
    t,
  });

  // A restart creates a new ledger even when the mode stays unchanged.
  useEffect(() => {
    if (mode === 'game') setUndoStack(new UndoStack());
  }, [mode, session.id, setUndoStack]);

  // Cleanup wizard-to-tour timeout on unmount
  const wizardTourTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (wizardTourTimeoutRef.current) clearTimeout(wizardTourTimeoutRef.current);
    };
  }, []);

  // Auto-save checkpoint in game mode (debounced + periodic)
  const checkpoint = useCheckpointManager({
    tournamentId: session.id,
    mode,
    config,
    settings,
    currentLevelIndex: timer.timerState.currentLevelIndex,
    remainingSeconds: timer.timerState.remainingSeconds,
    timerStatus: timer.timerState.status,
    tournamentEvents,
  });

  // Rename default player names when the language changes — render-phase
  // adjustment (https://react.dev/learn/you-might-not-need-an-effect)
  const [prevLanguage, setPrevLanguage] = useState(language);
  if (prevLanguage !== language) {
    setPrevLanguage(language);
    setConfig((prev) => {
      const updated = prev.players.map((p) => {
        const match = DEFAULT_NAME_PATTERN.exec(p.name);
        if (match) {
          return { ...p, name: t('playerManager.playerN', { n: Number(match[2]) }) };
        }
        return p;
      });
      if (updated.some((p, i) => p.name !== prev.players[i]!.name)) {
        return { ...prev, players: updated };
      }
      return prev;
    });
  }

  // Persist config & settings (debounced to avoid excessive writes during rapid changes)
  const saveConfigTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (saveConfigTimeoutRef.current) clearTimeout(saveConfigTimeoutRef.current);
    saveConfigTimeoutRef.current = setTimeout(() => saveConfig(config), 400);
    return () => {
      if (saveConfigTimeoutRef.current) clearTimeout(saveConfigTimeoutRef.current);
    };
  }, [config]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Sync master volume to all audio modules via centralized facade
  useEffect(() => {
    setAudioMasterVolume(settings.volume / 100);
  }, [settings.volume]);

  // Sync per-category audio toggles
  useEffect(() => {
    setAudioCategories(settings.audioCategories);
  }, [settings.audioCategories]);

  // Wake Lock: prevent screen from sleeping during active tournament
  // Keep the host screen on for the whole tournament — also during pauses
  // (break discussions, chip race), not only while the clock runs.
  useWakeLock(mode === 'game');

  // PWA install prompt
  const { canPrompt: canInstallPrompt, isInstalled: isPWAInstalled, promptInstall } = useInstallPrompt();
  // Online/Offline detection — show toast on status change
  const isOnline = useOnlineStatus();
  useVoiceCacheWarmup(language, settings.voiceEnabled);
  useEffect(() => {
    if (settings.voiceEnabled && mode === 'game') {
      void loadAudioBytes().catch(() => showToast(t('storage.warning')));
    }
  }, [mode, settings.voiceEnabled, t]);
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    if (prevOnlineRef.current === isOnline) return;
    prevOnlineRef.current = isOnline;
    showToast(isOnline ? t('app.onlineNotice') : t('app.offlineNotice'));
  }, [isOnline, t]);

  const [recoveryDate, setRecoveryDate] = useState(fallbackUpdatedAt);
  const [storage, setStorage] = useState(storageMode);
  useEffect(() => {
    try {
      if (sessionStorage.getItem('poker-timer-restored')) {
        sessionStorage.removeItem('poker-timer-restored');
        showToast(t('toast.backupRestored'));
      }
    } catch { /* optional confirmation */ }
    const handler = () => setStorage(storageMode());
    window.addEventListener('storage-persist-failed', handler);
    return () => window.removeEventListener('storage-persist-failed', handler);
  }, [t]);

  // Toggle last hand announcement
  const handleLastHand = useCallback(() => {
    setLastHandActive((prev) => {
      if (prev) return false; // toggle off
      const nextIsBreak = config.levels[timer.timerState.currentLevelIndex + 1]?.type === 'break';
      if (settings.voiceEnabled) announceLastHand(nextIsBreak, t);
      return true;
    });
  }, [config.levels, timer.timerState.currentLevelIndex, settings.voiceEnabled, t, setLastHandActive]);

  // Hand-for-Hand toggle
  const handleHandForHand = useCallback(() => {
    const active = !handForHandActive;
    if (active) {
      timer.pause();
      if (settings.voiceEnabled) announceHandForHand(t);
    }
    setHandForHandActive(active);
    setConfig(prev => !prev.desk ? prev : { ...prev, desk: { ...prev.desk,
      hand: active ? { round: 1, ready: [] } : undefined } });
  }, [timer, settings.voiceEnabled, t, handForHandActive, setHandForHandActive]);

  const changeDesk = useCallback((next: TournamentConfig) => {
    if (next === config || next.desk?.tournament !== config.desk?.tournament) return;
    // Snapshots only contain players and tables. Never let undo erase a receipt.
    if (next.desk?.rows !== config.desk?.rows || next.players !== config.players) setUndoStack(new UndoStack());
    if (next.players.length > config.players.length) {
      const player = next.players[next.players.length - 1]!;
      handleAppendEvent(createEvent('late_registration', timer.timerState.currentLevelIndex,
        { playerId: player.id, playerName: player.name }));
    }
    setConfig(prev => prev === config ? next : prev);
  }, [config, handleAppendEvent, setUndoStack, timer.timerState.currentLevelIndex]);
  const togglePlayerPaid = useCallback((id: string) => changeDesk(markPaid(config, id)), [changeDesk, config]);

  const handleNextHand = useCallback(() => {
    timer.start();
  }, [timer]);

  // Tournament actions (eliminate, rebuy, add-on, stacks, late reg, re-entry, dealer)
  const {
    updatePlayerStack,
    initStacks,
    clearStacks,
    updatePlayerRebuys,
    updatePlayerAddOn,
    handleAdvanceDealer,
    addLatePlayer,
    handleReEntry,
    reinstatePlayer,
    eliminatePlayer,
    acceptDeal,
  } = useTournamentActions({
    config,
    setConfig,
    mode,
    settings,
    t,
    setRecentTableMoves,
    currentLevelIndex: timer.timerState.currentLevelIndex,
    onAppendEvent: handleAppendEvent,
    onPushUndo: pushUndoSnapshot,
  });

  // Keyboard shortcuts (only in game mode)
  const handleResetLevelShortcut = useCallback(() => {
    confirmBeforeAction(
      t('confirm.resetLevel.title'),
      t('confirm.resetLevel.message'),
      t('confirm.resetLevel.confirm'),
      timer.resetLevel,
    );
  }, [t, timer.resetLevel, confirmBeforeAction]);


  const toggleFullscreen = useCallback(() => {
    try {
      const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };

      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) void document.exitFullscreen();
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      } else {
        if (el.requestFullscreen) {
          el.requestFullscreen().catch(() => showToast(t('app.fullscreenFailed')));
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
      }
    } catch {
      showToast(t('app.fullscreenFailed'));
    }
  }, [t]);

  const handleToggleDealerBadges = useCallback(() => {
    setShowDealerBadges((prev) => !prev);
  }, [setShowDealerBadges]);

  // --- Computed game state (extracted to useGameComputedState hook) ---
  const displaySeconds = Math.floor(timer.timerState.remainingSeconds);

  const computed = useGameComputedState({
    tournamentId: session.id,
    config,
    timerState: timer.timerState,
    tournamentEvents,
    t,
    lastRebuyLevelIndex,
    addOnEndLevelIndex,
    displaySeconds,
  });
  const {
    tournamentElapsed,
    rebuyActive,
    lateRegOpen,
    addOnWindowOpen,
    currentPlayLevel,
    averageStack,
    colorUpMap,
    activePlayerCount,
    paidPlaces,
    bubbleActive,
    inTheMoney,
    isBreak,
    tournamentFinished,
    winner,
    finishedResult,
    startErrors,
    leagueDisplayData,
  } = computed;

  // Voice: Late registration closed
  const prevLateRegRef = useRef(lateRegOpen);
  const audioBlocked = useAudioBlocked(mode === 'game' && !tournamentFinished && settings.soundEnabled);
  useEffect(() => {
    if (mode === 'game' && settings.voiceEnabled && prevLateRegRef.current && !lateRegOpen && config.lateRegistration?.enabled) {
      announceLateRegistrationClosed(t);
    }
    prevLateRegRef.current = lateRegOpen;
  }, [mode, settings.voiceEnabled, lateRegOpen, config.lateRegistration?.enabled, t]);

  // Compute add-on window: show announcement at the END of the last rebuy level
  // (when timer reaches 0) and during the break/next level after it.
  // For time-based rebuy: detect transition reactively.
  const prevRebuyActive = useRef(rebuyActive);
  useEffect(() => {
    // Time-based rebuy: track the level where rebuy ended
    if (prevRebuyActive.current && !rebuyActive && config.addOn.enabled && config.rebuy.enabled
        && config.rebuy.limitType !== 'levels') {
      setAddOnEndLevelIndex(timer.timerState.currentLevelIndex);
    }
    prevRebuyActive.current = rebuyActive;
  }, [rebuyActive, config.addOn.enabled, config.rebuy.enabled, config.rebuy.limitType, timer.timerState.currentLevelIndex, setAddOnEndLevelIndex]);

  // Break detection for skip/extend buttons (also in computed, but needed for local callbacks)

  const handleSkipBreak = useCallback(() => {
    const levelIndex = timer.timerState.currentLevelIndex;
    timer.nextLevel();
    handleAppendEvent(createEvent('break_skipped', levelIndex, {}));
    if (settings.voiceEnabled) {
      announceBreakSkipped(t);
    }
  }, [timer, handleAppendEvent, settings.voiceEnabled, t]);

  const handleExtendBreak = useCallback((seconds: number) => {
    const levelIndex = timer.timerState.currentLevelIndex;
    timer.extendLevel(seconds);
    handleAppendEvent(createEvent('break_extended', levelIndex, { seconds }));
    if (settings.voiceEnabled) {
      announceBreakExtended(Math.round(seconds / 60), t);
    }
  }, [timer, handleAppendEvent, settings.voiceEnabled, t]);

  // Auto-deactivate Hand-for-Hand when bubble bursts
  const prevBubbleForHfH = useRef(bubbleActive);
  useEffect(() => {
    if (prevBubbleForHfH.current && !bubbleActive) {
      setHandForHandActive(false);
      setConfig(prev => !prev.desk?.hand ? prev : { ...prev, desk: { ...prev.desk, hand: undefined } });
    }
    prevBubbleForHfH.current = bubbleActive;
  }, [bubbleActive, setHandForHandActive]);

  // ---------------------------------------------------------------------------
  // Remote host bridge (PeerJS) — must be before useDisplayBridge which reads the ref
  // ---------------------------------------------------------------------------

  const {
    remoteHostRef,
    remoteHostPeerId,
    remoteAccess,
    remoteHostStatus,
    remoteControllerCount,
    showRemoteControl,
    setShowRemoteControl,
    startRemoteHost,
    stopRemoteHost,
  } = useRemoteHostBridge({
    tournamentId: session.id,
    mode,
    config,
    settings,
    timerState: timer.timerState,
    timerControls: {
      toggleStartPause: timer.toggleStartPause,
      start: timer.start,
      pause: timer.pause,
      nextLevel: timer.nextLevel,
      previousLevel: timer.previousLevel,
      resetLevel: timer.resetLevel,
      extendLevel: timer.extendLevel,
    },
    activePlayerCount,
    bubbleActive,
    rebuyActive,
    addOnWindowOpen,
    bountyEnabled: config.bounty.enabled,
    averageStack,
    tournamentElapsed,
    isItm: inTheMoney,
    onAdvanceDealer: handleAdvanceDealer,
    onEliminatePlayer: eliminatePlayer,
    onUpdatePlayerRebuys: updatePlayerRebuys,
    onUpdatePlayerAddOn: updatePlayerAddOn,
    onTogglePlayerPaid: togglePlayerPaid,
    setShowCallTheClock: modals.setShowCallTheClock,
    setSettings,
    onAppendEvent: handleAppendEvent,
    t,
  });

  // BroadcastChannel: send state to TV display window (placed after computed values)
  // ---------------------------------------------------------------------------

  // Display bridge: payload construction + local TV + cross-device PeerJS display
  const { tvWindowActive, handleToggleTVWindow, closeTVWindow, displayCount } = useDisplayBridge({
    mode,
    config,
    settings,
    timerState: timer.timerState,
    computed: { colorUpMap, activePlayerCount, bubbleActive, averageStack, tournamentElapsed, leagueDisplayData },
    lastHandActive,
    handForHandActive,
    showDealerBadges,
    sidePotData,
    showCallTheClock: modals.showCallTheClock,
    remoteHostRef,
    remoteHostStatus,
    connectedDisplays: remoteAccess?.devices.filter(d => d.role === 'display' && d.status === 'connected').length ?? 0,
  });

  const {
    lockedFeature,
    openFeatureGate,
    closeFeatureGate,
    handleUpgradeIntent: _handleUpgradeIntentBase,
  } = useFeatureGate({
    currentTier: entitlements.tier,
    mode,
    t,
    setPendingFeature,
  });
  const handleUpgradeIntent = useCallback(() => {
    _handleUpgradeIntentBase();
    setShowLicenseActivation(true);
  }, [_handleUpgradeIntentBase, setShowLicenseActivation]);

  const handleToggleTVWindowWithGate = useCallback(() => {
    if (!canUseTVDisplay) {
      openFeatureGate('tvDisplay');
      return;
    }
    trackFeatureUsed('tvDisplay', 'game');
    handleToggleTVWindow();
  }, [canUseTVDisplay, openFeatureGate, handleToggleTVWindow]);

  useKeyboardShortcuts({
    mode,
    enabled: settings.keyboardShortcutsEnabled !== false,
    onToggleStartPause: timer.toggleStartPause,
    onNextLevel: timer.nextLevel,
    onPreviousLevel: timer.previousLevel,
    onResetLevel: handleResetLevelShortcut,
    onToggleCleanView: modals.toggleCleanView,
    onLastHand: handleLastHand,
    onToggleTVWindow: handleToggleTVWindowWithGate,
    onHandForHand: handleHandForHand,
    onCallTheClock: useCallback(() => modals.setShowCallTheClock((v) => !v), [modals]),
    onUndo: handleUndo,
    onRedo: handleRedo,
  });

  const { finishPending, onRetry } = useTournamentFinish(mode, tournamentFinished, finishedResult, session.id, config);

  // Keep the recovery point protected until the whole result transaction commits.
  useEffect(() => {
    if (mode !== 'game' || (tournamentFinished && !finishPending)) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [mode, tournamentFinished, finishPending]);

  // Game events: victory sound/pause, bubble/ITM effects
  const { showItmFlash, reset: resetGameEvents } = useGameEvents({
    mode,
    settings,
    tournamentFinished,
    bubbleActive,
    inTheMoney,
    winnerName: winner?.name,
    pause: timer.pause,
    t,
  });

  // Voice announcements: level change, break warning, 5-min warning, bounty, milestones, timer pause/resume
  const handleLevelChange = useCallback(() => {
    setLastHandActive(false);
    setShowDealerBadges(false);
  }, [setLastHandActive, setShowDealerBadges]);
  const { reset: resetVoice } = useVoiceAnnouncements({
    language,
    mode,
    settings,
    config,
    timerState: timer.timerState,
    colorUpMap,
    activePlayerCount,
    paidPlaces,
    bubbleActive,
    inTheMoney,
    addOnWindowOpen,
    rebuyActive,
    tournamentFinished,
    onLevelChange: handleLevelChange,
    t,
  });

  // --- Multi-table handlers ---
  const prevTableCountRef = useRef<number>(config.tables?.length ?? 0);
  useEffect(() => {
    const tableCount = config.tables?.length ?? 0;
    // Detect final table merge: went from >1 to exactly 1 table
    if (mode === 'game' && prevTableCountRef.current > 1 && tableCount === 1 && settings.voiceEnabled) {
      announceFinalTable(t);
    }
    prevTableCountRef.current = tableCount;
  }, [config.tables?.length, mode, settings.voiceEnabled, t]);

  const handleUpdateTables = useCallback((tables: Table[]) => {
    pushUndoSnapshot('desk.seats');
    setConfig(prev => ({ ...prev, tables, desk: resetSeatChecks(prev.desk) }));
  }, [pushUndoSnapshot]);

  const handleTableMoves = useCallback((moves: TableMove[]) => {
    setRecentTableMoves(prev => [...prev, ...moves]);
    if (!settings.voiceEnabled) return;
    for (const move of moves) {
      announceTableMove(move.playerName, move.toTableName, move.toSeat, t);
    }
  }, [settings.voiceEnabled, t, setRecentTableMoves]);

  const {
    showSeatingOverlay,
    switchToGame,
    handleDismissSeating,
    switchToSetup,
    restoreFromCheckpoint,
    dismissCheckpoint,
    handleResetLevel,
    handleRestart,
    handleExitToSetup,
  } = useTournamentModeTransitions({
    state: { config, settings, pendingCheckpoint, finishPending },
    timer,
    t,
    setters: {
      setSession,
      setConfig,
      setSettings,
      setMode,
      setPendingCheckpoint,
      setAddOnEndLevelIndex,
      setRecentTableMoves,
      setCleanView: modals.setCleanView,
      setShowPlayerPanel: modals.setShowPlayerPanel,
      setShowSidebar: modals.setShowSidebar,
      setShowDealerBadges,
      setLastHandActive,
      setHandForHandActive,
      setShowRemoteControl,
      setTournamentEvents,
    },
    callbacks: {
      closeTVWindow,
      resetGameEvents,
      resetVoice,
      confirmBeforeAction,
    },
  });

  const handleRestartTournament = handleRestart;

  // Destructure stable modal setters for useMemo dep array (avoids react-hooks/exhaustive-deps warning on `modals` object)
  const {
    setShowPlayerPanel, setShowSidebar, toggleCleanView,
    setShowCallTheClock, setShowPayoutOverlay, setShowIcm, setShowInstallGuide: setShowInstallGuideModal,
  } = modals;

  // Memoize the actions object for GameModeContainer to avoid re-creating on every render.
  // All callbacks are already stable (useCallback / useState setters).
  const gameModeActions = useMemo(() => ({
    onTogglePlayerPanel: () => setShowPlayerPanel((v: boolean) => !v),
    onToggleSidebar: () => setShowSidebar((v: boolean) => !v),
    onUpdatePlayerRebuys: updatePlayerRebuys,
    onUpdatePlayerAddOn: updatePlayerAddOn,
    onTogglePlayerPaid: togglePlayerPaid,
    onEliminatePlayer: eliminatePlayer,
    onReinstatePlayer: reinstatePlayer,
    onAdvanceDealer: handleAdvanceDealer,
    onToggleDealerBadges: handleToggleDealerBadges,
    onUpdatePlayerStack: updatePlayerStack,
    onInitStacks: initStacks,
    onClearStacks: clearStacks,
    onAddLatePlayer: addLatePlayer,
    onReEntryPlayer: handleReEntry,
    onSidePotResultChange: setSidePotData,
    onSkipBreak: handleSkipBreak,
    onExtendBreak: handleExtendBreak,
    onResetLevel: handleResetLevel,
    onRestartTournament: handleRestartTournament,
    onToggleCleanView: toggleCleanView,
    onLastHand: handleLastHand,
    onHandForHand: handleHandForHand,
    onNextHand: handleNextHand,
    onShowCallTheClock: () => setShowCallTheClock(true),
    onShowPayoutOverlay: () => setShowPayoutOverlay(true),
    onShowIcm: () => canUseIcm ? setShowIcm(true) : openFeatureGate('icmCalculator'),
    onUpdateTables: handleUpdateTables,
    onTableMoves: handleTableMoves,
    onSettingsChange: setSettings,
    onToggleFullscreen: toggleFullscreen,
    onShowInstallGuide: () => setShowInstallGuideModal(true),
    onExitToSetup: handleExitToSetup,
    onAcceptDeal: acceptDeal,
  }), [
    setShowPlayerPanel, setShowSidebar, toggleCleanView,
    setShowCallTheClock, setShowPayoutOverlay, setShowIcm, setShowInstallGuideModal,
    updatePlayerRebuys, updatePlayerAddOn, togglePlayerPaid, eliminatePlayer, reinstatePlayer,
    handleAdvanceDealer, handleToggleDealerBadges, updatePlayerStack, initStacks, clearStacks,
    addLatePlayer, handleReEntry, setSidePotData, handleSkipBreak, handleExtendBreak,
    handleResetLevel, handleRestartTournament, handleLastHand, handleHandForHand, handleNextHand,
    handleUpdateTables, handleTableMoves, setSettings, toggleFullscreen, handleExitToSetup,
    canUseIcm, openFeatureGate, acceptDeal,
  ]);

  // Memoize prop objects for GameModeContainer to avoid defeating React.memo
  const gameModeState = useMemo(() => ({
    rebuyActive, addOnWindowOpen, currentPlayLevel, tournamentElapsed,
    averageStack, bubbleActive, showItmFlash, lastHandActive,
    handForHandActive, lateRegOpen, colorUpMap, recentTableMoves, isBreak,
  }), [rebuyActive, addOnWindowOpen, currentPlayLevel, tournamentElapsed,
    averageStack, bubbleActive, showItmFlash, lastHandActive,
    handForHandActive, lateRegOpen, colorUpMap, recentTableMoves, isBreak]);

  const gameModeUi = useMemo(() => ({
    cleanView: modals.cleanView, showPlayerPanel: modals.showPlayerPanel,
    showSidebar: modals.showSidebar, showDealerBadges,
    canUseCustomAccent, canUseCustomBackground, canUseCustomLayout,
  }), [modals.cleanView, modals.showPlayerPanel, modals.showSidebar, showDealerBadges,
    canUseCustomAccent, canUseCustomBackground, canUseCustomLayout]);

  const gameModeUndo = useMemo(() => ({
    canUndo: undoStack.canUndo, canRedo: undoStack.canRedo,
    undoLabel: undoStack.undoLabel, redoLabel: undoStack.redoLabel,
    onUndo: handleUndo, onRedo: handleRedo,
  }), [undoStack.canUndo, undoStack.canRedo, undoStack.undoLabel, undoStack.redoLabel, handleUndo, handleRedo]);

  const startTournamentValidated = useCallback(() => {
    if (startErrors.length > 0) {
      showToast(startErrors[0]!);
      return;
    }
    switchToGame();
  }, [startErrors, switchToGame]);

  const handleStartOnlinePairing = () => {
    if (!canUseRemoteControl) {
      modals.setShowShareHub(false);
      setShowRemoteControl(false);
      openFeatureGate('remoteControl');
      return;
    }
    trackFeatureUsed('remoteControl', 'game');
    startRemoteHost();
  };

  const headerCallbacks = useAppHeaderCallbacks(
    {
      mode, setMode, modals, canUseSeries, openFeatureGate,
      openRemoteControl: () => setShowRemoteControl(true), tournamentFinished,
      startTournament: startTournamentValidated,
    },
    { setSettings, handleExitToSetup },
  );

  return (
    <>
    {printViewReady && (
      <SectionErrorBoundary><Suspense fallback={null}>
        <PrintView config={config} result={finishedResult} />
      </Suspense></SectionErrorBoundary>
    )}
    <div className="min-h-full flex flex-col" onClickCapture={event => {
      // WebKit does not focus a button when tapped. Remember the opener before a dialog mounts.
      if (event.detail && event.target instanceof Element) {
        event.target.closest('button')?.focus({ preventScroll: true });
      }
    }}>
      {audioBlocked && (
        <button
          type="button"
          onClick={() => { initAudio(); initSpeech(); }}
          data-testid="audio-blocked"
          className="w-full min-h-11 bg-amber-100 dark:bg-amber-900/40 border-b border-amber-300 dark:border-amber-700/50 px-4 py-2 text-sm font-medium text-amber-900 dark:text-amber-100 flex items-center justify-center gap-2"
        >
          <span aria-hidden="true">🔇</span>{t('app.audioBlocked')}
        </button>
      )}
      {/* Never tempt a reload mid-tournament — the banner waits until the game is over. */}
      {updateAvailable && !finishPending && !(mode === 'game' && !tournamentFinished) && (
        <div className="bg-amber-100 dark:bg-amber-900/30 border-b border-amber-300 dark:border-amber-700/50 px-4 py-2 flex items-center justify-center gap-3 text-sm">
          <span className="text-amber-800 dark:text-amber-200">{t('app.updateAvailable')}</span>
          <button
            onClick={() => {
              const updateFn = (window as unknown as Record<string, unknown>).__updateSW as (() => Promise<void>) | undefined;
              if (updateFn) void updateFn();
              else window.location.reload();
            }}
            className="min-h-9 px-3 py-1 rounded-lg text-white font-medium text-xs"
            style={{ background: 'var(--accent-700)' }}
          >
            {t('app.updateNow')}
          </button>
          <button
            onClick={() => setUpdateAvailable(false)}
            className="text-amber-600 dark:text-amber-400 text-xs hover:underline"
          >
            {t('app.updateDismiss')}
          </button>
        </div>
      )}
      <AppHeader
        mode={mode}
        onResume={pendingCheckpoint && mode === 'setup' ? () => restoreFromCheckpoint(false) : undefined}
        tournamentName={config.name}
        clockTime={clockTime}
        settings={settings}
        tournamentFinished={tournamentFinished}
        canUseRemoteControl={canUseRemoteControl}
        canUseTVDisplay={canUseTVDisplay}
        canUseLeagueMode={canUseLeagueMode}
        remoteHostConnected={remoteHostStatus !== null}
        tvWindowActive={tvWindowActive}
        isOnline={isOnline}
        onToggleTVWindow={handleToggleTVWindow}
        showLogButton={mode === 'game' && !tournamentFinished}
        onShowLeagueLive={mode === 'game' && leagueDisplayData ? () => modals.setShowLeagueLive(true) : undefined}
        displayCount={displayCount}
        {...headerCallbacks}
      />

      {(storage === 'limited' || storage === 'failed' || recoveryDate || (mode === 'setup' && reviewCheckpoint && !session.id)) && (
        <aside role="alert" className="p-3 text-center bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          {t(storage === 'limited' ? 'storage.limited' : storage === 'failed' ? 'storage.warning' : recoveryDate ? 'storage.recovery' : 'checkpoint.review')}
          <button className="min-h-11 px-3 underline" onClick={() => modals.setShowDataBackup(true)}>{t('backup.title')}</button>
        </aside>
      )}
      {invalidShare && <aside role="alert" className="p-3 text-center bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        {t('shared.invalid')}
        <button className="min-h-11 px-2 underline" onClick={() => setInvalidShare(false)}>{t('common.close')}</button>
      </aside>}
      {importedTemplate && mode === 'setup' && (
        <aside data-testid="shared-preview" className="mx-auto p-4 bg-sky-50 text-sky-950 dark:bg-sky-950 dark:text-sky-100">
          <p>{t('shared.preview', { name: importedTemplate.name, levels: importedTemplate.levels.length, players: importedTemplate.players.length })}</p>
          <fieldset disabled={copyingTemplate} aria-busy={copyingTemplate} className="flex flex-wrap gap-2 disabled:opacity-60">
            <button className="min-h-11 px-3 underline" onClick={() => setImportedTemplate(null)}>{t('common.cancel')}</button>
            <button className="min-h-11 px-3 underline" onClick={copySharedTemplate}>{t('shared.copy')}</button>
            <button className="min-h-11 px-3 font-bold underline" onClick={() => {
              setConfig(importedTemplate);
              setImportedTemplate(null);
            }}>{t('shared.apply')}</button>
          </fieldset>
        </aside>
      )}
      {/* Main content */}
      <main tabIndex={-1} id="main-content" className="flex-1 flex">
        {mode === 'league' ? (
          /* League Mode */
          <Suspense fallback={<LoadingFallback />}><LeagueModeContainer
            onStartTournament={(leagueId, options) => {
              if (options?.finalDraft) {
                setConfig(options.finalDraft);
                setMode('setup');
                return;
              }
              // Pre-fill players from league game days if available
              const leaguePlayers = options?.playerNames?.length
                ? options.playerNames.map((name) => ({
                    id: generatePlayerId(),
                    name,
                    rebuys: 0,
                    addOn: false,
                    status: 'active' as const,
                    placement: null,
                    eliminatedBy: null,
                    knockouts: 0,
                  }))
                : undefined;
              setConfig(prev => ({
                ...prev,
                leagueId,
                ...(leaguePlayers ? { players: leaguePlayers } : {}),
              }));
              if (options?.quickStart) {
                const quickConfig = { ...config, waitingNames: undefined, leagueId, ...(leaguePlayers ? { players: leaguePlayers } : {}) };
                const quickStartErrors = collectStartErrors(quickConfig, t);
                if (quickStartErrors.length === 0) {
                  switchToGame(quickConfig);
                  return;
                }
                // Fallback: switch to setup mode instead of staying in league view
                showToast(quickStartErrors[0]!);
              }
              setMode('setup');
            }}
          /></Suspense>
        ) : mode === 'setup' ? (
          /* Setup Mode */
          <SetupModeContainer
            config={config}
            setConfig={setConfig}
            settings={settings}
            onSettingsChange={setSettings}
            onShowCustomAudio={() => canUseCustomAudio ? modals.setShowCustomAudio(true) : openFeatureGate('customAudio')}
            pendingCheckpoint={pendingCheckpoint}
            onRestoreCheckpoint={restoreFromCheckpoint}
            onDismissCheckpoint={dismissCheckpoint}
            onSwitchToGame={switchToGame}
            onConfirm={confirmBeforeAction}
            onOpenBackup={() => modals.setShowDataBackup(true)}
            canUseMultiTable={canUseMultiTable}
            onOpenFeatureGate={openFeatureGate}
          />
        ) : tournamentFinished ? (
          /* Tournament Finished */
          <Suspense fallback={<LoadingFallback />}><TournamentFinishedContainer
            players={config.players}
            winner={winner}
            buyIn={config.buyIn}
            payout={config.payout}
            bounty={config.bounty}
            rebuy={config.rebuy}
            addOn={config.addOn}
            tournamentResult={finishedResult}
            onBackToSetup={switchToSetup}
            saving={finishPending}
            onRetry={onRetry}
            currency={config.currency}
            events={tournamentEvents}
          /></Suspense>
        ) : (
          /* Game Mode */
          <GameModeContainer
            onDeskChange={changeDesk}
            checkpoint={checkpoint}
            config={config}
            settings={settings}
            timer={timer}
            undo={gameModeUndo}
            state={gameModeState}
            ui={gameModeUi}
            actions={gameModeActions}
            canUseSidePot={canUseSidePot}
            canUseMultiTable={canUseMultiTable}
            onOpenFeatureGate={openFeatureGate}
          />
        )}
      </main>

      {/* Seating Overlay (multi-table start) */}
      {showSeatingOverlay && mode === 'game' && config.tables && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <SeatingOverlay
            tables={config.tables}
            players={config.players}
            onDismiss={handleDismissSeating}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Remote Control Modal */}
      {showRemoteControl && !modals.showShareHub && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <RemoteHostModal
            peerId={remoteHostPeerId ?? ''}
            access={remoteAccess}
            status={remoteHostStatus}
            onStart={handleStartOnlinePairing}
            onStop={stopRemoteHost}
            controllerCount={remoteControllerCount}
            onClose={() => setShowRemoteControl(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Share Hub Modal */}
      {modals.showShareHub && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <ShareHub
            sessionId={remoteHostPeerId}
            status={remoteHostStatus}
            onStart={handleStartOnlinePairing}
            onStop={stopRemoteHost}
            access={remoteAccess}
            displayCount={displayCount}
            controllerCount={remoteControllerCount}
            localTVActive={tvWindowActive}
            onOpenLocalTV={() => {
              if (!canUseTVDisplay) modals.setShowShareHub(false);
              handleToggleTVWindowWithGate();
            }}
            onToggleFullscreen={toggleFullscreen}
            onClose={() => { setShowRemoteControl(false); modals.setShowShareHub(false); }}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Call the Clock Modal */}
      {modals.showCallTheClock && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <CallTheClock
            durationSeconds={settings.callTheClockSeconds}
            soundEnabled={settings.soundEnabled}
            voiceEnabled={settings.voiceEnabled}
            onClose={() => modals.setShowCallTheClock(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Templates Modal */}
      {modals.showTemplates && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <TemplateManager
            config={config}
            onLoad={setConfig}
            onClose={() => modals.setShowTemplates(false)}
            onOpenBackup={() => modals.setShowDataBackup(true)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {modals.showHistory && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <TournamentHistory
            onClose={() => modals.setShowHistory(false)}
            onCloneConfig={(clonedConfig) => {
              setConfig(clonedConfig);
              setMode('setup');
              showToast(t('history.cloneSuccess'));
            }}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Series Modal */}
      {modals.showSeries && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <SeriesManager
            onClose={() => modals.setShowSeries(false)}
            currentConfig={config}
            onLinkSeries={(seriesId) => setConfig(prev => ({ ...prev, seriesId }))}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Custom Audio Editor */}
      {modals.showCustomAudio && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <CustomAudioEditor onClose={() => modals.setShowCustomAudio(false)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Setup Wizard (first-time users) */}
      {modals.showWizard && mode === 'setup' && !pendingCheckpoint && !sharedDialog && !newsVisible && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <SetupWizard
            onComplete={(wizardConfig, startNow) => {
              setConfig(wizardConfig);
              modals.setShowWizard(false);
              if (startNow) {
                // "Jetzt starten" really starts: same validated path as every other start.
                switchToGame(wizardConfig);
                return;
              }
              // Fine-tuning in setup: show the short tour once
              if (!isTourCompleted()) {
                wizardTourTimeoutRef.current = setTimeout(() => modals.setShowTour(true), 500);
              }
            }}
            onSkip={() => modals.setShowWizard(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Onboarding Tour (after wizard completion) */}
      {modals.showTour && mode === 'setup' && (
        <Suspense fallback={null}>
          <OnboardingTour onComplete={() => modals.setShowTour(false)} />
        </Suspense>
      )}

      {/* Help Center */}
      {modals.showHelp && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <HelpCenter onClose={() => modals.setShowHelp(false)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Statistics Dashboard */}
      {modals.showStats && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <StatsDashboard onClose={() => modals.setShowStats(false)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Tournament Log */}
      {modals.showTournamentLog && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <TournamentLog
            events={tournamentEvents}
            players={config.players}
            onClose={() => modals.setShowTournamentLog(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Payout Overlay */}
      {modals.showPayoutOverlay && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <PayoutOverlay
            config={config}
            players={config.players}
            onClose={() => modals.setShowPayoutOverlay(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Game Settings Modal */}
      {modals.showGameSettings && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <GameSettingsModal
            open={modals.showGameSettings}
            onClose={() => modals.setShowGameSettings(false)}
            settings={settings}
            onSettingsChange={setSettings}
            onToggleFullscreen={toggleFullscreen}
            onShowInstallGuide={() => modals.setShowInstallGuide(true)}
            onShowIcm={() => modals.setShowIcm(true)}
            onResetLevel={handleResetLevel}
            onRestartTournament={handleRestartTournament}
            onExitToSetup={handleExitToSetup}
            canUseCustomAccent={canUseCustomAccent}
            canUseCustomBackground={canUseCustomBackground}
            canUseCustomLayout={canUseCustomLayout}
            onOpenFeatureGate={openFeatureGate}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* ICM Calculator */}
      {modals.showIcm && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <IcmCalculator
            players={config.players}
            payout={config.payout}
            prizePool={computePrizePool(config.players, config.buyIn, config.rebuy.enabled ? config.rebuy.rebuyCost : undefined, config.addOn.enabled ? config.addOn.cost : 0, config.rebuy.separatePot, config.payout)}
            currency={config.currency}
            onClose={() => modals.setShowIcm(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Live league table */}
      {modals.showLeagueLive && mode === 'game' && leagueDisplayData && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <LeagueLiveTable
            leagueName={leagueDisplayData.name}
            standings={leagueDisplayData.standings}
            isLive={leagueDisplayData.isLive}
            onClose={() => modals.setShowLeagueLive(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Data backup & restore */}
      {modals.showDataBackup && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <DataBackupModal inGame={mode === 'game'} snapshot={checkpoint.snapshot} onClose={() => { modals.setShowDataBackup(false); setRecoveryDate(fallbackUpdatedAt()); }} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* PWA Install Guide */}
      {modals.showInstallGuide && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <PWAInstallGuide
            onClose={() => modals.setShowInstallGuide(false)}
            canPrompt={canInstallPrompt}
            isInstalled={isPWAInstalled}
            onPromptInstall={promptInstall}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Shared Result Modal (from QR code) */}
      {sharedResult && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <SharedResultView result={sharedResult} onClose={() => setSharedResult(null)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Shared League Standings Modal (from QR code) */}
      {sharedLeague && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <SharedLeagueView
            leagueName={sharedLeague.leagueName}
            standings={sharedLeague.standings}
            onClose={() => setSharedLeague(null)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Confirm Action Modal */}
      {confirmAction && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div ref={confirmDialogRef} role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="bg-white/95 dark:bg-gray-900/95 border border-gray-300 dark:border-gray-700/50 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl shadow-gray-300/40 dark:shadow-black/40 animate-scale-in">
            <h3 id="confirm-title" className="wrap-anywhere text-lg font-bold text-gray-900 dark:text-white">{confirmAction.title}</h3>
            <p className="wrap-anywhere text-gray-600 dark:text-gray-300 text-sm">{confirmAction.message}</p>
            <div className="flex flex-wrap gap-3 justify-end">
              <button
                onClick={dismissConfirm}
                className="min-h-11 px-4 py-2 bg-gray-100/80 dark:bg-gray-800/60 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-900 dark:text-white rounded-lg text-sm font-medium transition-all duration-200 border border-gray-200 dark:border-gray-700/40"
              >
                {t('app.cancel')}
              </button>
              <button
                onClick={executeConfirm}
                className="min-h-11 px-4 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white rounded-lg text-sm font-medium transition-all duration-200 shadow-lg shadow-red-900/40 border border-red-700/30 active:scale-[0.97]"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
      {lockedFeature && (
        <FeatureGateModal
          feature={lockedFeature}
          currentTier={entitlements.tier}
          requiredTier={getRequiredTier(lockedFeature)}
          onClose={closeFeatureGate}
          onUpgrade={handleUpgradeIntent}
        />
      )}
      {showLicenseActivation && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <LicenseActivation
            onClose={() => setShowLicenseActivation(false)}
            onActivated={() => {
              refreshEntitlements();
              setShowLicenseActivation(false);
              // Auto-open the feature that triggered the upgrade flow
              const pending = consumePendingFeature();
              if (pending) {
                const featureToModal: Record<string, (() => void) | undefined> = {
                  tvDisplay: handleToggleTVWindow,
                  series: () => modals.setShowSeries(true),
                  customAudio: () => modals.setShowCustomAudio(true),
                  icmCalculator: () => modals.setShowIcm(true),
                  customAccent: () => modals.setShowGameSettings(true),
                  customBackground: () => modals.setShowGameSettings(true),
                  customLayout: () => modals.setShowGameSettings(true),
                };
                featureToModal[pending]?.();
              }
            }}
          />
        </Suspense></SectionErrorBoundary>
      )}
      {/* What's New Modal */}
      {newsVisible && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeNews} />
          <div ref={newsRef} role="dialog" aria-modal="true" aria-labelledby="whats-new-title" className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-scale-in">
            <h2 id="whats-new-title" tabIndex={-1} data-dialog-focus className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('whatsNew.title')}</h2>
            <div className="space-y-4">
              {whatsNewReleases.map(release => (
                <div key={release.version}>
                  <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">v{release.version}</h3>
                  <ul className="space-y-2">
                    {release.features.map(f => (
                      <li key={f.key} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <span className="text-base shrink-0">{f.icon}</span>
                        <span>{t(f.key as Parameters<typeof t>[0])}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <button
              onClick={closeNews}
              className="mt-5 w-full py-2.5 rounded-xl text-white font-medium text-sm btn-accent-gradient"
            >
              {t('whatsNew.dismiss')}
            </button>
          </div>
        </div>
      )}
      <ToastContainer />
    </div>
    </>
  );
}

export default App;
