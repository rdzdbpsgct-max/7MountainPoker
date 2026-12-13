// Optional offline P-256 licenses. Only the public key belongs in a browser build.
import type { AppTier } from './entitlements';
import { saveEntitlements } from './entitlements';

const LS_KEY = 'poker-timer-license';
const VALID_TIERS: AppTier[] = ['premium', 'pro'];

export interface LicenseInfo {
  tier: AppTier;
  expiresAt: Date | null; // null = never expires
  key: string;
}

/** Parse a license key string into its components. Returns null if format is invalid. */
export function parseLicenseKey(key: string): LicenseInfo | null {
  const trimmed = key.trim().toUpperCase();
  const parts = trimmed.split('-');
  if (parts.length !== 4) return null;
  if (parts[0] !== '7MP') return null;

  const tierStr = parts[1]!.toLowerCase();
  if (!VALID_TIERS.includes(tierStr as AppTier)) return null;
  const tier = tierStr as AppTier;

  const expiryStr = parts[2]!;
  let expiresAt: Date | null = null;
  if (expiryStr !== '0') {
    if (!/^\d{8}$/.test(expiryStr)) return null;
    const year = parseInt(expiryStr.slice(0, 4), 10);
    const month = parseInt(expiryStr.slice(4, 6), 10) - 1;
    const day = parseInt(expiryStr.slice(6, 8), 10);
    expiresAt = new Date(year, month, day, 23, 59, 59);
    if (expiresAt.getFullYear() !== year || expiresAt.getMonth() !== month || expiresAt.getDate() !== day) return null;
  }

  const sig = parts[3]!;
  if (!/^(?:[A-F0-9]{12}|[A-F0-9]{128})$/i.test(sig)) return null;

  return { tier, expiresAt, key: trimmed };
}

/** Check if a license has expired. */
export function isLicenseExpired(info: LicenseInfo): boolean {
  if (!info.expiresAt) return false; // never expires
  return new Date() > info.expiresAt;
}

// Legacy strings can be parsed for migration, but no legacy secret is trusted.
export async function verifyLicenseKey(key: string): Promise<boolean> {
  const info = parseLicenseKey(key);
  const spki = import.meta.env.VITE_LICENSE_PUBLIC_KEY;
  if (!info || !spki) return false;
  const [prefix, tier, expiry, signature] = info.key.split('-');
  if (signature?.length !== 128) return false;
  try {
    const publicKey = await crypto.subtle.importKey('spki',
      Uint8Array.from(atob(spki), c => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const bytes = Uint8Array.from(signature.match(/../g)!, hex => parseInt(hex, 16));
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, bytes,
      new TextEncoder().encode([prefix, tier, expiry].join('-')));
  } catch { return false; }
}

export async function activateLicense(key: string): Promise<{ success: boolean; tier?: AppTier; error?: string }> {
  const info = parseLicenseKey(key);
  if (!info) return { success: false, error: 'invalid' };

  const valid = await verifyLicenseKey(key);
  if (!valid) return { success: false, error: 'invalid' };

  if (isLicenseExpired(info)) return { success: false, error: 'expired' };

  // Persist license key and update entitlements
  try { localStorage.setItem(LS_KEY, info.key); } catch { /* private browsing */ }
  saveEntitlements({ tier: info.tier });
  return { success: true, tier: info.tier };
}

/** Load the stored license key from localStorage. Returns null if none stored. */
export function loadStoredLicense(): string | null {
  try { return localStorage.getItem(LS_KEY); } catch { return null; }
}

/** Load and validate the stored license. Returns the LicenseInfo if valid and not expired. */
export async function loadValidLicense(): Promise<LicenseInfo | null> {
  const key = loadStoredLicense();
  if (!key) return null;
  const info = parseLicenseKey(key);
  if (!info) return null;
  if (isLicenseExpired(info)) return null;
  const valid = await verifyLicenseKey(key);
  if (!valid) return null;
  return info;
}

/** Clear the stored license and reset to default tier. */
export function clearLicense(): void {
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
  saveEntitlements({ tier: readDefaultTierFromEnvInternal() });
}

/** Read default tier from env (avoids circular import with entitlements.ts). */
function readDefaultTierFromEnvInternal(): AppTier {
  const env = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_APP_TIER) || '';
  if (env === 'free' || env === 'premium' || env === 'pro') return env;
  return 'premium';
}
