import { useState } from 'react';
import { useTranslation } from '../i18n';
import { offlineState, probeLocalServices, storageMode } from '../domain/logic';
import { OfflineVoiceButton } from './OfflineVoiceButton';

interface Props {
  disabled: boolean;
}

export function OfflineCheck({ disabled }: Props) {
  const { t, language } = useTranslation();
  const [result, setResult] = useState<{ at: number; checks: Awaited<ReturnType<typeof probeLocalServices>> }>();
  const [running, setRunning] = useState(false);
  const check = async () => {
    setRunning(true);
    setResult(undefined);
    try {
      const checks = await probeLocalServices(language);
      setResult({ at: Date.now(), checks: { ...checks, storage: checks.storage && storageMode() === 'ready' } });
    } finally { setRunning(false); }
  };
  const state = result && offlineState(result.checks);
  return (
    <section className="space-y-2 text-sm text-gray-800 dark:text-gray-100 rounded-xl border border-gray-200 dark:border-gray-700 p-3">
      <h3 className="font-bold">{t('offline.title')}</h3>
      <button className="desk-btn w-full" disabled={disabled || running} data-testid="offline-check" onClick={check}>
        {t(running ? 'offline.running' : 'desk.probe')}
      </button>
      {result && state && <div role="status" className="space-y-2">
        <p data-testid="offline-state" className={'rounded-lg px-3 py-2 font-semibold ' + (state === 'complete'
          ? 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200'
          : state === 'core' ? 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200'
          : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200')}>{t(`offline.${state}`)}</p>
        <ul className="space-y-1">
          {([['app', 'offline.app'], ['storage', 'desk.storage'], ['tv', 'desk.tv'], ['voice', 'desk.voice']] as const).map(([key, label]) => (
            <li key={key} className={result.checks[key] ? '' : 'font-semibold text-amber-900 dark:text-amber-200'}>
              {t(label)} · {t(result.checks[key] ? 'desk.yes' : 'desk.no')}
            </li>
          ))}
        </ul>
        {!result.checks.app && <p>{t('offline.appHint')}</p>}
        {!result.checks.storage && <p>{t('offline.storageHint')}</p>}
        {!result.checks.tv && <p>{t('offline.tvHint')}</p>}
        <p className="text-xs">{t('offline.checked', { time: new Date(result.at).toLocaleTimeString(language), lang: language.toUpperCase() })}</p>
      </div>}
      <OfflineVoiceButton disabled={disabled || running} onStart={() => setResult(undefined)} onComplete={check} />
    </section>
  );
}
