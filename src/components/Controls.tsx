import { memo } from 'react';
import type { TimerState } from '../domain/types';
import { GAME_SHORTCUTS } from '../hooks/useKeyboardShortcuts';
import { useTranslation } from '../i18n';
import { AppIcon } from './AppIcon';

interface Props {
  shortcutsEnabled?: boolean | undefined;
  timerState: TimerState;
  onToggleStartPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  isBreak?: boolean | undefined;
  onSkipBreak?: (() => void) | undefined;
  onExtendBreak?: ((seconds: number) => void) | undefined;
  detailsHidden?: boolean | undefined;
  onToggleDetails?: (() => void) | undefined;
  lastHandActive?: boolean | undefined;
  onLastHand?: (() => void) | undefined;
  handBlocked?: boolean | undefined;
  handForHandActive?: boolean | undefined;
  onHandForHand?: (() => void) | undefined;
  onNextHand?: (() => void) | undefined;
  showHandForHand?: boolean | undefined;
  callTheClockSeconds?: number | undefined;
  onCallTheClock?: (() => void) | undefined;
  canUndo?: boolean | undefined;
  canRedo?: boolean | undefined;
  onUndo?: (() => void) | undefined;
  onRedo?: (() => void) | undefined;
  undoLabel?: string | null | undefined;
  redoLabel?: string | null | undefined;
  /** Fine time correction in seconds (−60 / +60). */
  onAdjustTime?: ((deltaSeconds: number) => void) | undefined;
}

const levelButton = 'inline-flex items-center justify-center gap-1 min-h-12 min-w-12 px-3 sm:px-5 rounded-xl font-semibold text-sm bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 text-gray-950 dark:text-gray-50 transition-colors active:scale-[0.97]';

