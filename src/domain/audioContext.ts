// Shared AudioContext singleton — used by both sounds.ts and audioPlayer.ts
// Prevents creating multiple AudioContexts (browsers limit the count)

let sharedCtx: AudioContext | null = null;

type AudioContextCtor = typeof AudioContext;

interface NavigatorWithAudioSession {
  audioSession?: { type: string };
}

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof AudioContext !== 'undefined') return AudioContext;
  // Older Safari (iOS < 14.5) only ships the prefixed constructor.
  const legacy = (globalThis as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  return legacy ?? null;
}

/**
 * iOS/iPadOS 17+: declare the page as a "playback" app so announcements and
 * beeps are NOT muted by the ring/silent switch (default for web audio is the
 * "ambient" category, which the silent switch mutes).
 */
export function configureAudioSession(): void {
  try {
    const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as (Navigator & NavigatorWithAudioSession) | undefined;
    if (nav?.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Not supported — ignore.
  }
}

/** True for states in which the context produces no sound until resumed. */
function needsResume(ctx: AudioContext): boolean {
  // WebKit reports 'interrupted' after a phone call / Siri / other app audio.
  const state = ctx.state as AudioContextState | 'interrupted';
  return state === 'suspended' || state === 'interrupted';
}

/**
 * Get or create the shared AudioContext.
 * Returns null if AudioContext is not available (e.g. SSR).
 */
export function getSharedAudioContext(): AudioContext | null {
  try {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new Ctor();
    }
    if (needsResume(sharedCtx)) {
      void sharedCtx.resume().catch(() => { /* needs a user gesture — retried on next one */ });
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/**
 * Initialize AudioContext from a user gesture (unlocks autoplay on Safari).
 * Call from click/touch handlers.
 */
export function initSharedAudioContext(): void {
  try {
    configureAudioSession();
    getSharedAudioContext();
  } catch {
    // audio not available
  }
}

let resumeListenersInstalled = false;

/**
 * After an interruption (call, Siri, screen lock) iOS leaves the context
 * suspended until the next user gesture. Re-resume on every tap and whenever
 * the page becomes visible again, so the next announcement is audible.
 */
export function installAudioResumeListeners(): void {
  if (resumeListenersInstalled || typeof window === 'undefined') return;
  resumeListenersInstalled = true;
  const tryResume = () => {
    if (sharedCtx && needsResume(sharedCtx)) {
      void sharedCtx.resume().catch(() => { /* ignore */ });
    }
  };
  window.addEventListener('pointerdown', tryResume, { passive: true });
  window.addEventListener('keydown', tryResume);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tryResume();
  });
}
