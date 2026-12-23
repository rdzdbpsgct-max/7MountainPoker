import { OnlinePairing } from './OnlinePairing';
import { RemoteAccessPanel } from './RemoteAccessPanel';
import { buildRemoteUrl, buildDisplayUrl, type HostStatus, type RemoteAccess } from '../domain/remote';
import { memo, useState, useCallback, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from '../i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { showToast } from '../domain/toast';
import { useTheme } from '../theme';
import { detectPlatform, detectDesktopOS } from '../domain/platform';
import { isPresentationApiAvailable, startPresentation } from '../domain/presentationApi';

interface Props {
  sessionId: string | null;
  status: HostStatus | null;
  onStart: () => void;
  onStop: () => void;
  access: RemoteAccess | null;
  displayCount: number;
  controllerCount: number;
  localTVActive: boolean;
  onOpenLocalTV: () => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

function ShareHubInner({
  sessionId,
  status,
  onStart,
  onStop,
  access,
  displayCount,
  controllerCount,
  localTVActive,
  onOpenLocalTV,
  onToggleFullscreen,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const dialogRef = useDialogA11y(onClose);
  const { resolved } = useTheme();

  const [showDisplayQR, setShowDisplayQR] = useState(false);
  const [showRemoteQR, setShowRemoteQR] = useState(false);
  const [copiedDisplay, setCopiedDisplay] = useState(false);
  const [copiedRemote, setCopiedRemote] = useState(false);

  const qrFg = resolved === 'dark' ? '#e5e7eb' : '#111827';
  const qrBg = resolved === 'dark' ? '#1f2937' : '#ffffff';

  const displayUrl = sessionId && access ? buildDisplayUrl(sessionId, access.invitations.display) : '';
  const remoteUrl = sessionId && access ? buildRemoteUrl(sessionId, access.invitations.admin, 'admin') : '';
  const viewerUrl = sessionId && access ? buildRemoteUrl(sessionId, access.invitations.viewer, 'viewer') : '';
  const cashierUrl = sessionId && access ? buildRemoteUrl(sessionId, access.invitations.cashier, 'cashier') : '';

  const copyToClipboard = useCallback(async (url: string, type: 'display' | 'remote') => {
    try {
      await navigator.clipboard.writeText(url);
      if (type === 'display') {
        setCopiedDisplay(true);
        setTimeout(() => setCopiedDisplay(false), 2000);
      } else {
        setCopiedRemote(true);
        setTimeout(() => setCopiedRemote(false), 2000);
      }
    } catch {
      showToast(t('clipboard.copyFailed'));
    }
  }, [t]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sharehub-title"
        className="bg-white/95 dark:bg-gray-900/95 border border-gray-300 dark:border-gray-700/50 rounded-2xl p-4 sm:p-5 max-w-md w-full min-w-0 wrap-anywhere max-h-[85dvh] overflow-y-auto shadow-2xl animate-scale-in space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 id="sharehub-title" className="text-lg font-bold text-gray-900 dark:text-white">
            {t('shareHub.title')}
          </h3>
          <button
            onClick={onClose}
            className="min-w-11 min-h-11 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xl"
            aria-label={t('shareHub.close')}
          >
            &times;
          </button>
        </div>

        {/* Section: This device */}
        <SectionCard
          icon={String.fromCodePoint(0x1F5A5)}
          title={t('shareHub.localTitle')}
          description={t('shareHub.localDesc')}
        >
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onOpenLocalTV}
                className="min-h-11 flex-1 text-sm px-3 py-2 rounded-lg btn-accent-gradient text-white font-medium transition-all active:scale-[0.97]"
              >
                {t(localTVActive ? 'shareHub.closeSecondWindow' : 'shareHub.openSecondWindow')}
              </button>
              <button
                onClick={onToggleFullscreen}
                className="min-h-11 flex-1 text-sm px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors active:scale-[0.97]"
              >
                {t('shareHub.fullscreen')}
              </button>
            </div>
            {localTVActive && (
              <StatusDot connected label={t('shareHub.localActive')} />
            )}
          </div>
        </SectionCard>

        <p
          className="flex items-start gap-2 rounded-lg border border-amber-300 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
          data-testid="sharehub-audio-hint"
        >
          <span aria-hidden="true">🔊</span>
          <span>{t('shareHub.audioHint')}</span>
        </p>

        <OnlinePairing
          status={status}
          onStart={onStart}
          onStop={() => {
            setShowDisplayQR(false);
            setShowRemoteQR(false);
            onStop();
          }}
        />

        {(status === 'ready' || status === 'connected') && sessionId && access && (
          <>
            <RemoteAccessPanel peerId={sessionId} access={access} />
            <div className="text-center py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                {t('shareHub.sessionId')}
              </p>
              <p className="text-xl font-mono font-bold tracking-widest break-all text-gray-900 dark:text-white select-all">
                {sessionId}
              </p>
            </div>

            {/* Section: Display on another device */}
            <SectionCard
              icon={String.fromCodePoint(0x1F4FA)}
              title={t('shareHub.displayTitle')}
              description={t('shareHub.displayDesc')}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowDisplayQR((v) => !v)}
                    className="min-h-11 flex-1 text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors"
                  >
                    {showDisplayQR
                      ? t('shareHub.hideQR')
                      : t('shareHub.showQR')}
                  </button>
                  <button
                    onClick={() => copyToClipboard(displayUrl, 'display')}
                    className="min-h-11 text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors min-w-[80px]"
                  >
                    {copiedDisplay ? String.fromCodePoint(0x2713) : t('shareHub.copyLink')}
                  </button>
                </div>

                {showDisplayQR && (
                  <div className="flex justify-center">
                    <div className="p-3 bg-white dark:bg-gray-800 rounded-xl">
                      <QRCodeSVG
                        value={displayUrl}
                        title={t('shareHub.displayTitle')}
                        className="max-w-full h-auto"
                        size={200}
                        fgColor={qrFg}
                        bgColor={qrBg}
                        level="M"
                      />
                    </div>
                  </div>
                )}

                {isPresentationApiAvailable() && sessionId && (
                  <button
                    onClick={() => startPresentation(sessionId, access.invitations.display)}
                    className="min-h-11 w-full text-sm px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors active:scale-[0.97] flex items-center justify-center gap-2"
                  >
                    <span>{String.fromCodePoint(0x1F5A5)}</span>
                    <span>{t('shareHub.presentationApi')}</span>
                  </button>
                )}

                <StatusDot
                  connected={displayCount > 0}
                  label={
                    displayCount > 0
                      ? t('shareHub.displaysConnected', { n: displayCount })
                      : t('shareHub.displayNotConnected')
                  }
                />
              </div>
            </SectionCard>

            {/* Section: Remote control */}
            <SectionCard
              icon={String.fromCodePoint(0x1F4F1)}
              title={t('shareHub.remoteTitle')}
              description={t('shareHub.remoteDesc')}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowRemoteQR((v) => !v)}
                    className="min-h-11 flex-1 text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors"
                  >
                    {showRemoteQR
                      ? t('shareHub.hideQR')
                      : t('shareHub.showQR')}
                  </button>
                  <button
                    onClick={() => copyToClipboard(remoteUrl, 'remote')}
                    className="min-h-11 text-sm px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors min-w-[80px]"
                  >
                    {copiedRemote ? String.fromCodePoint(0x2713) : t('shareHub.copyLink')}
                  </button>
                </div>

                {showRemoteQR && (
                  <div className="flex justify-center">
                    <div className="p-3 bg-white dark:bg-gray-800 rounded-xl">
                      <QRCodeSVG
                        value={remoteUrl}
                        title={t('shareHub.remoteTitle')}
                        className="max-w-full h-auto"
                        size={200}
                        fgColor={qrFg}
                        bgColor={qrBg}
                        level="M"
                      />
                    </div>
                  </div>
                )}

                <StatusDot
                  connected={controllerCount > 0}
                  label={
                    controllerCount > 1
                      ? (t as (key: string, params?: Record<string, string | number>) => string)('remote.controllersConnected', { n: controllerCount })
                      : controllerCount === 1
                        ? t('shareHub.remoteConnected')
                        : t('shareHub.remoteNotConnected')
                  }
                />

                <div className="pt-2 border-t border-gray-200 dark:border-gray-700/40">
                  <p className="text-xs text-gray-600 dark:text-gray-300">{t('remote.cashierHint')}</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(cashierUrl).catch(() => showToast(t('clipboard.copyFailed'))); }}
                    className="min-h-11 text-sm px-3 mt-2 rounded-lg border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300"
                  >
                    {t('shareHub.copyLink')} ({t('remote.roleCashier')})
                  </button>
                </div>

                {/* Viewer link */}
                <div className="pt-2 border-t border-gray-200 dark:border-gray-700/40">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">{t('remote.viewerLink')}</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(viewerUrl).catch(() => { showToast(t('clipboard.copyFailed')); }); }}
                    className="min-h-11 text-xs px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-colors"
                  >
                    {t('shareHub.copyLink')} ({t('remote.roleViewer')})
                  </button>
                </div>
              </div>
            </SectionCard>
          </>
        )}

        {/* Section: Cable & Wireless */}
        <SectionCard
          icon={String.fromCodePoint(0x1F4E1)}
          title={t('shareHub.cableTitle')}
          description={t('shareHub.cableDesc')}
        >
          <PlatformGuides />
        </SectionCard>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Platform-aware wireless guides
