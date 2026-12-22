import { useDialogA11y } from '../hooks/useDialogA11y';
import { useEliminationLock } from '../hooks/useEliminationLock';
import { useTranslation } from '../i18n';

interface Props {
  winner: string;
  runnerUp: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function FinalEliminationDialog({ winner, runnerUp, onCancel, onConfirm }: Props) {
  const { t } = useTranslation();
  const dialogRef = useDialogA11y(onCancel, { isolate: true });
  const { locked } = useEliminationLock(true);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 dark:bg-black/70">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="final-elimination-title"
        aria-describedby="final-elimination-message"
        className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-2xl bg-white p-5 space-y-4 shadow-xl dark:bg-gray-900">
        <h2 id="final-elimination-title" className="font-bold text-lg text-gray-900 dark:text-white wrap-anywhere">
          {t('confirm.winner.title', { winner })}
        </h2>
        <p id="final-elimination-message" className="text-sm text-gray-700 dark:text-gray-300 wrap-anywhere">
          {t('confirm.winner.message', { runnerUp })}
        </p>
        <div className="grid gap-2">
          <button type="button" className="desk-btn text-sm" onClick={onCancel}>
            {t('confirm.winner.cancel')}
          </button>
          <button type="button" className="desk-primary text-sm disabled:opacity-50" onClick={onConfirm} disabled={locked}>
            {t('confirm.winner.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
