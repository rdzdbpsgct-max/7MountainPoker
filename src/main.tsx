import { StrictMode, lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ThemeProvider } from './theme'
import { LanguageProvider, useTranslation, t } from './i18n'
import { ErrorBoundary } from './components/ErrorBoundary'
import App from './App.tsx'
import { initStorage } from './domain/storage'
import { requestPersistentStorage } from './domain/dataSafety'
import { installAudioResumeListeners } from './domain/audioContext'
import { trackSessionStarted } from './domain/monetizationTelemetry'
import { clearHostSession, parseDisplayHash, parseRemoteHash } from './domain/remote'
// @ts-expect-error — virtual module provided by vite-plugin-pwa at build time
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('sw-update-available'));
  },
  onOfflineReady() {
    // Silently ready
  },
});

// Expose for App.tsx
(window as unknown as Record<string, unknown>).__updateSW = updateSW;

const hash = window.location.hash;
const isLocalDisplayWindow = hash === '#display';
const displayHashResult = parseDisplayHash(hash);
const controller = parseRemoteHash(hash);
const isPairingWindow = hash.startsWith('#display=') || hash.startsWith('#remote=');
if (isPairingWindow) history.replaceState(null, '', window.location.pathname + window.location.search);
clearHostSession();

const sentryDsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
if (sentryDsn && import.meta.env.PROD && !isLocalDisplayWindow && !isPairingWindow) {
  const initSentryOnIdle = () => {
    import('./monitoring/initSentry')
      .then(({ initSentry }) => initSentry({
        dsn: sentryDsn,
        environment: import.meta.env.VITE_DEPLOY_ENV,
      }))
      .catch(() => {
        // Sentry init failed silently
      });
  };

  const requestIdle = (window as Window & {
    requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
  }).requestIdleCallback;

  if (typeof requestIdle === 'function') {
    requestIdle(() => initSentryOnIdle(), { timeout: 4000 });
  } else {
    window.setTimeout(initSentryOnIdle, 2500);
  }
}

function renderApp() {
  // Lazy-loaded inside renderApp to avoid top-level component declarations
  // in the entry-point file (react-refresh/only-export-components).
  const TVDisplayWindow = lazy(() =>
    import('./components/display').then(m => ({ default: m.TVDisplayWindow }))
  );
  const CrossDeviceDisplay = lazy(() =>
    import('./components/display').then(m => ({ default: m.CrossDeviceDisplay }))
  );
  const RemoteControllerView = lazy(() =>
    import('./components/RemoteControl').then(m => ({ default: m.RemoteControllerView }))
  );

  function InvalidInvite() {
    const { t } = useTranslation();
    return <p role="alert" className="p-6 text-center dark:text-white">{t('remote.newInvite')}</p>;
  }

  const Analytics = lazy(() => import('@vercel/analytics/react').then((m) => ({ default: m.Analytics })));
  const SpeedInsights = lazy(() => import('@vercel/speed-insights/react').then((m) => ({ default: m.SpeedInsights })));

  function DeferredMonitoring() {
    const [enabled, setEnabled] = useState(false);

    useEffect(() => {
      if (!import.meta.env.PROD || !import.meta.env.VITE_VERCEL_HOST || isLocalDisplayWindow || isPairingWindow) return;
      // Delay monitoring bundle loading to protect initial render performance.
      const id = window.setTimeout(() => setEnabled(true), 2000);
      return () => window.clearTimeout(id);
    }, []);

    if (!enabled) return null;
    return (
      <Suspense fallback={null}>
        <Analytics />
        <SpeedInsights />
      </Suspense>
    );
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <LanguageProvider>
            <Suspense fallback={<div style={{ background: '#0a0a0f', width: '100vw', height: '100vh' }} />}>
              {isLocalDisplayWindow ? (
                <TVDisplayWindow />
              ) : displayHashResult ? (
                <CrossDeviceDisplay hostPeerId={displayHashResult.peerId} secret={displayHashResult.secret} />
              ) : controller ? (
                <RemoteControllerView
                  hostPeerId={controller.peerId}
                  secret={controller.secret}
                  role={controller.role}
                  onClose={() => window.location.replace(window.location.pathname)}
                />
              ) : isPairingWindow ? (
                <InvalidInvite />
              ) : (
                <>
                  <App />
                  <DeferredMonitoring />
                </>
              )}
            </Suspense>
          </LanguageProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
}

// Initialize IndexedDB storage before mounting React.
// Typically completes in <50ms. Falls back to localStorage if unavailable.
// Display a retry option without mounting autosave against an empty cache.
function showBootMessage(failed: boolean) {
  const root = document.getElementById('root')!;
  const message = document.createElement('p');
  message.setAttribute('role', failed ? 'alert' : 'status');
  message.textContent = t(failed ? 'storage.bootFailed' : 'storage.wait');
  const retry = document.createElement('button');
  retry.className = 'min-h-11 px-4 underline';
  retry.textContent = t('storage.retry');
  retry.onclick = () => window.location.reload();
  root.replaceChildren(message, retry);
}
const STORAGE_INIT_TIMEOUT_MS = 5000;
let appRendered = false;

function renderAppOnce() {
  if (appRendered) return;
  appRendered = true;
  installAudioResumeListeners();
  if (!isPairingWindow && !isLocalDisplayWindow) trackSessionStarted();
  renderApp();
}

const timeoutId = window.setTimeout(() => {
  showBootMessage(false);
}, STORAGE_INIT_TIMEOUT_MS);

initStorage()
  .then(() => {
    window.clearTimeout(timeoutId);
    renderAppOnce();
    // Installed apps get persistent storage silently in Chromium — protects
    // leagues/history from eviction. Browsers in tab mode are asked later,
    // after a tournament finished (see App.tsx), to avoid an early prompt.
    if (window.matchMedia?.('(display-mode: standalone)').matches) {
      void requestPersistentStorage();
    }
  })
  .catch((err) => {
    window.clearTimeout(timeoutId);
    console.warn('[storage] init failed:', err);
    showBootMessage(true);
  });
