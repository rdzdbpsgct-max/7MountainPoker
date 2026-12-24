import { useState } from 'react';
import { useTranslation } from '../i18n';

interface Props { text: string; label: string }

export function NightShare({ text, label }: Props) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState('');
  async function share() {
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(text);
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) window.prompt(label, text);
    }
  }
  return <button type="button" className="desk-btn" onClick={share}>{copied === text ? t('night.copied') : label}</button>;
}