// ---------------------------------------------------------------------------

const PlatformGuides = memo(function PlatformGuides() {
  const { t } = useTranslation();
  const platform = useMemo(() => detectPlatform(), []);
  const desktopOS = useMemo(() => detectDesktopOS(), []);

  const guides = [];
  if (platform === 'ios') {
    guides.push({
      id: 'airplay', title: t('shareHub.guide.airplay.title'),
      steps: [t('shareHub.guide.airplay.step1'), t('shareHub.guide.airplay.step2'), t('shareHub.guide.airplay.step3')],
    });
  } else if (platform === 'android') {
    guides.push({
      id: 'chromecast', title: t('shareHub.guide.chromecast.title'),
      steps: [t('shareHub.guide.chromecast.step1'), t('shareHub.guide.chromecast.step2'), t('shareHub.guide.chromecast.step3')],
    });
  } else {
    if (desktopOS === 'macos') {
      guides.push({
        id: 'airplay', title: t('shareHub.guide.airplay.title'),
        steps: [t('shareHub.guide.airplayMac.step1'), t('shareHub.guide.airplayMac.step2'), t('shareHub.guide.airplayMac.step3')],
      });
    }
    guides.push({
      id: 'chromecast', title: t('shareHub.guide.chromecastDesktop.title'),
      steps: [t('shareHub.guide.chromecastDesktop.step1'), t('shareHub.guide.chromecastDesktop.step2'), t('shareHub.guide.chromecastDesktop.step3')],
    });
  }
  guides.push({
    id: 'hdmi', title: 'HDMI / ' + t('shareHub.cable'),
    steps: platform === 'desktop'
      ? [t('shareHub.guide.hdmi.step1'), t('shareHub.guide.hdmi.step2'), t('shareHub.guide.hdmi.step3')]
      : [t('shareHub.guide.hdmiMobile.step1'), t('shareHub.guide.hdmiMobile.step2'), t('shareHub.guide.hdmiMobile.step3')],
  });

  return (
    <div className="space-y-1">
      {guides.map((g, index) => (
        <details key={g.id} className="group" open={index === 0}>
          <summary className="min-h-11 cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300 py-3 hover:text-gray-900 dark:hover:text-white transition-colors">
            {g.title}
          </summary>
          <ol className="text-sm text-gray-600 dark:text-gray-300 pl-2 pb-2 space-y-2 list-decimal list-inside">
            {g.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
});

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SectionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700/40 bg-gray-50/80 dark:bg-gray-800/40 p-4 space-y-2">
      <div className="flex items-start gap-2">
        <span className="text-lg leading-none">{icon}</span>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h4>
          <p className="text-xs text-gray-600 dark:text-gray-400">{description}</p>
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}

function StatusDot({ connected, label }: { connected: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-2 h-2 rounded-full ${connected ? 'animate-pulse' : ''}`}
        style={{
          backgroundColor: connected ? 'var(--accent-500)' : '#9ca3af',
        }}
      />
      <span
        className="text-xs font-medium"
        style={{
          color: connected ? 'var(--accent-500)' : undefined,
        }}
      >
        <span className={connected ? '' : 'text-gray-500 dark:text-gray-400'}>{label}</span>
      </span>
    </div>
  );
}

export const ShareHub = memo(ShareHubInner);
