import { useEffect, useRef, useState } from 'react';
import { finalizeTournament } from '../domain/logic';
import { requestPersistentStorage } from '../domain/dataSafety';
import type { TournamentConfig, TournamentResult } from '../domain/types';
import { useTranslation } from '../i18n';

export function useTournamentFinish(mode: string, tournamentFinished: boolean,
  finishedResult: TournamentResult | null, id: string, config: TournamentConfig) {
  const { t } = useTranslation();
  const savedResult = useRef<typeof finishedResult>(null);
  const [written, setWritten] = useState<typeof finishedResult>(null);
  const [failed, setFailed] = useState<typeof finishedResult>(null);
  const finishPending = mode === 'game' && tournamentFinished && (!finishedResult || finishedResult !== written);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (mode !== 'game' || !tournamentFinished || !finishedResult ||
        finishedResult.id !== id || savedResult.current === finishedResult) return;
    savedResult.current = finishedResult;
    void finalizeTournament(finishedResult, config, n => t('league.editor.gameDayLabel', { n }))
      .then(() => {
        if (savedResult.current === finishedResult) setWritten(finishedResult);
        void requestPersistentStorage();
      })
      .catch(() => {
        if (savedResult.current === finishedResult) setFailed(finishedResult);
      });
  }, [mode, tournamentFinished, finishedResult, id, config, t, attempt]);

  const onRetry = failed && failed === finishedResult ? () => {
    savedResult.current = null;
    setFailed(null);
    setAttempt(n => n + 1);
  } : undefined;
  return { finishPending, onRetry };
}
