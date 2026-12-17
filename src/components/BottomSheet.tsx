import { useRef, useCallback, type ReactNode } from 'react';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface Props {
  onClose: () => void;
  /** ARIA label id for the dialog title */
  ariaLabelledBy: string;
  /** Max width for desktop centered modal (default: max-w-2xl) */
  maxWidth?: string;
  children: ReactNode;
}

/**
 * Responsive modal wrapper:
 * - **Mobile (<768px)**: Slide-up bottom sheet, rounded top, swipe-to-dismiss via drag handle
 * - **Desktop (≥768px)**: Traditional centered modal (existing pattern, unchanged)
 *
 * `useDialogA11y` provides focus-trap, Escape-to-close, and auto-focus.
 */
export function BottomSheet({ onClose, ariaLabelledBy, maxWidth = 'max-w-2xl', children }: Props) {
  const dialogRef = useDialogA11y(onClose);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartYRef = useRef<number | null>(null);
  const translateYRef = useRef(0);

  // Swipe-to-dismiss (pointer events on drag handle, mobile only)
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    dragStartYRef.current = e.clientY;
    translateYRef.current = 0;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    translateYRef.current = Math.max(0, dy);
    if (sheetRef.current) sheetRef.current.style.transform = `translateY(${translateYRef.current}px)`;
  }, []);

  const resetDrag = useCallback(() => {
    dragStartYRef.current = null;
    translateYRef.current = 0;
    if (sheetRef.current) sheetRef.current.style.transform = '';
  }, []);

  const handlePointerUp = useCallback(() => {
    const dismiss = dragStartYRef.current !== null && translateYRef.current > 100;
    resetDrag();
    // The parent may decline while a backup is in progress. Never hide a mounted sheet.
    if (dismiss) onClose();
  }, [onClose, resetDrag]);

  const maxWidthClass = maxWidth === 'max-w-md' ? 'md:max-w-md' : 'md:max-w-2xl';

  return (
    <div
      className="dialog-layer sheet-overlay fixed inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center md:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Outer sheet div for swipe tracking (mobile) */}
      <div
        ref={sheetRef}
        className={`bg-white/95 dark:bg-gray-900/95 border border-gray-300 dark:border-gray-700/50 shadow-2xl shadow-gray-300/40 dark:shadow-black/40 sheet-panel flex flex-col w-full min-w-0 rounded-t-2xl animate-[slide-up_0.3s_ease-out] md:rounded-2xl md:animate-scale-in ${maxWidthClass}`}
      >
        {/* Drag handle — mobile only */}
        <div
          className="sheet-handle md:hidden flex shrink-0 min-h-11 items-center justify-center cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={resetDrag}
        >
          <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
        </div>

        {/* Inner dialog div for focus-trap (useDialogA11y) */}
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          className="sheet-content flex flex-col min-h-0 overflow-y-auto overscroll-contain wrap-anywhere"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
