import { useState } from 'react';
import { warmVoiceCache } from '../domain/voiceCache';
import { useTranslation } from '../i18n';

interface Props {
  disabled: boolean;
  onStart: () => void;
  onComplete: () => Promise<void>;
}

export function OfflineVoiceButton({ disabled, onStart, onComplete }: Props) {
  const { t, language } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function download() {
    onStart();
    setBusy(true);
    setStatus(t('voice.loading'));
    try {
      const result = await warmVoiceCache(language, import.meta.env.BASE_URL, (count, total) => {
        if (count % 10 === 0 || count === total) setStatus(t('voice.progress', { count, total }));
      });
      if (!result || result.cached < result.total) setStatus(t('voice.failed'));
    } catch { setStatus(t('voice.failed')); }
    finally { setBusy(false); await onComplete(); }
  }
  return <div className="text-sm text-gray-800 dark:text-gray-100">
    <button className="min-h-11 underline" onClick={download} disabled={busy || disabled} data-testid="offline-voice">
      {t('voice.offline')}
    </button>
    <p role="status">{status}</p>
  </div>;
}
