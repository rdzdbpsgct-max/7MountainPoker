import { useEffect } from 'react';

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

/**
 * Game-mode keyboard shortcuts.
 * Space = play/pause, N = next, V = previous, R = reset,
 * F = clean view, L = last hand, T = TV display, H = hand-for-hand, C = call the clock
 */
/** True when a key press belongs to the focused control (buttons, form fields, sliders, …). */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return true;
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
      if (mode !== 'game') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      // Allow Ctrl/Cmd+Z (undo) and Ctrl/Cmd+Shift+Z (redo)
      if (e.altKey) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.code === 'KeyZ') {
          e.preventDefault();
          if (e.shiftKey) {
            onRedo();
          } else {
            onUndo();
          }
        }
        return;
      }

      if (!enabled || e.shiftKey || e.repeat) return;
      if (isModalOpen()) return;
      // Space/Enter on a focused button must activate that button, not the timer.
      if (isInteractiveTarget(e.target)) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          onToggleStartPause();
          break;
        case 'KeyN':
          onNextLevel();
          break;
        case 'KeyV':
          onPreviousLevel();
          break;
        case 'KeyR':
          onResetLevel();
          break;
        case 'KeyF':
          onToggleCleanView();
          break;
        case 'KeyL':
          onLastHand();
          break;
        case 'KeyT':
          onToggleTVWindow();
          break;
        case 'KeyH':
          onHandForHand();
          break;
        case 'KeyC':
          onCallTheClock();
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, enabled, onToggleStartPause, onNextLevel, onPreviousLevel, onResetLevel, onToggleCleanView, onLastHand, onToggleTVWindow, onHandForHand, onCallTheClock, onUndo, onRedo]);
}
