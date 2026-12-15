import { memo } from 'react';
import type { TimerState } from '../domain/types';
import { GAME_SHORTCUTS } from '../hooks/useKeyboardShortcuts';
import { useTranslation } from '../i18n';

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
  const playLabel = isRunning ? t('controls.pause') : isStopped && timerState.remainingSeconds <= 0 ? t('controls.end') : t('controls.start');

  return (
    <div className="game-transport flex flex-col items-center gap-3 sm:gap-4 max-w-full">
      {/* Row 1: Main transport controls */}
      <div className="flex items-center justify-center gap-1 sm:gap-3 max-w-full">
        <button
          onClick={onPrevious}
          className="min-h-11 px-2 sm:px-4 py-2 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg text-sm font-medium transition-all duration-200 shadow-md shadow-gray-300/30 dark:shadow-black/20 active:scale-[0.97] active:shadow-sm border border-gray-200 dark:border-gray-600/30"
          title={shortcutsEnabled ? t('controls.previousTooltip', { key: GAME_SHORTCUTS.previous }) : undefined}
          aria-keyshortcuts={shortcutsEnabled ? GAME_SHORTCUTS.previous : undefined}
        >
          {t('controls.previous')}
        </button>

        <button
          disabled={handBlocked && !isRunning}
          onClick={onToggleStartPause}
          className="px-4 sm:px-8 py-3 rounded-xl text-lg font-bold transition-all duration-200 active:scale-[0.97] active:shadow-md text-white shadow-lg"
          style={isRunning
            ? { background: 'linear-gradient(to bottom, #a16207, #854d0e)', boxShadow: '0 10px 15px -3px rgba(113,63,18,0.3)' }
            : { background: `linear-gradient(to bottom, var(--accent-700), var(--accent-800))`, boxShadow: `0 10px 15px -3px var(--accent-900)` }
          }
          title={shortcutsEnabled ? t('controls.startPauseTooltip') : undefined}
          aria-keyshortcuts={shortcutsEnabled ? GAME_SHORTCUTS.startPause : undefined}
          aria-label={playLabel}
          aria-pressed={isRunning}
          data-testid="play-pause"
        >
          {playLabel}
        </button>

        <button
          onClick={onNext}
          className="min-h-11 px-2 sm:px-4 py-2 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg text-sm font-medium transition-all duration-200 shadow-md shadow-gray-300/30 dark:shadow-black/20 active:scale-[0.97] active:shadow-sm border border-gray-200 dark:border-gray-600/30"
          title={shortcutsEnabled ? t('controls.nextTooltip', { key: GAME_SHORTCUTS.next }) : undefined}
          aria-keyshortcuts={shortcutsEnabled ? GAME_SHORTCUTS.next : undefined}
        >
          {t('controls.next')}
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
          className="px-4 sm:px-8 py-3 rounded-xl text-lg font-bold transition-all duration-200 active:scale-[0.97] active:shadow-md text-white shadow-lg"
          style={{ background: `linear-gradient(to bottom, var(--accent-700), var(--accent-800))`, boxShadow: `0 10px 15px -3px var(--accent-900)` }}
          title={t('controls.nextHandTooltip')}
        >
          {t('controls.nextHand')}
        </button>
      )}

      {/* Row 3: Action icon buttons */}
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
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
            {'\u21A9'}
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
            {'\u21AA'}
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
            {'\u270B'}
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
            className="min-w-11 h-11 px-3 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm touch-manipulation bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600/40"
            title={t('controls.callTheClock')}
            aria-label={`${t('controls.callTheClock')} ${callTheClockSeconds}s`}
          >
            {'\u23F1'} {callTheClockSeconds}s
          </button>
        )}
      </div>

      {/* Details toggle — show/hide sidebars */}
      {onToggleDetails && (
        <button
          onClick={onToggleDetails}
          className={`min-h-11 px-4 py-2 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.97] border shadow-sm ${
            detailsHidden
              ? 'bg-white dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600/40'
              : 'bg-gray-100 dark:bg-gray-800/40 hover:bg-gray-200 dark:hover:bg-gray-700/60 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700/30'
          }`}
          title={detailsHidden ? t('controls.detailsShow') : t('controls.detailsHide')}
          aria-label={detailsHidden ? t('controls.detailsShow') : t('controls.detailsHide')}
        >
          {detailsHidden ? '\u2630' : '\u2715'} {detailsHidden ? t('controls.detailsShow') : t('controls.detailsHide')}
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
