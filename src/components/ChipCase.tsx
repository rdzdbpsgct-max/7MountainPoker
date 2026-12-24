import { useMemo, useState } from 'react';
import { getCached, printTicket, saveAtomically, setCached } from '../domain/logic';
import { MAX_CASES, MAX_STACK, planCase, validCase, validCaseBook, type ChipStock, type Inventory } from '../domain/chipCase';
import { useTranslation, type TranslationKey } from '../i18n';

interface Props {
  players: number;
  initialStack?: number | undefined;
  onApply: (stack: number, chips: ChipStock[]) => void;
}

const sample: Inventory['chips'] = [
  { value: 25, count: 150, color: '#ffffff' },
  { value: 100, count: 150, color: '#ef4444' },
  { value: 500, count: 100, color: '#3b82f6' },
  { value: 1000, count: 75, color: '#22c55e' },
  { value: 5000, count: 25, color: '#111827' },
];

export function ChipCase({ players, initialStack = 10000, onApply }: Props) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(() => {
    const stored = getCached('chipCases');
    return stored === null ? [] : validCaseBook(stored) ? stored.cases : null;
  });
  const book = saved ?? [];
  const [box, setBox] = useState<Inventory>(() => book[0] ?? { name: t('chipCase.sample'), chips: sample });
  const [count, setCount] = useState<number>();
  const entries = count ?? (players >= 2 ? players : 8);
  const [extra, setExtra] = useState(0);
  const [draftStack, setStack] = useState<number>();
  const stack = draftStack ?? initialStack;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<TranslationKey>();
  const valid = validCase(box);
  const match = book.findIndex(c => c.name.trim().toLowerCase() === box.name.trim().toLowerCase());
  const plan = useMemo(() => planCase(box, entries, extra, stack), [box, entries, extra, stack]);
  const exact = !!plan && plan.value === stack;
  const exchange = plan?.exchange;
  const swap = exchange ? t(exchange.bank >= exchange.needed ? 'chipCase.swap' : 'chipCase.short',
    { from: exchange.from, to: exchange.to, n: exchange.needed, bank: exchange.bank }) : '';
  const summary = t('chipCase.summary', { stack, n: entries, extra });
  const columns = ['chipCase.value', 'chipCase.each', 'chipCase.issued', 'chipCase.reserved', 'chipCase.bank'] as const;

  function edit(next: Inventory) {
    setBox(next);
    setMessage(undefined);
  }
  async function save(remove: boolean) {
    if (saved === null || busy || !valid || (match < 0 && (book.length >= MAX_CASES || remove))) return;
    if (match >= 0 && !window.confirm(t(remove ? 'chipCase.deleteConfirm' : 'chipCase.updateConfirm', { name: box.name }))) return;
    const cases = book.filter((_, i) => i !== match);
    if (!remove) cases.unshift({ ...box, name: box.name.trim() });
    setBusy(true);
    try {
      await saveAtomically(() => setCached('chipCases', { cases }));
      setSaved(cases);
      setMessage(remove ? 'chipCase.deleted' : 'chipCase.saved');
    } catch { setMessage('home.failed'); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 sm:p-5 text-gray-950 dark:text-gray-100 text-sm">
    <h3 className="text-xl font-bold">{t('chipCase.title')}</h3>
    <div className="flex flex-wrap gap-2">
      {book.map(c => <button key={c.name} type="button" className="desk-btn break-all" onClick={() => edit(c)}>{c.name}</button>)}
      <button type="button" className="desk-btn" onClick={() => edit({ name: t('chipCase.sample'), chips: sample })}>{t('chipCase.reset')}</button>
    </div>
    <label className="block">{t('chipCase.name')}
      <input className="desk-field" value={box.name} maxLength={60} onChange={e => edit({ ...box, name: e.target.value })} />
    </label>
    <div className="grid grid-cols-[44px_1fr_1fr_44px] items-center gap-1.5">
      <span className="text-xs">{t('chipCase.color')}</span>
      <span>{t('chipCase.value')}</span><span>{t('chipCase.stock')}</span><span />
      {box.chips.map((c, i) => {
        const change = (patch: Partial<typeof c>) => edit({ ...box, chips: box.chips.map((row, j) => i === j ? { ...row, ...patch } : row) });
        return <div key={i} className="contents">
          <input type="color" aria-label={t('chipCase.color') + ' ' + (i + 1)} className="w-11 h-11" value={c.color} onChange={e => change({ color: e.target.value })} />
          <input className="desk-field" aria-label={t('chipCase.value') + ' ' + (i + 1)} type="number" inputMode="numeric" min={1} max={MAX_STACK} value={c.value || ''} onChange={e => change({ value: Number(e.target.value) })} />
          <input className="desk-field" aria-label={t('chipCase.stock') + ' ' + (i + 1)} type="number" inputMode="numeric" min={0} max={9999} value={c.count} onChange={e => change({ count: Number(e.target.value) })} />
          <button type="button" className="desk-btn" aria-label={t('chipCase.remove', { n: i + 1 })} disabled={box.chips.length === 1}
            onClick={() => edit({ ...box, chips: box.chips.filter((_, j) => i !== j) })}>×</button>
        </div>;
      })}
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="desk-btn" disabled={box.chips.length >= 10}
        onClick={() => edit({ ...box, chips: [...box.chips, { color: '#a855f7', value: 0, count: 50 }] })}>{t('chipCase.add')}</button>
      <button type="button" className="desk-btn" disabled={saved === null || busy || !valid || (match < 0 && book.length >= MAX_CASES)} onClick={() => void save(false)}>{t(match >= 0 ? 'chipCase.update' : 'chipCase.save')}</button>
      {match >= 0 && <button type="button" className="desk-btn" disabled={busy || !valid} onClick={() => void save(true)}>{t('chipCase.delete')}</button>}
    </div>
    {saved === null && <p role="alert">{t('chipCase.corrupt')}</p>}
    {message && <p role="status">{t(message)}</p>}
    {!valid ? <p role="alert">{t('chipCase.invalid')}</p> : <p>{t('chipCase.total', { n: box.chips.reduce((a, c) => a + c.count, 0), saved: book.length })}</p>}
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" onChange={() => setMessage(undefined)}>
      <label>{t('chipCase.players')}<input className="desk-field" type="number" min={2} max={96} inputMode="numeric" value={entries || ''} onChange={e => setCount(Number(e.target.value))} /></label>
      <label>{t('chipCase.extra')}<input className="desk-field" type="number" min={0} max={96} inputMode="numeric" value={extra} onChange={e => setExtra(Number(e.target.value))} /></label>
      <label className="col-span-2 sm:col-span-1">{t('chipCase.stack')}<input className="desk-field" type="number" min={1} max={MAX_STACK} inputMode="numeric" value={stack || ''} onChange={e => setStack(Number(e.target.value))} /></label>
    </div>
    {valid && !plan && <p role="alert">{t('chipCase.range')}</p>}
    {plan && <>
      <p className="font-semibold">{t('chipCase.max', { n: Math.min(96, Math.max(0, plan.maxEntries - extra)), stack })}</p>
      {!exact ? <div className="space-y-2">
        <p role="alert">{t('chipCase.unavailable')}</p>
        {plan.value > 0 && <button type="button" className="desk-btn" onClick={() => setStack(plan.value)}>{t('chipCase.alternative', { stack: plan.value })}</button>}
      </div> : <>
        <p>{summary}</p>
        <div className="divide-y divide-gray-200 dark:divide-gray-700 text-sm">
          {plan.rows.map(r => <div key={r.value} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <strong><span className="mr-2 inline-block size-3.5 rounded-full border border-gray-400" style={{ backgroundColor: r.color }} />{r.value}</strong>
            <strong style={{ color: 'var(--accent-text)' }}>{t('chipCase.person', { n: r.each })}</strong>
            <div className="basis-full text-xs text-gray-600 dark:text-gray-300">{t('chipCase.details', { n: r.issued, reserve: r.reserved, left: r.bank })}</div>
          </div>)}
        </div>
        {swap && <p>{swap}</p>}
        {players >= 2 && entries !== players && <p>{t('chipCase.different', { n: players })}</p>}
        <button type="button" className="desk-primary" disabled={players >= 2 && entries !== players}
          onClick={() => { onApply(stack, box.chips.filter(c => c.count > 0)); setMessage('chipCase.applied'); }}>{t('chipCase.apply', { n: stack })}</button>
        <button type="button" className="desk-btn" onClick={() => {
          if (!printTicket([box.name, summary, '', columns.map(key => t(key)).join(' · '),
            ...plan.rows.map(r => [r.value, r.each, r.issued, r.reserved, r.bank].join(' · ')), swap])) setMessage('chipCase.noPrint');
        }}>{t('chipCase.print')}</button>
      </>}
    </>}
  </section>;
}
