import { useState, useRef, useCallback, memo } from 'react';
import type { Level, TimerState, ChipConfig, ChipDenomination, AnteMode } from '../domain/types';
import { chipLabel, formatTime, getLevelLabel, getBlindsText } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props {
  timerState: TimerState;
  levels: Level[];
  largeDisplay: boolean;
  countdownEnabled: boolean;
  onScrub?: ((seconds: number) => void) | undefined;
  onScrubEnd?: (() => void) | undefined;
  chipConfig?: ChipConfig | undefined;
  colorUpMap?: Map<number, ChipDenomination[]> | undefined;
  cleanView?: boolean | undefined;
  anteMode?: AnteMode | undefined;
}

function ScrubSlider({
  trackRef,
  progress,
  remaining,
  running,
  duration,
  isBreak,
  onScrub,
  onScrubEnd,
  ariaLabel,
}: {
  trackRef: React.RefObject<HTMLDivElement | null>;
  progress: number;
  remaining: number;
  running: boolean;
  duration: number;
  isBreak: boolean;
  onScrub: (seconds: number) => void;
  onScrubEnd?: (() => void) | undefined;
  ariaLabel: string;
}) {
  const resumeOnRelease = useRef(false);
  const scrubFromEvent = useCallback(
    (e: React.PointerEvent | PointerEvent) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      onScrub(Math.round(duration * (1 - fraction)));
    },
    [trackRef, duration, onScrub],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      resumeOnRelease.current = running;
      trackRef.current?.setPointerCapture(e.pointerId);
      scrubFromEvent(e);
    },
    [trackRef, scrubFromEvent, running],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!trackRef.current?.hasPointerCapture(e.pointerId)) return;
      scrubFromEvent(e);
    },
    [trackRef, scrubFromEvent],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      trackRef.current?.releasePointerCapture(e.pointerId);
      if (resumeOnRelease.current) onScrubEnd?.();
      resumeOnRelease.current = false;
    },
    [trackRef, onScrubEnd],
  );

  const pct = Math.min(100, progress * 100);

  return (
    <div className="game-scrub w-full max-w-xl flex items-center gap-3">
      <span className="text-xs text-gray-600 dark:text-gray-400 w-12 text-right">0:00</span>
      <div
        ref={trackRef}
        className="flex-1 relative cursor-pointer touch-none flex flex-col justify-center min-h-11"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={(event) => {
          const value = Math.max(0, duration - Math.round(remaining));
          const positions: Record<string, number> = {
            ArrowLeft: value - 1, ArrowDown: value - 1, ArrowRight: value + 1, ArrowUp: value + 1,
            PageDown: value - 60, PageUp: value + 60, Home: 0, End: duration,
          };
          const next = positions[event.key];
          if (next === undefined) return;
          event.preventDefault();
          onScrub(Math.max(0, Math.min(duration, duration - next)));
          if (running) onScrubEnd?.();
        }}
        role="slider"
        aria-valuenow={Math.min(duration, Math.max(0, duration - Math.round(remaining)))}
        aria-valuetext={formatTime(remaining)}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-label={ariaLabel}
        tabIndex={0}
      >
        {/* Track */}
        <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${
              isBreak
                ? 'bg-gradient-to-r from-amber-600 to-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.4)]'
                : ''
            }`}
            style={{ width: `${pct}%`, backgroundColor: isBreak ? undefined : 'var(--accent-text)' }}
          />
        </div>
        {/* Thumb — visible dot + invisible ≥44px touch target */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-11 h-11 flex items-center justify-center pointer-events-none"
          style={{ left: `${pct}%` }}
        >
          <div
            className={`w-5 h-5 rounded-full border-2 border-white/30 ${
              isBreak
                ? 'bg-gradient-to-b from-amber-400 to-amber-600 shadow-[0_0_8px_rgba(245,158,11,0.4)]'
                : ''
            }`}
            style={isBreak ? undefined : {
              background: 'linear-gradient(to bottom, var(--accent-400), var(--accent-600))',
              boxShadow: `0 0 8px var(--accent-glow)`,
            }}
          />
        </div>
      </div>
      <span className="text-xs text-gray-600 dark:text-gray-400 w-12">
        {formatTime(duration)}
      </span>
    </div>
  );
}

export const TimerDisplay = memo(function TimerDisplay({ timerState, levels, largeDisplay, countdownEnabled, onScrub, onScrubEnd, chipConfig, colorUpMap, cleanView, anteMode }: Props) {
  const { t, language } = useTranslation();
  const [scrubbing, setScrubbing] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  // Screen reader announcement — changes only on a level change and at the
  // 5-minute and 1-minute marks, so the rest of the page stays usable.
  const displaySeconds = Math.floor(timerState.remainingSeconds);
  const currentLevel = levels[timerState.currentLevelIndex];
  const srLabel = currentLevel ? getLevelLabel(currentLevel, timerState.currentLevelIndex, levels, t) : '';
  const srBlinds = currentLevel?.type === 'level' ? ` — ${currentLevel.smallBlind ?? 0} / ${currentLevel.bigBlind ?? 0}` : '';
  const srMark = displaySeconds <= 60 ? 60 : displaySeconds <= 300 ? 300 : null;
  const srAnnouncement = currentLevel
    ? `${srLabel}${srBlinds}${srMark ? `. ${t('timer.srRemaining', { time: formatTime(srMark) })}` : ''}`
    : '';

  if (!currentLevel) return null;

  const nextIndex = timerState.currentLevelIndex + 1;
  const nextLevel = levels[nextIndex];
  const remaining = timerState.remainingSeconds;
  const isCountdown = countdownEnabled && remaining <= 10 && remaining > 0 && timerState.status === 'running';
  const isBreak = currentLevel.type === 'break';
  const progress = Math.max(0, Math.min(1, 1 - remaining / Math.max(1, currentLevel.durationSeconds)));
  const blinds = `${currentLevel.smallBlind ?? 0} / ${currentLevel.bigBlind ?? 0}`;
  const preview = nextLevel && getBlindsText(nextLevel, t);

  return (
    <div className={`game-clock ${largeDisplay ? 'game-large' : ''} flex flex-col items-center gap-3 sm:gap-5 select-none w-full max-w-3xl @container`}>
      <div className="game-level grid grid-cols-3 items-center w-full">
        {!cleanView && (
          <p className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300">
            <span aria-hidden="true" className={`size-2 rounded-full ${timerState.status === 'running'
              ? 'bg-[var(--accent-text)] shadow-[0_0_10px_var(--accent-glow)]'
              : 'bg-amber-500 dark:bg-amber-300'}`} />
            {timerState.status === 'running'
              ? t('timer.running')
              : timerState.status === 'paused'
              ? t('timer.paused')
              : remaining <= 0
              ? t('timer.finished')
              : t('timer.stopped')}
          </p>
        )}
        <p
          data-testid="level-label"
          className={`col-start-2 text-center font-display font-extrabold uppercase tracking-[0.1em] wrap-anywhere ${isBreak
            ? 'text-amber-800 dark:text-amber-300' : 'text-[var(--accent-text)]'
          } ${largeDisplay ? 'text-base min-[375px]:text-lg sm:text-2xl' : 'text-sm sm:text-lg'}`}
        >
          {srLabel}
        </p>
        {!cleanView && onScrub && (
          <button
            aria-expanded={scrubbing}
            onClick={() => setScrubbing((v) => !v)}
            className={`min-h-11 justify-self-end px-1 sm:px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${scrubbing
              ? 'bg-amber-700 text-white'
              : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
            }`}
          >
            {scrubbing ? t('timer.closeSlider') : t('timer.adjustTime')}
          </button>
        )}
      </div>

      {/* Timer */}
      <div
        data-testid="game-time"
        className={`game-digits font-timer font-bold tracking-[-0.065em] pr-[0.065em] tabular-nums ${
          largeDisplay ? 'text-[clamp(3rem,20cqw,10rem)] leading-none' : 'text-[clamp(2.5rem,15cqw,6rem)] leading-none'
        } ${
          isCountdown
            ? 'text-red-700 dark:text-red-400 animate-countdown-pulse'
            : timerState.status === 'paused'
            ? 'text-amber-800 dark:text-yellow-400'
            : remaining <= 0
            ? 'text-gray-600 dark:text-gray-400'
            : 'text-gray-950 dark:text-gray-50 dark:[text-shadow:0_0_24px_#dcefff1f]'
        }`}
        aria-label={formatTime(remaining)}
        aria-hidden="true"
      >
        {formatTime(remaining)}
      </div>
      {/* Screen reader: level change and time thresholds */}
      <div aria-live="polite" role="status" className="sr-only">{srAnnouncement}</div>

      <div
        className="game-progress w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('timer.progress')}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${isBreak
            ? 'bg-amber-600 dark:bg-amber-300' : 'bg-[var(--accent-text)]'}`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      {!cleanView && onScrub && scrubbing && (
        <ScrubSlider
          trackRef={trackRef}
          progress={progress}
          remaining={remaining}
          running={timerState.status === 'running'}
          duration={currentLevel.durationSeconds}
          isBreak={isBreak}
          onScrub={onScrub}
          onScrubEnd={onScrubEnd}
          ariaLabel={t('timer.adjustTime')}
        />
      )}

      <div className="game-stakes flex w-full text-center wrap-anywhere">
        <div className="flex-1 min-w-0 px-1 @container">
          {isBreak ? (
            <p className="text-amber-800 dark:text-amber-300 text-xl sm:text-3xl font-bold">{t('timer.break')}</p>
          ) : (
            <>
              <p className="text-xs sm:text-base font-medium text-gray-600 dark:text-gray-400">{t('display.col.blinds')}</p>
              <p style={{ '--blind-length': blinds.length } as React.CSSProperties}
                className="game-blinds mt-1 text-gray-950 dark:text-gray-50 font-display font-bold leading-tight tracking-tight tabular-nums">
                {blinds}
              </p>
              {currentLevel.ante != null && currentLevel.ante > 0 && (
                <p className={`text-gray-700 dark:text-gray-300 font-semibold ${largeDisplay ? 'text-base sm:text-xl' : 'text-sm sm:text-base'}`}>
                  {anteMode === 'bigBlindAnte' ? t('timer.bba') : t('timer.ante')} {currentLevel.ante}
                </p>
              )}
            </>
          )}
        </div>
        {nextLevel && (
          <div className="flex-1 min-w-0 px-1 border-l border-gray-300 dark:border-gray-700 @container">
            <p className="text-xs sm:text-base font-medium text-gray-600 dark:text-gray-400">
              {t('timer.next')} {getLevelLabel(nextLevel, nextIndex, levels, t)}
            </p>
            {preview && (
              <p style={{ '--blind-length': preview.length } as React.CSSProperties}
                className="game-next mt-1 font-display font-bold text-gray-700 dark:text-gray-200 leading-tight tracking-tight tabular-nums">
                {preview}
              </p>
            )}
            <p className={nextLevel.type === 'break'
              ? 'mt-1 text-amber-800 dark:text-amber-300 font-bold text-xl sm:text-3xl'
              : 'text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400'}>
              {formatTime(nextLevel.durationSeconds)}
            </p>
          </div>
        )}
      </div>

      {/* Color-Up Banner */}
      {chipConfig?.enabled && chipConfig.colorUpEnabled && (() => {
        const currentColorUp = colorUpMap?.get(timerState.currentLevelIndex);
        if (!currentColorUp || currentColorUp.length === 0) return null;
        return (
          <div className="game-color-up w-full max-w-xl px-4 py-2 bg-amber-50 dark:bg-amber-900/40 border border-amber-400 dark:border-amber-600 rounded-lg text-center">
            <div className="flex items-center justify-center gap-2">
              {currentColorUp.map((d) => (
                <span
                  key={d.id}
                  className="w-5 h-5 rounded-full inline-block border border-amber-400"
                  style={{ backgroundColor: d.color }}
                />
              ))}
              <span className="text-amber-700 dark:text-amber-300 text-sm font-bold">
                {t('colorUp.banner', {
                  chips: currentColorUp.map((d) => chipLabel(d, language)).join(', '),
                })}
              </span>
            </div>
          </div>
        );
      })()}
    </div>
  );
});