export const Controls = memo(function Controls({
  timerState,
  shortcutsEnabled = true,
  onToggleStartPause,
  onNext,
  onPrevious,
  isBreak,
  onSkipBreak,
  onExtendBreak,
  detailsHidden,
  onToggleDetails,
  lastHandActive,
  onLastHand,
  handBlocked,
  handForHandActive,
  onHandForHand,
  onNextHand,
  showHandForHand,
  callTheClockSeconds,
  onCallTheClock,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  undoLabel,
  redoLabel,
  onAdjustTime,
}: Props) {
  const { t } = useTranslation();
  const isRunning = timerState.status === 'running';
  const isStopped = timerState.status === 'stopped';
  const atEnd = isStopped && timerState.remainingSeconds <= 0;
  const playLabel = isRunning ? t('controls.pause') : atEnd ? t('controls.end') : t('controls.start');

  return (
    <div className="game-transport flex flex-col items-center gap-3 sm:gap-4 max-w-full">
      {/* Row 1: Main transport controls */}
      <div className="flex items-center justify-center gap-2 sm:gap-3 max-w-full">
        <button
          onClick={onPrevious}
          className={levelButton}
          title={shortcutsEnabled ? t('controls.previousTooltip', { key: GAME_SHORTCUTS.previous }) : undefined}
          aria-keyshortcuts={shortcutsEnabled ? GAME_SHORTCUTS.previous : undefined}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5 rotate-180">
            <path d="M4 5v14l11-7zM16 5h3v14h-3z" />
          </svg>
          <span className="max-[380px]:sr-only">{t('controls.previous')}</span>
        </button>

        <button
          disabled={handBlocked && !isRunning}
          onClick={onToggleStartPause}
          className="btn-primary inline-flex items-center justify-center gap-2 min-h-12 min-w-32 sm:min-w-40 px-4 py-2 rounded-xl text-lg font-bold transition-colors active:scale-[0.97] disabled:opacity-50"
          title={shortcutsEnabled ? t('controls.startPauseTooltip') : undefined}
          aria-keyshortcuts={shortcutsEnabled ? GAME_SHORTCUTS.startPause : undefined}
          aria-label={playLabel}
          aria-pressed={isRunning}
          data-testid="play-pause"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5">
            <path d={isRunning ? 'M5 4h5v16H5zm9 0h5v16h-5z' : atEnd ? 'M5 5h14v14H5z' : 'M6 3v18l15-9z'} />
          </svg>
          {playLabel}
        </button>

        <button
          onClick={onNext}
          className={levelButton}
          title={shortcutsEnabled ? t('controls.nextTooltip', { key: GAME_SHORTCUTS.next }) : undefined}
          aria-keyshortcuts={shortcutsEnabled ? GAME_SHORTCUTS.next : undefined}
        >
          <span className="max-[380px]:sr-only">{t('controls.next')}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5">
            <path d="M4 5v14l11-7zM16 5h3v14h-3z" />
          </svg>
        </button>
      </div>

      {/* Row 2: Contextual — break controls or H4H next hand */}
      {isBreak && (onSkipBreak || onExtendBreak) && (
        <div className="flex flex-wrap justify-center items-center gap-2">
          {onSkipBreak && (
            <button
              onClick={onSkipBreak}
              className="min-h-11 px-5 py-2 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm bg-amber-700 hover:bg-amber-800 dark:hover:bg-amber-600 text-white border-amber-500 dark:border-amber-600 shadow-amber-300/30 dark:shadow-amber-900/30"
              title={t('controls.skipBreak')}
            >
              {t('controls.skipBreak')}
            </button>
          )}
          {onExtendBreak && (
            <>
              <button
                onClick={() => onExtendBreak(120)}
                className="min-h-11 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40 shadow-gray-200/30 dark:shadow-black/15"
                title={t('controls.extendBreak2')}
              >
                {t('controls.extendBreak2')}
              </button>
              <button
                onClick={() => onExtendBreak(300)}
                className="min-h-11 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40 shadow-gray-200/30 dark:shadow-black/15"
                title={t('controls.extendBreak5')}
              >
                {t('controls.extendBreak5')}
              </button>
            </>
          )}
        </div>
      )}
      {handForHandActive && onNextHand && timerState.status !== 'running' && (
        <button
          disabled={handBlocked}
          onClick={onNextHand}
          className="btn-primary min-h-12 px-4 sm:px-8 py-3 rounded-xl text-lg font-bold transition-colors active:scale-[0.97] disabled:opacity-50"
          title={t('controls.nextHandTooltip')}
        >
          {t('controls.nextHand')}
        </button>
      )}

      {/* Row 3: Action icon buttons */}
      <div className="flex items-center justify-center gap-1.5 flex-wrap max-[375px]:gap-0.5 max-[375px]:[&>button]:px-1.5">
        {onAdjustTime && !isStopped && (
          <>
            <button
              type="button"
              onClick={() => onAdjustTime(-60)}
              data-testid="time-minus"
              className="min-w-11 h-11 px-3 rounded-lg text-sm font-semibold tabular-nums transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40"
              title={t('controls.minusMinute')}
              aria-label={`−1′ ${t('controls.minusMinute')}`}
            >
              −1′
            </button>
            <button
              type="button"
              onClick={() => onAdjustTime(60)}
              data-testid="time-plus"
              className="min-w-11 h-11 px-3 rounded-lg text-sm font-semibold tabular-nums transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40"
              title={t('controls.plusMinute')}
              aria-label={`+1′ ${t('controls.plusMinute')}`}
            >
              +1′
            </button>
          </>
        )}
        {onUndo && (
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className={`min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation ${
              canUndo
                ? 'bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40'
                : 'bg-gray-100 dark:bg-gray-800/40 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700/30 cursor-not-allowed'
            }`}
            title={`${t('undo.undo')}${undoLabel ? ` (${undoLabel})` : ''}`}
            aria-label={t('undo.undo')}
          >
            <svg className="size-4" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2" />
            </svg>
          </button>
        )}
        {onRedo && (
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className={`min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation ${
              canRedo
                ? 'bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40'
                : 'bg-gray-100 dark:bg-gray-800/40 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700/30 cursor-not-allowed'
            }`}
            title={`${t('undo.redo')}${redoLabel ? ` (${redoLabel})` : ''}`}
            aria-label={t('undo.redo')}
          >
            <svg className="size-4" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l6 6-6 6m5-6H10a6 6 0 0 0-6 6v2" />
            </svg>
          </button>
        )}
        {onLastHand && (
          <button
            onClick={onLastHand}
            className={`min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation ${
              lastHandActive
                ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-600/40'
                : 'bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40'
            }`}
            title={t('controls.lastHand')}
            aria-label={t('controls.lastHand')}
          >
            <svg className="size-4" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 3l-3-5c-1-2 1-3 2-2l2 2Z" />
            </svg>
          </button>
        )}
        {showHandForHand && onHandForHand && !handForHandActive && (
          <button
            onClick={onHandForHand}
            className="min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation bg-white dark:bg-gray-800/80 hover:bg-red-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40"
            title={t('controls.handForHand')}
            aria-label={`H4H – ${t('controls.handForHand')}`}
          >
            H4H
          </button>
        )}
        {handForHandActive && onHandForHand && (
          <button
            onClick={onHandForHand}
            className="min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-300 dark:border-red-600/40"
            title={t('controls.handForHand')}
            aria-label={`H4H – ${t('controls.handForHand')}`}
          >
            H4H {'\u2713'}
          </button>
        )}
        {onCallTheClock && callTheClockSeconds != null && (
          <button
            onClick={onCallTheClock}
            className="inline-flex items-center gap-1 min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40"
            title={t('controls.callTheClock')}
            aria-label={`${t('controls.callTheClock')} ${callTheClockSeconds}s`}
          >
            <AppIcon name="clock" size={16} /> {callTheClockSeconds}s
          </button>
        )}
      </div>

      {/* Details toggle — show/hide sidebars */}
      {onToggleDetails && (
        <button
          onClick={onToggleDetails}
          className={`inline-flex items-center gap-1.5 min-h-11 px-4 py-2 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm ${
            detailsHidden
              ? 'bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600/40'
              : 'bg-gray-100 dark:bg-gray-800/40 hover:bg-gray-200 dark:hover:bg-gray-700/60 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700/30'
          }`}
          title={detailsHidden ? t('controls.detailsShow') : t('controls.detailsHide')}
          aria-label={detailsHidden ? t('controls.detailsShow') : t('controls.detailsHide')}
        >
          <svg className="size-4" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 4h18v16H3z" />
            <path d={detailsHidden ? 'M8 4v16m8-16v16' : 'm9 9 6 6m-6 0 6-6'} />
          </svg>
          {detailsHidden ? t('controls.detailsShow') : t('controls.detailsHide')}
        </button>
      )}
    </div>
  );
}, (prev, next) =>
  prev.shortcutsEnabled === next.shortcutsEnabled &&
  prev.onAdjustTime === next.onAdjustTime &&
  prev.timerState.status === next.timerState.status &&
  (prev.timerState.remainingSeconds <= 0) === (next.timerState.remainingSeconds <= 0) &&
  prev.onToggleStartPause === next.onToggleStartPause &&
  prev.onNext === next.onNext &&
  prev.onPrevious === next.onPrevious &&
  prev.isBreak === next.isBreak &&
  prev.onSkipBreak === next.onSkipBreak &&
  prev.onExtendBreak === next.onExtendBreak &&
  prev.detailsHidden === next.detailsHidden &&
  prev.onToggleDetails === next.onToggleDetails &&
  prev.lastHandActive === next.lastHandActive &&
  prev.onLastHand === next.onLastHand &&
  prev.handBlocked === next.handBlocked &&
  prev.handForHandActive === next.handForHandActive &&
  prev.onHandForHand === next.onHandForHand &&
  prev.onNextHand === next.onNextHand &&
  prev.showHandForHand === next.showHandForHand &&
  prev.callTheClockSeconds === next.callTheClockSeconds &&
  prev.onCallTheClock === next.onCallTheClock &&
  prev.canUndo === next.canUndo &&
  prev.canRedo === next.canRedo &&
  prev.onUndo === next.onUndo &&
  prev.onRedo === next.onRedo &&
  prev.undoLabel === next.undoLabel &&
  prev.redoLabel === next.redoLabel
);
