import { useState, useEffect, useCallback } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function checkStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/**
 * Captures the `beforeinstallprompt` event (Chromium browsers) and provides
 * a `promptInstall()` callback to trigger the native install dialog.
 *
 * Also detects whether the app is already running in standalone mode.
 */
export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  // Lazy initial state — check standalone on first render, no effect needed
  const [isInstalled, setIsInstalled] = useState(checkStandalone);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // Listen for successful install
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    // Each event is single-use, even if the user dismisses the prompt.
    setDeferredPrompt(null);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setIsInstalled(true);
      return outcome === 'accepted';
    } catch {
      // The browser may have revoked the prompt. Keep the manual steps available.
      return false;
    }
  }, [deferredPrompt]);

  return {
    /** Whether the native install prompt is available (Chromium only) */
    canPrompt: deferredPrompt !== null,
    /** Whether the app is running as installed PWA */
    isInstalled,
    /** Trigger native install dialog — returns true if accepted */
    promptInstall,
  };
}
