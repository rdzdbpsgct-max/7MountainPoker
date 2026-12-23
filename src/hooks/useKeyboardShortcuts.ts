import { useEffect } from 'react';

export const GAME_SHORTCUTS = {
  startPause: 'Space', next: 'N', previous: 'V', reset: 'R', cleanView: 'F',
  lastHand: 'L', tv: 'T', handForHand: 'H', clock: 'C',
} as const;

interface KeyboardShortcutHandlers {
  mode: 'setup' | 'game' | 'league';
  /** Single-key shortcuts can be turned off (WCAG 2.1.4). Undo/redo with Cmd/Ctrl stay active. */
  enabled?: boolean | undefined;
  onToggleStartPause: () => void;
  onNextLevel: () => void;
  onPreviousLevel: () => void;
  onResetLevel: () => void;
  onToggleCleanView: () => void;
  onLastHand: () => void;
  onToggleTVWindow: () => void;
  onHandForHand: () => void;
  onCallTheClock: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

/** True when a key press belongs to the focused control (buttons, form fields, sliders, …). */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'A') return true;
  const role = target.getAttribute('role');
  return role === 'button' || role === 'slider' || role === 'switch' || role === 'tab' || role === 'checkbox' || role === 'menuitem' || role === 'option' || role === 'spinbutton';
}

/** True when a modal dialog is open — shortcuts must not act on the hidden game behind it. */
function isModalOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}

export function useKeyboardShortcuts({
  mode,
  enabled = true,
  onToggleStartPause,
  onNextLevel,
  onPreviousLevel,
  onResetLevel,
  onToggleCleanView,
  onLastHand,
  onToggleTVWindow,
  onHandForHand,
  onCallTheClock,
  onUndo,
  onRedo,
}: KeyboardShortcutHandlers) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode !== 'game' || e.defaultPrevented || e.isComposing || isModalOpen()) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      // Allow Ctrl/Cmd+Z (undo) and Ctrl/Cmd+Shift+Z (redo)
      if (e.altKey) return;
      if (e.ctrlKey || e.metaKey) {
        // On a German QWERTZ keyboard the Z key reports the physical code KeyY.
        if (e.key ? e.key.toLowerCase() === 'z' : e.code === 'KeyZ') {
          e.preventDefault();
          if (e.repeat) return;
          if (e.shiftKey) {
            onRedo();
          } else {
            onUndo();
          }
        }
        return;
      }

      if (!enabled || e.shiftKey || e.repeat) return;
      // Space/Enter on a focused button must activate that button, not the timer.
      if (isInteractiveTarget(e.target)) return;

      switch (e.code) {
        case GAME_SHORTCUTS.startPause:
          e.preventDefault();
          onToggleStartPause();
          break;
        case `Key${GAME_SHORTCUTS.next}`:
          onNextLevel();
          break;
        case `Key${GAME_SHORTCUTS.previous}`:
          onPreviousLevel();
          break;
        case `Key${GAME_SHORTCUTS.reset}`:
          onResetLevel();
          break;
        case `Key${GAME_SHORTCUTS.cleanView}`:
          onToggleCleanView();
          break;
        case `Key${GAME_SHORTCUTS.lastHand}`:
          onLastHand();
          break;
        case `Key${GAME_SHORTCUTS.tv}`:
          onToggleTVWindow();
          break;
        case `Key${GAME_SHORTCUTS.handForHand}`:
          onHandForHand();
          break;
        case `Key${GAME_SHORTCUTS.clock}`:
          onCallTheClock();
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, enabled, onToggleStartPause, onNextLevel, onPreviousLevel, onResetLevel, onToggleCleanView, onLastHand, onToggleTVWindow, onHandForHand, onCallTheClock, onUndo, onRedo]);
}
