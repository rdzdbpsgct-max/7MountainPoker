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

function NextLevelInfo({ levels, currentLevelIndex, largeDisplay }: { levels: Level[]; currentLevelIndex: number; largeDisplay: boolean }) {
  const { t } = useTranslation();
  const nextIdx = currentLevelIndex + 1;
  const nextLvl = nextIdx < levels.length ? levels[nextIdx] : null;
  if (!nextLvl) return null;
  const nextLabel = getLevelLabel(nextLvl, nextIdx, levels, t);
  return (
    <div className="game-next text-center min-w-0 wrap-anywhere">
      <p className={`text-gray-600 dark:text-gray-400 ${largeDisplay ? 'text-sm' : 'text-xs'} uppercase tracking-wider`}>
        {t('timer.next')} {nextLabel}
      </p>
      {nextLvl.type === 'break' ? (
        <p className={`text-amber-800 dark:text-amber-300 font-medium mt-0.5 ${largeDisplay ? 'text-lg' : 'text-sm'}`}>
          {formatTime(nextLvl.durationSeconds)}
        </p>
      ) : (
        <p className={`text-gray-600 dark:text-gray-400 font-medium mt-0.5 ${largeDisplay ? 'text-lg' : 'text-sm'}`}>
          {getBlindsText(nextLvl, t)} ({formatTime(nextLvl.durationSeconds)})
        </p>
      )}
    </div>
  );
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
    <div className="w-full flex items-center gap-3">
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
            style={isBreak ? undefined : {
              background: 'linear-gradient(to right, var(--accent-600), var(--accent-400))',
              boxShadow: `0 0 8px var(--accent-glow)`,
            }}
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

  const label = srLabel;
  const remaining = timerState.remainingSeconds;
  const isCountdown = countdownEnabled && remaining <= 10 && remaining > 0 && timerState.status === 'running';
  const isBreak = currentLevel.type === 'break';
  const progress = Math.max(0, Math.min(1, 1 - remaining / Math.max(1, currentLevel.durationSeconds)));
  const blindLength = String(currentLevel.smallBlind ?? 0).length + String(currentLevel.bigBlind ?? 0).length + 3;

  return (
    <div className={`game-clock ${largeDisplay ? "game-large" : ""} flex flex-col items-center justify-center gap-2 sm:gap-4 select-none w-full @container`}>
      {/* Progress bar */}
      <div
        className="game-progress w-full max-w-xl h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(Math.min(100, progress * 100))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('timer.progress')}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isBreak ? 'bg-gradient-to-r from-amber-600 to-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.4)]' : ''
          }`}
          style={{
            width: `${Math.min(100, progress * 100)}%`,
            ...(isBreak ? {} : {
              background: 'linear-gradient(to right, var(--accent-600), var(--accent-400))',
              boxShadow: `0 0 8px var(--accent-glow)`,
            }),
          }}
        />
      </div>

      {/* Level info */}
      <div className="game-level text-center max-w-full wrap-anywhere">
        <p
          data-testid="level-label"
          className={`font-bold uppercase tracking-wider ${
            isBreak ? 'text-amber-800 dark:text-amber-300' : ''
          } ${largeDisplay ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'}`}
          style={isBreak ? undefined : { color: 'var(--accent-text)' }}
        >
          {label}
        </p>
        {currentLevel.type === 'level' && (
          <div className={`mt-2 ${largeDisplay ? 'space-y-1' : 'space-y-0.5'}`}>
            <p style={{ '--blind-length': blindLength } as React.CSSProperties} className={`game-blinds text-gray-900 dark:text-white font-bold tabular-nums tracking-wide drop-shadow-[0_0_12px_rgba(255,255,255,0.1)] ${
              largeDisplay ? 'text-[clamp(2rem,14cqw,8rem)] leading-tight' : 'text-[clamp(2rem,10cqw,3.75rem)] leading-tight'
            }`}>
              {currentLevel.smallBlind ?? 0} / {currentLevel.bigBlind ?? 0}
            </p>
            {currentLevel.ante != null && currentLevel.ante > 0 && (
              <p className={`text-gray-600 dark:text-gray-400 font-semibold ${
                largeDisplay ? 'text-lg sm:text-2xl' : 'text-base sm:text-lg'
              }`}>
                {anteMode === 'bigBlindAnte' ? t('timer.bba') : t('timer.ante')} {currentLevel.ante}
              </p>
            )}
          </div>
        )}
        {isBreak && (
          <p className={`text-amber-800 dark:text-amber-300 font-semibold mt-2 ${
            largeDisplay ? 'text-3xl sm:text-5xl' : 'text-xl sm:text-2xl'
          }`}>
            {t('timer.break')}
          </p>
        )}
      </div>

      {/* Next Level info */}
      <NextLevelInfo
        levels={levels}
        currentLevelIndex={timerState.currentLevelIndex}
        largeDisplay={largeDisplay}
      />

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

      {/* Timer */}
      <div
        className={`game-digits font-mono font-bold tabular-nums ${
          largeDisplay ? 'text-[clamp(3rem,20cqw,10rem)] leading-none' : 'text-[clamp(2.5rem,15cqw,6rem)] leading-none'
        } ${
          isCountdown
            ? 'text-red-700 dark:text-red-400 animate-countdown-pulse'
            : timerState.status === 'paused'
            ? 'text-amber-800 dark:text-yellow-400'
            : remaining <= 0
            ? 'text-gray-600 dark:text-gray-400'
            : 'text-gray-900 dark:text-white animate-timer-glow'
        }`}
        aria-label={formatTime(remaining)}
        aria-hidden="true"
      >
        {formatTime(remaining)}
      </div>
      {/* Screen reader: periodic timer announcement (every 15s + countdown) */}
      <div aria-live="polite" role="status" className="sr-only">{srAnnouncement}</div>

      {/* Time-Scrub Controls (hidden in clean view) */}
      {!cleanView && onScrub && (
        <div className="game-scrub flex flex-col items-center gap-2 w-full max-w-xl">
          <button
            aria-expanded={scrubbing}
            onClick={() => setScrubbing((v) => !v)}
            className={`min-h-11 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
              scrubbing
                ? 'bg-amber-700 hover:bg-amber-700 text-white'
                : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400'
            }`}
          >
            {scrubbing ? t('timer.closeSlider') : t('timer.adjustTime')}
          </button>
          {scrubbing && (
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
        </div>
      )}

      {/* Status (hidden in clean view) */}
      {!cleanView && (
        <p className="game-status text-sm text-gray-600 dark:text-gray-400 uppercase tracking-widest">
          {timerState.status === 'running'
            ? t('timer.running')
            : timerState.status === 'paused'
            ? t('timer.paused')
            : remaining <= 0
            ? t('timer.finished')
            : t('timer.stopped')}
        </p>
      )}
    </div>
  );
});
