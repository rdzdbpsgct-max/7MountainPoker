import { collection, record, type Row } from './configValidation';
import { BRANDING_SPONSOR_MAX, BRANDING_TEXT_MAX, isValidLogoDataUrl, sanitizeBranding } from './branding';
import { DISPLAY_LAYOUTS } from './displayLayouts';
import type { AlertConfig, DisplayScreenConfig, Settings } from './types';

/** Default TV Display Mode secondary screens (highlights require opt-in). */
export const DEFAULT_DISPLAY_SCREENS: DisplayScreenConfig[] = [
  { id: 'players', enabled: true },
  { id: 'stats', enabled: true },
  { id: 'payout', enabled: true },
  { id: 'schedule', enabled: true },
  { id: 'chips', enabled: true },
  { id: 'seating', enabled: true },
  { id: 'league', enabled: true },
  { id: 'highlights', enabled: false },
];

/** Default rotation interval for TV Display Mode in seconds. */
export const DEFAULT_ROTATION_INTERVAL = 15;

/** Create default application settings (sound, voice, auto-advance all enabled). */
export function defaultSettings(): Settings {
  return {
    soundEnabled: true,
    countdownEnabled: true,
    autoAdvance: true,
    largeDisplay: true,
    voiceEnabled: true,
    volume: 100,
    callTheClockSeconds: 30,
  };
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function validAlert(alert: Row): boolean {
  return typeof alert.enabled === 'boolean' && typeof alert.voice === 'boolean' &&
    typeof alert.text === 'string' && typeof alert.trigger === 'string' &&
    ['level_start', 'break_start', 'time_remaining', 'player_count'].includes(alert.trigger) &&
    typeof alert.sound === 'string' && ['beep', 'chime', 'none'].includes(alert.sound) &&
    (alert.levelIndex === undefined || inRange(alert.levelIndex, 0, 98)) &&
    (alert.secondsBefore === undefined || inRange(alert.secondsBefore, 1, 3600)) &&
    (alert.playerCount === undefined || inRange(alert.playerCount, 1, 999));
}

function validBranding(value: unknown): boolean {
  return record(value) && ['clubName', 'tagline', 'sponsorText'].every(key => {
    const field = value[key];
    return field === undefined || (typeof field === 'string' &&
      field.length <= (key === 'sponsorText' ? BRANDING_SPONSOR_MAX : BRANDING_TEXT_MAX));
  }) && (value.logoDataUrl === undefined || isValidLogoDataUrl(value.logoDataUrl)) &&
    (value.burnInShift === undefined || typeof value.burnInShift === 'boolean');
}

/** A missing screen in an explicit rotation list is off, matching DisplayMode. */
export function resolveDisplayScreens(screens?: DisplayScreenConfig[]): DisplayScreenConfig[] {
  if (!screens) return DEFAULT_DISPLAY_SCREENS;
  const enabled = new Set(screens.filter(screen => screen.enabled).map(screen => screen.id));
  // An explicit empty list must never opt the user back into showing player names.
  if (!enabled.size) enabled.add('schedule');
  return DEFAULT_DISPLAY_SCREENS.map(({ id }) => ({ id, enabled: enabled.has(id) }));
}

/** Restore old partial settings. Reject invalid imports, recover individual local fields. */
export function parseSettings(raw: unknown): Settings;
export function parseSettings(raw: unknown, strict: true): Settings | null;
export function parseSettings(raw: unknown, strict = false): Settings | null {
  const settings = defaultSettings();
  if (!record(raw)) return strict ? null : settings;
  for (const key of ['soundEnabled', 'voiceEnabled', 'countdownEnabled', 'autoAdvance', 'largeDisplay', 'keyboardShortcutsEnabled'] as const) {
    const value = raw[key];
    if (typeof value === 'boolean') settings[key] = value;
    else if (strict && value !== undefined) return null;
  }
  for (const [key, min, max] of [['volume', 0, 100], ['callTheClockSeconds', 10, 300], ['displayRotationInterval', 5, 60]] as const) {
    const value = raw[key];
    if (inRange(value, min, max)) settings[key] = value;
    else if (strict && value !== undefined) return null;
  }
  const { mutedOutput, audioCategories, customAlerts, displayScreens, displayLayout, displayBranding } = raw;
  if (mutedOutput === 'tone' || mutedOutput === 'voice' || mutedOutput === 'both') settings.mutedOutput = mutedOutput;
  else if (strict && mutedOutput !== undefined) return null;
  if (record(audioCategories)) {
    const categories = { voice: true, effects: true, alerts: true, countdown: true };
    for (const key of ['voice', 'effects', 'alerts', 'countdown'] as const) {
      const value = audioCategories[key];
      if (typeof value === 'boolean') categories[key] = value;
      else if (strict && value !== undefined) return null;
    }
    settings.audioCategories = categories;
  } else if (strict && audioCategories !== undefined) return null;
  if (collection(customAlerts, validAlert)) settings.customAlerts = customAlerts as unknown as AlertConfig[];
  else if (strict && customAlerts !== undefined) return null;
  if (collection(displayScreens, row => typeof row.enabled === 'boolean' &&
      DEFAULT_DISPLAY_SCREENS.some(screen => screen.id === row.id))) {
    settings.displayScreens = resolveDisplayScreens(displayScreens as unknown as DisplayScreenConfig[]);
  } else if (displayScreens !== undefined) {
    if (strict) return null;
    settings.displayScreens = resolveDisplayScreens([]);
  }
  const layout = DISPLAY_LAYOUTS.find(layout => layout.id === displayLayout);
  if (layout) settings.displayLayout = layout.id;
  else if (strict && displayLayout !== undefined) return null;
  if (strict && displayBranding !== undefined && !validBranding(displayBranding)) return null;
  const branding = sanitizeBranding(displayBranding);
  if (branding) settings.displayBranding = branding;
  return settings;
}
