import { useState } from 'react';
import type { TournamentResult } from '../domain/types';
import { eveningRecap } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props { result: TournamentResult }

export function EveningRecap({ result }: Props) {
  const { t, language } = useTranslation();
  const [status, setStatus] = useState<'finished.textCopied' | 'clipboard.copyFailed' | 'recap.failed'>();
  const text = eveningRecap(result, language, t);
  async function share() {
    setStatus(undefined);
    try { await navigator.share({ text }); }
    catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setStatus('recap.failed');
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('finished.textCopied');
    } catch { setStatus('clipboard.copyFailed'); }
  }
  return <details data-testid="evening-recap" className="text-left text-sm rounded-xl border border-gray-200 dark:border-gray-700 px-3 text-gray-900 dark:text-gray-100">
    <summary className="cursor-pointer min-h-11 py-3 font-semibold">{t('recap.title')}</summary>
    <p data-testid="recap-text" className="whitespace-pre-line select-text break-words bg-gray-100 dark:bg-gray-800 p-3 rounded-lg">{text}</p>
    <p className="text-xs text-gray-600 dark:text-gray-300 mt-2">{t('recap.hint')}</p>
    <div className="flex flex-wrap gap-2 py-3">
      {typeof navigator.share === 'function' && <button type="button" className="desk-primary" onClick={share}>{t('recap.share')}</button>}
      <button type="button" className="desk-btn" onClick={copy}>{t('recap.copy')}</button>
    </div>
    {status && <p className="pb-2" role="status">{t(status)}</p>}
  </details>;
}
