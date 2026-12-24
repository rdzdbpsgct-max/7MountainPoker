import { useEffect, useRef, useState } from 'react';
import { NightShare } from './NightShare';
import { QRCodeSVG } from 'qrcode.react';
import { NIGHT_CAPACITY, NightHost, type NightDevice, type PortalCallbacks, type PortalStatus } from '../domain/nightChannel';
import { hasTable, portalName, type NightPublic, type Role } from '../domain/nightPortal';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useRefSync } from '../hooks/useRefSync';
import { useTranslation } from '../i18n';

interface Props extends PortalCallbacks {
  data: NightPublic;
  onPending?: ((count: number) => void) | undefined;
}

function Device({ device, data, assistant, approve, revoke, decide }: {
  device: NightDevice;
  data: NightPublic;
  assistant: boolean;
  approve: (role: Role) => void;
  revoke: () => void;
  decide: (accept: boolean) => void;
}) {
  const { t } = useTranslation();
  const [selection, setSelection] = useState('guest');
  const { id, role, online, reply } = device;
  const code = id.slice(0, 6);
  const names = new Set([...data.tables.flat(), ...data.scores.map(s => s.name)].filter(portalName));
  const choice: Role = selection.startsWith('member:')
    ? { kind: 'member', name: selection.slice(7) }
    : selection.startsWith('table:') ? { kind: 'table', table: Number(selection.slice(6)) }
      : { kind: selection === 'assistant' ? 'assistant' : 'guest' };
  const valid = choice.kind === 'member' ? names.has(choice.name)
    : choice.kind === 'table' ? hasTable(data, choice.table) : true;
  return <article className="space-y-3 rounded-xl border border-gray-300 p-3 dark:border-gray-700">
    <div className="flex items-center justify-between gap-2">
      <code className="rounded-lg bg-gray-100 p-2 text-lg font-bold tracking-wider dark:bg-gray-800">{code}</code>
      <button type="button" className="desk-btn" onClick={revoke}>{t(role ? 'remote.revoke' : 'nightPortal.decline')}</button>
    </div>
    {!role ? <>
      <p className="text-sm">{t('nightPortal.verify')}</p>
      <label className="block text-sm">{t('nightPortal.role', { code })}
        <select className="desk-field" value={selection} onChange={e => setSelection(e.target.value)}>
          <option value="guest">{t('nightPortal.guest')}</option>
          {assistant && <option value="assistant">{t('nightPortal.assistant')}</option>}
          {names.size > 0 && <optgroup label={t('nightPortal.roleList')}>
            {[...names].map(name => <option key={name} value={'member:' + name}>{t('nightPortal.member', { name })}</option>)}
          </optgroup>}
          {data.playing !== false && data.tables.length > 1 && <optgroup label={t('nightPortal.tables')}>
            {data.tables.map((row, i) => row.length > 1 &&
              <option key={i} value={'table:' + (i + 1)}>{t('nightPortal.table', { n: i + 1 })}</option>)}
          </optgroup>}
        </select>
      </label>
      <button type="button" className="desk-primary" disabled={!valid} onClick={() => approve(choice)}>{t('remote.approve')}</button>
    </> : <p className="wrap-anywhere text-sm font-medium">
      {role.kind === 'member' ? t('nightPortal.member', { name: role.name })
        : role.kind === 'table' ? t('nightPortal.table', { n: role.table })
          : t(role.kind === 'assistant' ? 'nightPortal.assistant' : 'nightPortal.guest')}
      <span className="block text-gray-600 dark:text-gray-300">{t(online ? 'remote.connected' : 'nightPortal.offline')}</span>
    </p>}
    {reply?.status === 'pending' && <section className="space-y-2 border-t border-gray-300 pt-2 dark:border-gray-700">
      <h4 className="font-bold">{t('nightPortal.request')}</h4>
      <p className="font-medium wrap-anywhere"><bdi>{reply.name}</bdi> · {t(`nightPortal.${reply.answer}`)}</p>
      <p className="text-sm">{t('nightPortal.overwrite')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="desk-btn" onClick={() => decide(false)}>{t('nightPortal.decline')}</button>
        <button type="button" className="desk-primary flex-1" onClick={() => decide(true)}>{t('nightPortal.accept')}</button>
      </div>
    </section>}
  </article>;
}

export function NightPortal({ data, onReply, onReady, onControl, onPending }: Props) {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const host = useRef<NightHost | null>(null);
  const actions = useRefSync({ onReply, onReady, onControl, onPending });
  const [status, setStatus] = useState<PortalStatus | null>(null);
  const [access, setAccess] = useState({ plan: false, standings: false });
  const [copied, setCopied] = useState('');
  const pending = status?.devices.filter(d => !d.role || d.reply?.status === 'pending').length ?? 0;
  useEffect(() => { actions.current.onPending?.(pending); }, [actions, pending]);
  useEffect(() => { host.current?.publish(data, access); }, [data, access]);
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    return () => { window.removeEventListener('pagehide', stop); host.current?.destroy(); };
  }, []);

  function stop() {
    host.current?.destroy();
    host.current = null;
    setCopied('');
    setStatus(null);
    setAccess({ plan: false, standings: false });
  }

  function start() {
    stop();
    setStatus({ failed: false, devices: [], link: '' });
    host.current = new NightHost(data, { plan: false, standings: false }, {
      onReply: (name, answer) => actions.current.onReply(name, answer),
      onReady: (table, hand) => actions.current.onReady(table, hand),
      onControl: onControl ? action => actions.current.onControl?.(action) : undefined,
    }, setStatus);
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
    } catch { setCopied('error'); }
  }

  const link = status?.link;
  return <section className="min-w-0 space-y-4 rounded-2xl border border-gray-200 bg-white p-4 text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-50">
    <h3 className="text-xl font-extrabold">{t('nightPortal.title')}</h3>
    <p>{t('nightPortal.scope', { n: NIGHT_CAPACITY })}</p>
    <p className="text-sm text-gray-600 dark:text-gray-300">{t('spectator.network')}</p>
    {!status || status.failed ? <>
      {status?.failed && <p role="alert">{t('remote.error')}</p>}
      <button type="button" className="desk-primary" onClick={start} disabled={!online}>{t('nightPortal.start')}</button>
      {!online && <p role="status">{t('app.offlineNotice')}</p>}
    </> : <>
      {!link && <p role="status">{t('remote.connecting')}</p>}
      <button type="button" className="desk-btn w-full" onClick={stop}>{t('nightPortal.stop')}</button>
      <h4 role="status" className="font-bold">{t('nightPortal.devices', { n: status.devices.length, max: NIGHT_CAPACITY })}</h4>
      {status.devices.length > 0 && <div className="grid gap-3 md:grid-cols-2">
        {status.devices.map(d => <Device key={d.id} device={d} data={data} assistant={!!onControl}
          approve={role => host.current?.approve(d.id, role)} revoke={() => host.current?.revoke(d.id)}
          decide={accept => host.current?.decide(d.id, accept)} />)}
      </div>}
      <fieldset className="min-w-0 space-y-1">
        <legend className="font-bold">{t('nightPortal.share')}</legend>
        {(['plan', 'standings'] as const).map(key =>
          <label key={key} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 shrink-0 accent-(--accent-700)" checked={access[key]}
              onChange={e => setAccess({ ...access, [key]: e.target.checked })} />
            {t(`nightPortal.${key}`)}
          </label>)}
        <p className="text-sm text-gray-600 dark:text-gray-300">{t('nightPortal.privacy')}</p>
      </fieldset>
      {link && <>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="desk-primary flex-1" onClick={() => void copy(link)}>{t('nightPortal.copy')}</button>
          {typeof navigator.share === 'function' && <NightShare text={link} label={t('nightPortal.invite')} />}
        </div>
        {copied === link && <p role="status">{t('log.copied')}</p>}
        {copied === 'error' && <p role="alert">{t('clipboard.copyFailed')}</p>}
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-center">{t('nightPortal.qr')}</summary>
          <QRCodeSVG value={link} title={t('nightPortal.qr')} className="mx-auto h-auto max-w-full rounded-xl" size={244} marginSize={4} level="M" />
          <input readOnly value={link} onFocus={e => e.currentTarget.select()} aria-label={t('nightPortal.qr')} className="desk-field" />
        </details>
        <button type="button" className="desk-btn w-full" onClick={() => { host.current?.rotate(); setCopied(''); }}>{t('nightPortal.rotate')}</button>
        <p className="text-sm text-gray-600 dark:text-gray-300">{t('nightPortal.rotateHint')}</p>
      </>}
    </>}
  </section>;
}
