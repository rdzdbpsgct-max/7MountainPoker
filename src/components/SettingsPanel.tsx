import { SettingsSwitch } from './SettingsSwitch';
import { memo } from 'react';
import { toggleAudio } from '../domain/audioService';
import type { Settings, AccentColor, BackgroundImage } from '../domain/types';
import { resolveDisplayScreens, DEFAULT_ROTATION_INTERVAL } from '../domain/settings';
import { DISPLAY_LAYOUTS, shortcutKeyLabel } from '../domain/logic';
import { GAME_SHORTCUTS } from '../hooks/useKeyboardShortcuts';
import { useTranslation } from '../i18n';
import { NumberStepper } from './NumberStepper';
import { useTheme } from '../theme';
import { CollapsibleSubSection } from './CollapsibleSubSection';
import { SoundTestButton } from './SoundTestButton';
import { BrandingEditor } from './BrandingEditor';

interface Props {
  settings: Settings;
  onChange: (settings: Settings) => void;
  onToggleFullscreen: () => void;
  onShowInstallGuide?: (() => void) | undefined;
  canUseCustomAccent?: boolean | undefined;
  canUseCustomBackground?: boolean | undefined;
  canUseCustomLayout?: boolean | undefined;
  onOpenFeatureGate?: ((feature: string) => void) | undefined;
}

const ACCENT_OPTIONS: { value: AccentColor; color: string }[] = [
  { value: 'emerald', color: '#32daa0' },
  { value: 'blue',    color: '#3b82f6' },
  { value: 'purple',  color: '#8b5cf6' },
  { value: 'red',     color: '#ef4444' },
  { value: 'amber',   color: '#f59e0b' },
  { value: 'cyan',    color: '#06b6d4' },
];

const BG_OPTIONS: { value: BackgroundImage; gradient: string; labelKey: string }[] = [
  { value: 'none',       gradient: 'linear-gradient(135deg, #e5e7eb, #d1d5db)', labelKey: 'settings.bgNone' },
  { value: 'felt-green', gradient: 'radial-gradient(circle, rgba(22,163,74,0.5) 0%, rgba(22,163,74,0.2) 100%)', labelKey: 'settings.bgFeltGreen' },
  { value: 'felt-blue',  gradient: 'radial-gradient(circle, rgba(37,99,235,0.5) 0%, rgba(37,99,235,0.2) 100%)', labelKey: 'settings.bgFeltBlue' },
  { value: 'felt-red',   gradient: 'radial-gradient(circle, rgba(185,28,28,0.5) 0%, rgba(185,28,28,0.2) 100%)', labelKey: 'settings.bgFeltRed' },
  { value: 'casino',     gradient: 'repeating-linear-gradient(45deg, rgba(245,158,11,0.15) 0px, rgba(245,158,11,0.15) 2px, transparent 2px, transparent 6px)', labelKey: 'settings.bgCasino' },
  { value: 'dark-wood',  gradient: 'linear-gradient(180deg, rgba(120,80,40,0.4) 0%, rgba(80,50,20,0.5) 100%)', labelKey: 'settings.bgDarkWood' },
  { value: 'abstract',   gradient: 'linear-gradient(135deg, rgba(139,92,246,0.3), rgba(6,182,212,0.3))', labelKey: 'settings.bgAbstract' },
  { value: 'midnight',   gradient: 'linear-gradient(180deg, rgba(30,58,138,0.5) 0%, rgba(88,28,135,0.4) 100%)', labelKey: 'settings.bgMidnight' },
  { value: 'sunset',     gradient: 'linear-gradient(135deg, rgba(245,158,11,0.4), rgba(239,68,68,0.4))', labelKey: 'settings.bgSunset' },
];

