// Display branding: club name, tagline, logo and sponsor slide for TV/projector
// screens, plus a tiny pixel shift that protects plasma/OLED panels from burn-in.

import type { DisplayBranding } from './types';

export const BRANDING_TEXT_MAX = 60;
export const BRANDING_SPONSOR_MAX = 200;
/** Max length of the logo data URL (~110 KB of image data) */
export const BRANDING_LOGO_MAX = 150_000;
/** Logos are scaled down to this edge length before storing */
export const BRANDING_LOGO_EDGE = 256;

const LOGO_PREFIX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/\s+/g, ' ').trim().slice(0, max);
  return trimmed.length > 0 ? trimmed : undefined;
}

/** True when the value is a safe, size-limited image data URL. */
export function isValidLogoDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.length <= BRANDING_LOGO_MAX && LOGO_PREFIX.test(value);
}

/**
 * Normalize branding from settings or from a remote display payload.
 * Drops unknown fields, trims texts and rejects anything that is not a small
 * PNG/JPEG/WebP data URL as logo. Returns undefined when nothing is set.
 */
export function sanitizeBranding(raw: unknown): DisplayBranding | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const result: DisplayBranding = {};
  const clubName = cleanText(r.clubName, BRANDING_TEXT_MAX);
  const tagline = cleanText(r.tagline, BRANDING_TEXT_MAX);
  const sponsorText = cleanText(r.sponsorText, BRANDING_SPONSOR_MAX);
  if (clubName) result.clubName = clubName;
  if (tagline) result.tagline = tagline;
  if (sponsorText) result.sponsorText = sponsorText;
  if (isValidLogoDataUrl(r.logoDataUrl)) result.logoDataUrl = r.logoDataUrl;
  if (r.burnInShift === false) result.burnInShift = false;
  return Object.keys(result).length > 0 ? result : undefined;
}

/** Whether the branding warrants its own slide in the TV rotation. */
export function hasSponsorSlide(branding: DisplayBranding | undefined): boolean {
  return !!branding && !!(branding.sponsorText || branding.logoDataUrl);
}

const SHIFT_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [2, 1], [3, -1], [1, -2], [-1, -2], [-3, -1], [-2, 1], [0, 2],
];

/**
 * Pixel offset for burn-in protection. Moves the whole display by a few pixels
 * along a fixed loop, one step per `stepMinutes` (default 2 min).
 */
export function computeBurnInOffset(nowMs: number, stepMinutes = 2): { x: number; y: number } {
  const step = Math.floor(nowMs / (stepMinutes * 60_000));
  const [x, y] = SHIFT_PATTERN[((step % SHIFT_PATTERN.length) + SHIFT_PATTERN.length) % SHIFT_PATTERN.length]!;
  return { x, y };
}
