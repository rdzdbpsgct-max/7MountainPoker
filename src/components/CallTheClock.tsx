import { useState, useEffect, useEffectEvent, useRef } from 'react';
import { isCategoryEnabled } from '../domain/audioCategories';
import { playBeep } from '../domain/sounds';
import { announceCallTheClock, announceCallTheClockExpired, announceCallTheClockCountdown } from '../domain/speech';
import { useTranslation } from '../i18n';
import { GAME_SHORTCUTS } from '../hooks/useKeyboardShortcuts';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface Props {
  durationSeconds: number;
  endsAt?: number | undefined;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  keyboardShortcutsEnabled?: boolean | undefined;
  onClose: () => void;
}

export function CallTheClock({ durationSeconds, endsAt, soundEnabled, voiceEnabled, keyboardShortcutsEnabled = true, onClose }: Props) {
  const { t } = useTranslation();
  const dialogRef = useDialogA11y(onClose, { isolate: true });
  const [localEnd] = useState(() => Date.now() + durationSeconds * 1000);
  const deadline = endsAt ?? localEnd;
  const [remaining, setRemaining] = useState(() => Math.max(0, (deadline - Date.now()) / 1000));
  const lastBeepRef = useRef(-1);

  // The host and the displays can mount at different times during one decision.
  useEffect(() => {
    if (voiceEnabled && deadline - Date.now() > (durationSeconds - 1) * 1000) announceCallTheClock(durationSeconds, t);
    const tick = () => setRemaining(Math.max(0, (deadline - Date.now()) / 1000));
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [deadline, durationSeconds, voiceEnabled, t]);

  // Tension beeps + voice countdown in last 10 seconds
  useEffect(() => {
    const secs = Math.ceil(remaining);
    if (isCategoryEnabled('countdown') && secs <= 10 && secs > 0 && secs !== lastBeepRef.current) {
      lastBeepRef.current = secs;
      if (voiceEnabled) {
        announceCallTheClockCountdown(secs);
      } else if (soundEnabled) {
        playBeep(secs <= 3 ? 880 : 660, 80);
      }
    }
  }, [remaining, soundEnabled, voiceEnabled]);

  // Timer renders replace the parent's callback. Keep an existing close timeout alive.
  const close = useEffectEvent(onClose);
  const expired = remaining <= 0;
  useEffect(() => {
    if (!expired) return;
    if (soundEnabled) playBeep(440, 500);
    if (voiceEnabled) announceCallTheClockExpired(t);
    const timeout = setTimeout(() => close(), 1500);
    return () => clearTimeout(timeout);
  }, [expired, soundEnabled, voiceEnabled, t]);

  // Close on C key (Escape handled by useDialogA11y)
  useEffect(() => {
    if (!keyboardShortcutsEnabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== `Key${GAME_SHORTCUTS.clock}` || e.repeat || e.isComposing || e.defaultPrevented ||
          e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || dialogRef.current?.closest('[inert]')) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboardShortcutsEnabled, onClose, dialogRef]);

  const displaySeconds = Math.ceil(remaining);
  const progress = remaining / durationSeconds;
  const isUrgent = displaySeconds <= 10;
  const isExpired = displaySeconds <= 0;

  return (
    <div
      className="dialog-layer fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('callTheClock.title')}
    >
      <div
        className="dialog-card relative w-full max-w-md mx-4 p-8 rounded-2xl bg-gray-900 border border-gray-700/40 shadow-2xl animate-scale-in text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title */}
        <h2 className="text-lg font-bold text-white mb-2 uppercase tracking-wider">
          {t('callTheClock.title')}
        </h2>
        <p className="text-sm text-gray-300 mb-6">{t('callTheClock.subtitle')}</p>

        {/* Large countdown */}
        <div className={`text-8xl font-timer font-bold tabular-nums mb-6 transition-colors ${
          isExpired ? 'text-red-500 animate-countdown-pulse' :
          isUrgent ? 'text-red-400' : 'text-white'
        }`}>
          {isExpired ? t('callTheClock.timeUp') : displaySeconds}
        </div>

        {/* Progress bar */}
        <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden mb-6">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              isUrgent ? 'bg-red-500' : ''
            }`}
            style={{ width: `${Math.max(0, progress * 100)}%`, ...(!isUrgent ? { backgroundColor: 'var(--accent-500)' } : {}) }}
          />
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="min-h-11 px-6 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm font-medium transition-colors"
        >
          {t('callTheClock.dismiss')}
        </button>

        {/* Hint */}
        {keyboardShortcutsEnabled && (
          <p className="text-xs text-gray-300 mt-3">
            <kbd className="px-1.5 py-0.5 bg-gray-800 rounded-md border border-gray-600 text-gray-200">{GAME_SHORTCUTS.clock}</kbd>
            {' '}{t('callTheClock.shortcutHint')}
          </p>
        )}
      </div>
    </div>
  );
}
