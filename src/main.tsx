import { StrictMode, lazy, Suspense, useEffect, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import './index.css'
import { ThemeProvider } from './theme'
import { LanguageProvider, useTranslation, t } from './i18n'
import { ErrorBoundary } from './components/ErrorBoundary'
import App from './App.tsx'
import { initStorage, closeStorageForNavigation } from './domain/storage'
import { runDirector } from './domain/directorLock'
import { sentryDsn, vercelMonitoring } from './monitoring/policy'
import { setCurrentLanguage, storedLanguage } from './i18n/translations'
import { requestPersistentStorage } from './domain/dataSafety'
import { installAudioResumeListeners } from './domain/audioContext'
import { trackSessionStarted } from './domain/monetizationTelemetry'
import { clearHostSession, parseDisplayHash, parseRemoteHash, parseSpectatorHash } from './domain/remote'
// @ts-expect-error — virtual module provided by vite-plugin-pwa at build time
import { registerSW } from 'virtual:pwa-register';

// Boot messages and secondary windows render before the language provider mounts.
setCurrentLanguage(storedLanguage());
const embedded = window.self !== window.top;
if (!embedded) registerSW({
  // Only the window whose user accepted the update may refresh. Workbox's
  // isUpdate flag can also be false for an update in a first-install tab.
  onNeedReload() { /* App handles the explicit controller change. */ },
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('sw-update-available'));
  },
});

const hash = window.location.hash;
const isNightTV = hash === '#night-tv';
const isNightGuest = hash.startsWith('#club=');
const isLocalDisplayWindow = hash === '#display';
const displayHashResult = parseDisplayHash(hash);
const controller = parseRemoteHash(hash);
const spectator = parseSpectatorHash(hash);
const isPairingWindow = isNightTV || isNightGuest || hash.startsWith('#display=') || hash.startsWith('#remote=') || hash.startsWith('#watch=');
if (!embedded && isPairingWindow && !isNightTV) history.replaceState(null, '', window.location.pathname + window.location.search);
if (!embedded) clearHostSession();

function scheduleSentry(dsn: string) {
  const initSentryOnIdle = () => {
    import('./monitoring/initSentry')
      .then(({ initSentry }) => initSentry({
        dsn,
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

function renderApp(protectedByLock = true) {
  // Lazy-loaded inside renderApp to avoid top-level component declarations
  // in the entry-point file (react-refresh/only-export-components).
  const NightGuest = lazy(() => import('./components/NightGuest').then(m => ({ default: m.NightGuest })));
  const NightTV = lazy(() => import('./components/NightTV').then(m => ({ default: m.NightTV })));
  const TVDisplayWindow = lazy(() =>
    import('./components/display').then(m => ({ default: m.TVDisplayWindow }))
  );
  const CrossDeviceDisplay = lazy(() =>
    import('./components/display').then(m => ({ default: m.CrossDeviceDisplay }))
  );
  const RemoteControllerView = lazy(() =>
    import('./components/RemoteControl').then(m => ({ default: m.RemoteControllerView }))
  );

  const SpectatorView = lazy(() =>
    import('./components/SpectatorView').then(m => ({ default: m.SpectatorView }))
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
      if (!vercelMonitoring) return;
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

  function LockWarning() {
    const { t } = useTranslation();
    return (
      <aside role="alert" className="p-3 text-center bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        {t('storage.noLock')}
      </aside>
    );
  }

  installAudioResumeListeners();
  const root = createRoot(document.getElementById('root')!);
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <LanguageProvider>
            <Suspense fallback={<div style={{ width: '100vw', height: '100vh' }} />}>
              {isNightTV ? <NightTV /> : isNightGuest ? <NightGuest hash={hash} /> : isLocalDisplayWindow ? (
                <TVDisplayWindow />
              ) : displayHashResult ? (
                <CrossDeviceDisplay hostPeerId={displayHashResult.peerId} secret={displayHashResult.secret} />
              ) : spectator ? (
                <SpectatorView peerId={spectator.peerId} secret={spectator.secret} />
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
                  {!protectedByLock && <LockWarning />}
                  <App />
                  <DeferredMonitoring />
                </>
              )}
            </Suspense>
          </LanguageProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
  return root;
}

// Offer a retry without mounting autosave against an empty or stale cache.
function showBootMessage(key: 'storage.wait' | 'storage.bootFailed' | 'storage.anotherWindow') {
  const root = document.getElementById('root')!;
  const panel = document.createElement('main');
  panel.className = 'mx-auto max-w-lg p-6 text-center space-y-4 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100';
  if (key === 'storage.anotherWindow') panel.dataset.testid = 'another-window';
  const message = document.createElement('p');
  message.setAttribute('role', key === 'storage.wait' ? 'status' : 'alert');
  message.textContent = t(key);
  const retry = document.createElement('button');
  retry.className = 'min-h-11 px-4 underline';
  retry.textContent = t('storage.retry');
  retry.onclick = () => window.location.reload();
  panel.append(message, retry);
  root.replaceChildren(panel);
}

if (embedded) {
  // Static hosting cannot always set frame-ancestors. Never mount a director
  // or a paired device inside a frame, even when storage is available.
  const message = document.createElement('p');
  message.textContent = t('storage.embedded');
  message.setAttribute('role', 'alert');
  document.getElementById('root')!.replaceChildren(message);
} else if (isLocalDisplayWindow || isPairingWindow) {
  // Secondary windows receive state from the host. Do not run database migrations.
  renderApp();
} else {
  let root: Root | undefined;
  let loading: Promise<void> | undefined;
  let retired = false;
  void runDirector({
    blocked: () => showBootMessage('storage.anotherWindow'),
    reload: () => window.location.reload(),
    start(protectedByLock) {
      const timeout = window.setTimeout(() => {
        if (!retired) showBootMessage('storage.wait');
      }, 5000);
      loading = initStorage()
        .then(() => {
          if (retired) return;
          if (sentryDsn) scheduleSentry(sentryDsn);
          trackSessionStarted();
          root = renderApp(protectedByLock);
          // Installed apps can request storage persistence without an early prompt.
          if (window.matchMedia?.('(display-mode: standalone)').matches) {
            void requestPersistentStorage();
          }
        })
        .catch(error => {
          console.warn('[storage] init failed:', error);
          if (!retired) showBootMessage('storage.bootFailed');
        })
        .finally(() => window.clearTimeout(timeout));
    },
    async retire() {
      retired = true;
      root?.unmount();
      await loading;
      await closeStorageForNavigation();
    },
  });
}