export const SettingsPanel = memo(function SettingsPanel({ settings, onChange, onToggleFullscreen, onShowInstallGuide, canUseCustomAccent = true, canUseCustomBackground = true, canUseCustomLayout = true, onOpenFeatureGate }: Props) {
  const { t, language } = useTranslation();
  const screens = resolveDisplayScreens(settings.displayScreens);
  const lastScreen = screens.filter(screen => screen.enabled).length === 1;
  const { accentColor, setAccentColor, backgroundImage, setBackgroundImage } = useTheme();

  const toggle = (key: keyof Settings) => {
    onChange({ ...settings, [key]: !settings[key] });
  };

  return (
    <div className="space-y-3">
      <h3 className="text-2xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{t('settings.title')}</h3>

      {/* Section 1: Audio Quick-Access (Sound + Volume) */}
      <CollapsibleSubSection title={t('settings.sectionAudio' as Parameters<typeof t>[0])} defaultOpen={true}>
        <div className="space-y-2">
          <SettingsSwitch label={t('settings.sound')} checked={settings.soundEnabled || settings.voiceEnabled} onChange={() => onChange(toggleAudio(settings))} />
          {(settings.soundEnabled || settings.voiceEnabled) && (
            <>
              <div className="flex items-center gap-3 pl-1">
                <span className="text-xs text-gray-600 dark:text-gray-400 w-20 shrink-0">{t('settings.volume')}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.volume}
                  onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })}
                  className="min-w-0 flex-1 h-11 cursor-pointer"
                  style={{ accentColor: 'var(--accent-500)' }}
                  aria-label={t('settings.volume')}
                />
                <span className="text-xs text-gray-600 dark:text-gray-400 tabular-nums w-10 shrink-0 text-right">{settings.volume}%</span>
              </div>
              <SoundTestButton volume={settings.volume} soundEnabled={settings.soundEnabled} voiceEnabled={settings.voiceEnabled} className="pt-1" />
              <div className="space-y-2 pt-2">
                {([
                  ['voice', 'settings.audioVoice'], ['effects', 'settings.audioEffects'],
                  ['countdown', 'settings.audioCountdown'], ['alerts', 'settings.audioAlerts'],
                ] as const).map(([category, key]) => (
                  <SettingsSwitch
                    key={category}
                    label={t(key)}
                    checked={settings.audioCategories?.[category] ?? true}
                    onChange={() => {
                      const current = settings.audioCategories ?? { voice: true, effects: true, countdown: true, alerts: true };
                      onChange({ ...settings, audioCategories: { ...current, [category]: !current[category] } });
                    }}
                  />
                ))}
                {!settings.countdownEnabled && (
                  <p className="text-xs text-gray-600 dark:text-gray-400">{t('settings.audioCountdownHint')}</p>
                )}
              </div>
            </>
          )}
        </div>
      </CollapsibleSubSection>

      {/* Section 2: Timer & Game Flow (default open) */}
      <CollapsibleSubSection title={t('settings.sectionTimer' as Parameters<typeof t>[0])} defaultOpen={true}>
        <div className="space-y-2">
          <SettingsSwitch label={t('settings.autoAdvance')} checked={settings.autoAdvance} onChange={() => toggle('autoAdvance')} />
          <SettingsSwitch label={t('settings.largeDisplay')} checked={settings.largeDisplay} onChange={() => toggle('largeDisplay')} />
          {/* Call the Clock duration — label on own line, stepper below */}
          <div className="space-y-1">
            <span className="text-sm text-gray-700 dark:text-gray-300">{t('settings.callTheClock')}</span>
            <div className="flex items-center gap-1">
              <NumberStepper
                value={settings.callTheClockSeconds}
                onChange={(v) => onChange({ ...settings, callTheClockSeconds: Math.max(10, Math.min(300, Math.round(v))) })}
                min={10}
                max={300}
                step={5}
                inputClassName="w-16"
                label={t('settings.callTheClock')}
              />
              <span className="text-xs text-gray-600 dark:text-gray-400">s</span>
            </div>
          </div>
          <button
            onClick={onToggleFullscreen}
            className="w-full min-h-11 px-3 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors text-left"
          >
            {t('settings.fullscreen')}
          </button>
          {onShowInstallGuide && (
            <button
              onClick={onShowInstallGuide}
              className="w-full min-h-11 px-3 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors text-left flex items-center gap-2"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 3v12m0 0l-4-4m4 4l4-4" />
              </svg>
              {t('settings.installApp' as Parameters<typeof t>[0])}
            </button>
          )}
        </div>
      </CollapsibleSubSection>

      {/* Section 3: Appearance (default open) */}
      <CollapsibleSubSection title={t('settings.sectionAppearance' as Parameters<typeof t>[0])} defaultOpen={true}>
        <div className="space-y-4">
          {/* Accent Color */}
          <div>
            <span className="text-sm text-gray-700 dark:text-gray-300 block mb-1.5">{t('settings.accentColor')}</span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const locked = !canUseCustomAccent && opt.value !== 'emerald';
                return (
                  <button
                    key={opt.value}
                    onClick={() => locked && onOpenFeatureGate ? onOpenFeatureGate('customAccent') : setAccentColor(opt.value)}
                    className={`w-11 h-11 rounded-full transition-all duration-200 relative ${
                      accentColor === opt.value
                        ? 'ring-2 scale-110'
                        : locked ? 'opacity-30 cursor-not-allowed' : 'opacity-60 hover:opacity-100 hover:scale-105'
                    }`}
                    style={{
                      backgroundColor: opt.color,
                      ...(accentColor === opt.value
                        ? { boxShadow: `0 0 0 2px var(--accent-ring), 0 0 8px ${opt.color}40` }
                        : {}),
                    }}
                    title={locked ? 'Premium' : t(`settings.accent.${opt.value}`)}
                    aria-label={t(`settings.accent.${opt.value}`)}
                    aria-pressed={accentColor === opt.value}
                  >
                    {locked && <span className="absolute inset-0 flex items-center justify-center text-xs">&#x1F512;</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Image */}
          <div>
            <span className="text-sm text-gray-700 dark:text-gray-300 block mb-1.5">{t('settings.backgroundImage')}</span>
            <div className="grid grid-cols-3 max-[400px]:grid-cols-2 gap-1.5">
              {BG_OPTIONS.map((opt) => {
                const FREE_BGS = ['none', 'felt-green'];
                const bgLocked = !canUseCustomBackground && !FREE_BGS.includes(opt.value);
                return (
                <button
                  key={opt.value}
                  onClick={() => bgLocked && onOpenFeatureGate ? onOpenFeatureGate('customBackground') : setBackgroundImage(opt.value)}
                  className={`relative w-full aspect-[3/2] rounded-lg overflow-hidden transition-all duration-200 border-2 ${
                    backgroundImage === opt.value
                      ? 'scale-[1.02]'
                      : bgLocked ? 'border-gray-300 dark:border-gray-700/60 opacity-30 cursor-not-allowed' : 'border-gray-300 dark:border-gray-700/60 hover:border-gray-400 dark:hover:border-gray-600 hover:opacity-100'
                  }`}
                  style={{
                    background: opt.gradient,
                    ...(backgroundImage === opt.value
                      ? { borderColor: 'var(--accent-500)', boxShadow: `0 0 0 1px var(--accent-ring)` }
                      : {}),
                  }}
                  title={bgLocked ? 'Premium' : t(opt.labelKey as Parameters<typeof t>[0])}
                  aria-label={t(opt.labelKey as Parameters<typeof t>[0])}
                  aria-pressed={backgroundImage === opt.value}
                >
                  <span className="absolute bottom-0 inset-x-0 text-xs text-center py-0.5 bg-black/70 text-white wrap-anywhere">
                    {bgLocked ? '\u{1F512} ' : ''}{t(opt.labelKey as Parameters<typeof t>[0])}
                  </span>
                </button>
                );
              })}
            </div>
          </div>

        </div>
      </CollapsibleSubSection>

      {/* Section 4: TV / Display (top-level, not nested inside Appearance) */}
      <CollapsibleSubSection title={t('settings.sectionTVDisplay' as Parameters<typeof t>[0])} defaultOpen={false}>
        <div className="space-y-4">
          {/* Display Layout */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('settings.displayLayout' as Parameters<typeof t>[0])}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DISPLAY_LAYOUTS.map((l) => {
                const layoutLocked = !canUseCustomLayout && l.id !== 'standard';
                return (
                <button
                  key={l.id}
                  aria-pressed={(settings.displayLayout ?? 'standard') === l.id}
                  onClick={() => layoutLocked && onOpenFeatureGate ? onOpenFeatureGate('customLayout') : onChange({ ...settings, displayLayout: l.id })}
                  className={`p-2 rounded-lg border text-left text-xs transition-all ${
                    (settings.displayLayout ?? 'standard') === l.id
                      ? 'border-[var(--accent-500)] bg-[color-mix(in_srgb,var(--accent-500)_10%,transparent)]'
                      : layoutLocked ? 'border-gray-300 dark:border-gray-700/60 opacity-40 cursor-not-allowed' : 'border-gray-300 dark:border-gray-700/60 hover:border-gray-400 dark:hover:border-gray-600'
                  }`}
                >
                  <div className="font-medium text-gray-900 dark:text-gray-100">{layoutLocked ? '\u{1F512} ' : ''}{t(l.labelKey as Parameters<typeof t>[0])}</div>
                  <div className="text-gray-600 dark:text-gray-400 mt-0.5">{t(l.descKey as Parameters<typeof t>[0])}</div>
                </button>
                );
              })}
            </div>
          </div>

          {/* Screen toggles */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('display.screenConfig' as Parameters<typeof t>[0])}</span>
            {screens.map(screen => (
              <SettingsSwitch
                key={screen.id}
                label={t(`display.screen.${screen.id}`)}
                checked={screen.enabled}
                disabled={screen.enabled && lastScreen}
                onChange={() => onChange({
                  ...settings,
                  displayScreens: screens.map(s => s.id === screen.id ? { ...s, enabled: !s.enabled } : s),
                })}
              />
            ))}
            {lastScreen && <p role="status" className="text-xs text-gray-600 dark:text-gray-400">{t('settings.lastScreen')}</p>}
          </div>

          {/* Rotation interval */}
          <div className="space-y-1">
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {t('display.rotationInterval' as Parameters<typeof t>[0])}
            </span>
            <div className="flex items-center gap-1">
              <NumberStepper
                value={settings.displayRotationInterval ?? DEFAULT_ROTATION_INTERVAL}
                onChange={(v) => onChange({ ...settings, displayRotationInterval: Math.max(5, Math.min(60, Math.round(v))) })}
                min={5}
                max={60}
                step={5}
                inputClassName="w-16"
                label={t('display.rotationInterval' as Parameters<typeof t>[0])}
              />
              <span className="text-xs text-gray-600 dark:text-gray-400">s</span>
            </div>
          </div>

          {/* Club branding */}
          <div className="pt-3 border-t border-gray-200/60 dark:border-gray-700/30">
            <BrandingEditor
              branding={settings.displayBranding}
              onChange={(displayBranding) => onChange({ ...settings, displayBranding })}
            />
          </div>
        </div>
      </CollapsibleSubSection>

      {/* Keyboard shortcuts reference */}
      <div className="pt-2 border-t border-gray-200/60 dark:border-gray-700/30">
        <h4 className="text-2xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-widest mb-1.5">{t('settings.shortcuts')}</h4>
        <SettingsSwitch
          label={t('settings.keyboardShortcutsEnabled')}
          checked={settings.keyboardShortcutsEnabled !== false}
          onChange={() => onChange({ ...settings, keyboardShortcutsEnabled: settings.keyboardShortcutsEnabled === false })}
        />
        <div className={`mt-2 grid grid-cols-1 min-[440px]:grid-cols-2 gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-gray-400 ${settings.keyboardShortcutsEnabled === false ? 'opacity-50' : ''}`}>
          {([
            [shortcutKeyLabel(GAME_SHORTCUTS.startPause, language), t('settings.shortcutStartPause')],
            [GAME_SHORTCUTS.next, t('settings.shortcutNext')],
            [GAME_SHORTCUTS.previous, t('settings.shortcutPrevious')],
            [GAME_SHORTCUTS.reset, t('settings.shortcutReset')],
            [GAME_SHORTCUTS.clock, t('settings.shortcutClock')],
            [GAME_SHORTCUTS.cleanView, t('settings.shortcutCleanView')],
            [GAME_SHORTCUTS.lastHand, t('controls.lastHand')],
            [GAME_SHORTCUTS.tv, t('header.tv')],
            [GAME_SHORTCUTS.handForHand, t('controls.handForHand')],
          ] as const).map(([key, label]) => (
            <span key={key} className="flex items-center gap-1.5">
              <kbd className="inline-flex items-center justify-center min-w-[1.75rem] px-1.5 py-0.5 bg-white dark:bg-gray-800/60 rounded border border-gray-200/80 dark:border-gray-700/40 text-gray-600 dark:text-gray-400 text-2xs font-mono">{key}</kbd>
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
