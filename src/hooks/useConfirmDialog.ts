import { useState, useCallback } from 'react';
import { useDialogA11y } from './useDialogA11y';

export interface ConfirmAction {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/**
 * Manages a confirm-dialog state with auto-focus and Escape-to-close.
 */
export function useConfirmDialog() {
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const dialogRef = useDialogA11y(() => setConfirmAction(null), { open: !!confirmAction });

  const confirm = useCallback(
    (title: string, message: string, confirmLabel: string, onConfirm: () => void) => {
      setConfirmAction({ title, message, confirmLabel, onConfirm });
    },
    [],
  );

  const dismiss = useCallback(() => setConfirmAction(null), []);

  const execute = useCallback(() => {
    if (confirmAction) {
      confirmAction.onConfirm();
      setConfirmAction(null);
    }
  }, [confirmAction]);

  return { confirmAction, dialogRef, confirm, dismiss, execute };
}
