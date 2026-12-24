export interface WhatsNewFeature {
  key: string;
  icon: string;
}

export interface WhatsNewRelease {
  version: string;
  features: WhatsNewFeature[];
}

export const WHATS_NEW: WhatsNewRelease[] = [
  { version: '8.0.1', features: [{ key: 'night.checkNews', icon: '⏱️' }] },
  { version: '8.0.0', features: [{ key: 'night.news', icon: '🏆' }] },
  { version: '7.25.0', features: [{ key: 'brand.news', icon: '⏱' }] },
  { version: '7.24.1', features: [{ key: 'guide.news', icon: '📖' }] },
  { version: '7.24.0', features: [{ key: 'profiles.news', icon: '👥' }] },
  { version: '7.23.0', features: [{ key: 'audit.news', icon: '⏱️' }] },
  { version: '7.22.0', features: [{ key: 'print.news', icon: '🖨️' }] },
  { version: '7.21.0', features: [{ key: 'display.news', icon: '📺' }] },
  { version: '7.20.0', features: [{ key: 'comparison.news', icon: '📊' }] },
  { version: '7.19.0', features: [{ key: 'desk.news', icon: '🧾' }] },
  { version: '7.18.0', features: [{ key: 'start.news', icon: '▶' }] },
  { version: '7.17.0', features: [{ key: 'mobile.news', icon: '📱' }] },
  { version: '7.16.2', features: [{ key: 'stability.news', icon: '💾' }] },
  { version: '7.16.1', features: [{ key: 'quality.news', icon: '📊' }] },
  { version: '7.16.0', features: [{ key: 'transfer.news', icon: '💾' }] },
  { version: '7.15.0', features: [{ key: 'career.news', icon: '🏅' }] },
  { version: '7.14.1', features: [{ key: 'manual.news', icon: '📖' }] },
  { version: '7.14.0', features: [{ key: 'home.news', icon: '⭐' }] },
  { version: '7.13.0', features: [{ key: 'final.news', icon: '🏆' }] },
  {
    version: '7.12.0',
    features: [
      { key: 'desk.newsField', icon: '👥' },
      { key: 'desk.newsRules', icon: '🃏' },
      { key: 'desk.newsRestore', icon: '💾' },
    ],
  },
  {
    version: '7.11.0',
    features: [
      { key: 'desk.newsLedger', icon: '🧾' },
      { key: 'desk.newsDesk', icon: '🪑' },
      { key: 'desk.newsTrial', icon: '💾' },
    ],
  },
  {
    version: '7.10.0',
    features: [
      { key: 'whatsNew.mobile', icon: '📱' },
      { key: 'whatsNew.seating', icon: '🪑' },
      { key: 'whatsNew.local', icon: '📺' },
      { key: 'whatsNew.confirmBackup', icon: '💾' },
    ],
  },
  {
    version: '7.9.0',
    features: [
      { key: 'whatsNew.restore', icon: '💾' },
      { key: 'whatsNew.pairing', icon: '📱' },
      { key: 'whatsNew.ledger', icon: '🧾' },
      { key: 'whatsNew.sharedCopy', icon: '📋' },
    ],
  },
  {
    version: '7.8.0',
    features: [
      { key: 'whatsNew.leanInstall', icon: '🪶' },
      { key: 'whatsNew.a11yLabels', icon: '♿' },
    ],
  },
  {
    version: '7.7.0',
    features: [
      { key: 'whatsNew.leagueDrop', icon: '📉' },
      { key: 'whatsNew.branding', icon: '📺' },
      { key: 'whatsNew.badges', icon: '🏅' },
      { key: 'whatsNew.helpers', icon: '🧰' },
    ],
  },
  {
    version: '7.6.0',
    features: [
      { key: 'whatsNew.settleUp', icon: '💸' },
      { key: 'whatsNew.payments', icon: '💶' },
      { key: 'whatsNew.houseFee', icon: '🏦' },
    ],
  },
  {
    version: '7.5.0',
    features: [
      { key: 'whatsNew.easierSetup', icon: '🧭' },
      { key: 'whatsNew.soundTest', icon: '🔊' },
      { key: 'whatsNew.accessibility', icon: '♿' },
    ],
  },
  {
    version: '7.4.0',
    features: [
      { key: 'whatsNew.dataBackup', icon: '💾' },
      { key: 'whatsNew.resumeClock', icon: '⏱' },
      { key: 'whatsNew.reliability', icon: '🛡️' },
    ],
  },
  {
    version: '7.3.0',
    features: [
      { key: 'whatsNew.liveLeague', icon: '🏆' },
    ],
  },
  {
    version: '6.13.0',
    features: [
      { key: 'whatsNew.undoToast', icon: '↩️' },
      { key: 'whatsNew.updateBanner', icon: '🔄' },
      { key: 'whatsNew.remoteSync', icon: '📱' },
    ],
  },
  {
    version: '6.12.0',
    features: [
      { key: 'whatsNew.gameInfoBar', icon: '📊' },
      { key: 'whatsNew.controlsRedesign', icon: '🎮' },
      { key: 'whatsNew.settingsModal', icon: '⚙️' },
    ],
  },
];

const VERSION_KEY = 'poker-timer-last-version';

/** Numeric semver comparison ("7.10.0" > "7.9.0", unlike string comparison). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function shouldShowWhatsNew(): boolean {
  try {
    const lastSeen = localStorage.getItem(VERSION_KEY);
    if (!lastSeen) {
      markVersionSeen();
      return false;
    }
    return lastSeen !== __APP_VERSION__;
  } catch {
    return false;
  }
}

export function markVersionSeen(): void {
  try {
    localStorage.setItem(VERSION_KEY, __APP_VERSION__);
  } catch { /* ignore */ }
}

export function getUnseenReleases(): WhatsNewRelease[] {
  try {
    const lastSeen = localStorage.getItem(VERSION_KEY) || '0.0.0';
    return WHATS_NEW.filter(r => compareVersions(r.version, lastSeen) > 0).slice(0, 3);
  } catch {
    return [];
  }
}
