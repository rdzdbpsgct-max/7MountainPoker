import { useId, useMemo, useState } from 'react';
import { previewProfileChange, saveProfileChange, unlinkProfile } from '../domain/logic';
import { usePlayerProfiles } from '../hooks/usePlayerProfiles';
import { useTranslation } from '../i18n';

interface Props {
  onChange: (name: string) => void;
}

export function PlayerIdentities({ onChange }: Props) {
  const { t } = useTranslation();
  const profiles = usePlayerProfiles();
  const groups = useMemo(() => profiles.groups(), [profiles]);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [preview, setPreview] = useState<ReturnType<typeof previewProfileChange>>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!groups.length) return null;

  async function apply(save: () => Promise<void>, name: string) {
    setBusy(true);
    setMessage('');
    try {
      await save();
      setQuery('');
      setSource('');
      setTarget('');
      setPreview(null);
      setMessage(t('identity.saved'));
      onChange(name);
    } catch {
      setPreview(null);
      setMessage(t('identity.failed'));
    } finally { setBusy(false); }
  }

  return (
    <details className="text-sm text-gray-800 dark:text-gray-100 wrap-anywhere rounded-xl border border-gray-200 dark:border-gray-700 px-3">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">
        {t('identity.title')}
        {!!profiles.blocked.size && <span className="block text-amber-800 dark:text-amber-300">{t('identity.blocked')}</span>}
      </summary>
      <fieldset disabled={busy} className="min-w-0 pb-3 space-y-3">
        <p>{t('identity.scope')}</p>
        {!profiles.blocked.size && <>
          <input type="search" className="desk-field" value={query} aria-label={t('identity.search')}
            placeholder={t('identity.search')} onChange={e => {
              setQuery(e.target.value); setSource(''); setTarget(''); setPreview(null); setMessage('');
            }} />
          <label className="block">{t('identity.source')}
            <select className="desk-field" value={source} onChange={e => {
              setSource(e.target.value); setTarget(''); setPreview(null); setMessage('');
            }}>
              <option value="">{t('identity.choose')}</option>
              {groups.filter(g => profiles.matches(g.name, query)).map(g => <option key={g.name}>{g.name}</option>)}
            </select>
          </label>
          {source && <>
            <label className="block">{t('identity.target')}
              <input className="desk-field" list={listId} value={target} maxLength={50}
                onChange={e => { setTarget(e.target.value); setPreview(null); setMessage(''); }} />
              <datalist id={listId}>
                {groups.filter(g => g.name !== source).map(g => <option key={g.name} value={g.name} />)}
              </datalist>
            </label>
            {!preview && <button type="button" className="desk-btn w-full" disabled={!target.trim() || source === target.trim()}
              onClick={() => setPreview(previewProfileChange(source, target))}>{t('identity.preview')}</button>}
          </>}
          {preview && <div role="status" className="rounded-lg bg-gray-50 dark:bg-gray-800 p-3 space-y-2">
            <p className="font-semibold">{preview.sources.join(', ')} → {preview.target}</p>
            <p>{t('identity.counts', { tournaments: preview.tournaments, days: preview.gameDays, corrections: preview.corrections })}</p>
            {preview.conflict
              ? <p className="text-red-700 dark:text-red-300">{t('identity.conflict')}</p>
              : <>
                {preview.merge && <p>{t('identity.verify')}</p>}
                <button type="button" className="desk-primary" onClick={() => apply(() => saveProfileChange(preview), preview.target)}>
                  {t(preview.merge ? 'identity.merge' : 'identity.rename')}
                </button>
              </>}
          </div>}
        </>}
        {message && <p role="status">{message}</p>}
        {!!profiles.aliases.size && <div className="space-y-2">
          <h3 className="font-semibold">{t('identity.links')}</h3>
          {[...profiles.aliases.values()].map(alias => (
            <div key={alias.source} className="flex items-center justify-between flex-wrap gap-2">
              <span>{alias.source} → {alias.target}</span>
              <button type="button" className="desk-btn" aria-label={t('identity.undo') + ' ' + alias.source}
                onClick={() => apply(() => unlinkProfile(alias), alias.source)}>
                {t('identity.undo')}
              </button>
            </div>
          ))}
        </div>}
      </fieldset>
    </details>
  );
}
