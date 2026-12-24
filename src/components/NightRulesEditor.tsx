import { defaultNightRules, nightFormats, type NightFormat, type NightPlayer, type NightRules } from '../domain/nightGame';
import { legalName } from '../domain/night';
import { useTranslation } from '../i18n';
import { NumberStepper } from './NumberStepper';

interface Props {
  rules: NightRules;
  players: NightPlayer[];
  onChange: (rules: NightRules) => void;
}

export function NightRulesEditor({ rules, players, onChange }: Props) {
  const { t } = useTranslation();
  const update = (patch: Partial<NightRules>) => onChange({ ...rules, ...patch });
  const mystery = rules.format === 'mystery';
  const knockout = rules.format === 'ko';
  const places = Math.max(rules.places.length, rules.prizes.length);
  const number = (label: string, value: number, set: (n: number) => void, min = 0, max = 10_000) =>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      {label}
      <NumberStepper value={value} min={min} max={max} label={label} onChange={v => set(Math.round(v))} inputClassName="w-16" />
    </div>;
  const chooseFormat = (format: NightFormat) => update({
    format, ko: format === 'ko' ? Math.max(rules.ko, 1) : rules.ko,
  });
  const side = rules.lastLonger;
  const onlyPlaces = !rules.places.some(Boolean) && !rules.ko && !rules.entry && !(rules.champion && rules.championBonus);
  return <section className="space-y-3">
    {!knockout && !mystery && <div className="grid grid-cols-2 gap-2 text-sm">
      <button className="desk-btn" type="button" aria-pressed={onlyPlaces}
        onClick={() => update({ places: [], entry: 0, championBonus: 0, champion: '', ko: 0 })}>
        {t('nightGame.placesOnly')}
      </button>
      <button className="desk-btn" type="button" aria-pressed={!onlyPlaces}
        onClick={() => update({ places: defaultNightRules().places })}>{t('nightGame.standard')}</button>
    </div>}
    <label className="block text-sm font-bold">{t('nightGame.format')}
      <select className="desk-field" value={rules.format} onChange={e => chooseFormat(e.target.value as NightFormat)} data-testid="night-format">
        {nightFormats.map(format => <option key={format} value={format}>{t(`nightGame.${format}`)}</option>)}
      </select>
    </label>
    <p className="text-sm text-gray-600 dark:text-gray-300">{t(`nightGame.${rules.format}Hint`)}</p>
    {rules.format === 'satellite' && number(t('nightGame.seats'), rules.seats, seats => update({ seats }), 1, 95)}
    {(rules.format === 'shootout' || (rules.format !== 'headsUp' && (players.length > 8 || rules.tableSize !== 8))) && number(t('nightGame.tableSize'), rules.tableSize, tableSize => update({ tableSize }), 2, 10)}
    {knockout && number(t('nightGame.knockout'), rules.ko, ko => update({ ko }), 1)}
    {mystery && <details className="rounded-xl border border-gray-200 dark:border-gray-700 px-3">
      <summary className="cursor-pointer min-h-11 py-3 text-sm font-medium">{t('nightGame.mysteryPool')} · {rules.mystery.join(' · ')}</summary>
      <div className="grid gap-2 pb-3">
        {rules.mystery.map((value, i) => <div key={i}>
          {number(t('nightGame.ticket', { n: i + 1 }), value, next => update({
            mystery: rules.mystery.map((v, j) => i === j ? next : v),
          }), 1)}
        </div>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="desk-btn" disabled={rules.mystery.length >= 96}
            onClick={() => update({ mystery: [...rules.mystery, 1] })}>{t('nightGame.addTicket')}</button>
          <button type="button" className="desk-btn" disabled={rules.mystery.length <= 1}
            onClick={() => update({ mystery: rules.mystery.slice(0, -1) })}>{t('nightGame.removeTicket')}</button>
        </div>
      </div>
    </details>}
    <details className="rounded-xl border border-gray-200 dark:border-gray-700 px-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('nightGame.settings')}</summary>
      <div className="grid gap-3 pb-3">
        {number(t('nightGame.entry'), rules.entry, entry => update({ entry }))}
        {!knockout && !mystery && number(t('nightGame.knockout'), rules.ko, ko => update({ ko }))}
        <label>{t('nightGame.champion')}
          <select className="desk-field" value={rules.champion} onChange={e => update({ champion: e.target.value })}>
            <option value="">{t('nightGame.none')}</option>
            {rules.champion && !players.some(p => p.name === rules.champion) && <option disabled>{rules.champion}</option>}
            {players.map((p, i) => <option key={i} value={p.name}>{p.name}</option>)}
          </select>
        </label>
        {rules.champion && number(t('nightGame.championBonus'), rules.championBonus, championBonus => update({ championBonus }))}
        <p className="font-semibold">{t('nightGame.scale')}</p>
        {Array.from({ length: places }, (_, i) => <div className="grid gap-1 border-t border-gray-200 pt-2 dark:border-gray-700 sm:grid-cols-2 sm:items-end sm:gap-3" key={i}>
          {number(t('nightGame.rankPoints', { n: i + 1 }), rules.places[i] ?? 0, next => update({
            places: Array.from({ length: places }, (_, j) => i === j ? next : (rules.places[j] ?? 0)),
          }))}
          <input className="desk-field" maxLength={80} aria-label={t('nightGame.award', { n: i + 1 })}
            placeholder={t('nightGame.award', { n: i + 1 })} value={rules.prizes[i] ?? ''}
            onChange={e => legalName(e.target.value,80) && update({ prizes: Array.from({ length: places },
              (_, j) => i === j ? e.target.value : (rules.prizes[j] ?? '')) })} />
        </div>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="desk-btn" disabled={places >= 96}
            onClick={() => update({ places: Array.from({ length: places + 1 }, (_, j) => rules.places[j] ?? 0) })}>
            {t('nightGame.addPlace')}
          </button>
          <button type="button" className="desk-btn" disabled={places === 0}
            onClick={() => update({ places: rules.places.slice(0, places - 1), prizes: rules.prizes.slice(0, places - 1) })}>
            {t('nightGame.removePlace')}
          </button>
        </div>
      </div>
    </details>
    <details className="rounded-xl border border-gray-200 dark:border-gray-700 px-3 text-sm">
      <summary className="min-h-11 py-3 cursor-pointer font-semibold">{t('nightGame.side')} · {side.length}</summary>
      <p className="text-gray-600 dark:text-gray-300">{t('nightGame.sideHint')}</p>
      <div className="my-2 grid gap-1 sm:grid-cols-2">
        {players.map((p, i) => <label key={i} className="flex gap-2 items-center min-h-11">
          <input className="size-5 shrink-0" type="checkbox" checked={side.includes(p.name)} onChange={e => update({
            lastLonger: e.target.checked ? [...side, p.name] : side.filter(n => n !== p.name),
          })} /><span className="break-all">{p.name}</span>
        </label>)}
      </div>
      <button type="button" className="desk-btn mb-2" onClick={() => update({ lastLonger: [] })}>{t('nightGame.clear')}</button>
    </details>
  </section>;
}
