import type { FullBackup } from '../domain/cloudExport';
import { createFullBackup, hasAudioFile, codeMatches } from '../domain/logic';
import { summarizeBackup } from '../domain/dataSafety';
import { useTranslation } from '../i18n';

interface Props {
  backup: FullBackup;
  unlink: boolean;
  code: string;
  input: string;
  disabled: boolean;
  onInput: (value: string) => void;
}

export function RestorePreview({ backup, unlink, code, input, disabled, onInput }: Props) {
  const { t, language } = useTranslation();
  const local = createFullBackup(__APP_VERSION__);
  const here = summarizeBackup(local);
  const file = summarizeBackup(backup);
  const missing = Array.isArray(backup.stores.audioMappings)
    ? backup.stores.audioMappings.filter(mapping => !hasAudioFile(mapping.audioFileId)).length : 0;
  const kept = ([['series', 'transfer.series'], ['events', 'transfer.events'], ['audioMappings', 'transfer.mappings']] as const)
    .filter(([key]) => !(key in backup.stores) && !(unlink && key === 'series')).map(([, label]) => t(label));
  return <>
    <h3 id="restore-title" tabIndex={-1} className="font-bold">{t('transfer.preview')}</h3>
    <p className="text-green-800 dark:text-green-300">{t('offline.trialPassed')}</p>
    <p className="break-words">{t('backup.restoreFrom', { date: new Date(backup._exportedAt).toLocaleString(language) })} · {backup._appVersion}</p>
    {code ? <>
      <p>{t('transfer.code')} · <strong className="font-mono" data-testid="import-code">{code}</strong></p>
      <label className="block">{t('transfer.codeInput')}
        <input type="text" autoComplete="off" disabled={disabled} maxLength={24} className="desk-field font-mono"
          data-testid="check-code" value={input} onChange={e => onInput(e.target.value)}
          aria-invalid={!codeMatches(code, input)} />
      </label>
      {input.trim() && (codeMatches(code, input) ? <p role="status">{t('transfer.match')}</p>
        : <p role="alert" className="text-red-700 dark:text-red-300">{t('transfer.wrong')}</p>)}
      <p className="text-xs">{t('transfer.codeHint')}</p>
    </> : <p>{t('transfer.noCode')}</p>}
    <table className="w-full text-right tabular-nums" data-testid="restore-scope">
      <thead><tr>
        <th scope="col" className="text-left">{t('transfer.scope')}</th>
        <th scope="col">{t('transfer.here')}</th>
        <th scope="col">{t('transfer.file')}</th>
      </tr></thead>
      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
        {([['tournaments', 'history'], ['leagues', 'leagues'], ['gameDays', 'days'], ['players', 'players'],
          ['templates', 'templates'], ['series', 'series']] as const).map(([key, label]) => (
          <tr key={key}>
            <th className="py-1 text-left font-normal" scope="row">{t(`transfer.${label}`)}</th>
            <td>{here[key]}</td>
            <td className="font-bold">{key === 'series' && !('series' in backup.stores) ? t('transfer.keep') : file[key]}</td>
          </tr>
        ))}
        <tr><th className="py-1 text-left font-normal" scope="row">{t('transfer.checkpoint')}</th>
          <td>{t(local.stores.checkpoint ? 'transfer.present' : 'transfer.absent')}</td>
          <td className="font-bold">{t(backup.stores.checkpoint ? 'transfer.present' : 'transfer.absent')}</td>
        </tr>
      </tbody>
    </table>
    {missing > 0 && <p>{t('transfer.missing', { n: missing })}</p>}
    {kept.length > 0 && <p>{t('backup.partial', { stores: kept.join(', ') })}</p>}
  </>;
}
