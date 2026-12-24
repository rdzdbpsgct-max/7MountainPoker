import { useState } from 'react';
import { finishNightGame, nightGroups, type NightGameState } from '../domain/nightGame';
import { useTranslation } from '../i18n';
import { NightScores } from './NightScores';

interface Props {
  game: NightGameState;
  onChange: (game: NightGameState) => void;
  onFinish: (game: NightGameState) => void;
}

export function NightCountForm({ game, onChange, onFinish }: Props) {
  const { t, language } = useTranslation();
  const values = game.countDraft ?? nightGroups(game).flat().map(name => ({ name, input: '' }));
  const setValues = (countDraft: typeof values) => onChange({ ...game, countDraft });
  const [tieConfirmed, setTieConfirmed] = useState(false);
  const [review, setReview] = useState(false);
  const total = game.stack * game.players.length;
  const counts = values.map(v => ({ name: v.name, chips: v.input === '' ? -1 : Number(v.input) }));
  const sum = counts.reduce((n, v) => n + Math.max(0, v.chips), 0);
  // Stable sort preserves the explicit tie order.
  const sorted = [...counts].sort((a, b) => b.chips - a.chips);
  const result = finishNightGame(game, sorted);
  const tie = result.finished && sorted.some((row, i) => row.chips === sorted[i - 1]?.chips);
  const valid = result.finished && (!tie || tieConfirmed);
  const move = (from: number, to: number) => {
    const next = sorted.map(row => ({ name: row.name, input: String(row.chips) }));
    [next[from], next[to]] = [next[to]!, next[from]!];
    setValues(next);
    setTieConfirmed(false);
  };
  const change = (index: number, input: string) => {
    if (!/^\d{0,11}$/.test(input)) input = '';
    setValues(values.map((v, i) => i === index ? { ...v, input } : v));
    setTieConfirmed(false);
  };
  if (valid && review) return <div className="space-y-3">
    <NightScores game={result} />
    <button className="desk-btn w-full" type="button" onClick={() => setReview(false)}>{t('nightGame.editCounts')}</button>
    <button className="desk-primary" type="button" onClick={() => onFinish(result)}>{t('nightGame.finish')}</button>
  </div>;
  return <section className="space-y-3">
    <h3 className="font-bold">{t('nightGame.timedFinish')}</h3>
    <p className="text-sm">{t('nightGame.countHint')}</p>
    {values.map(({ name, input }, index) => <label key={name} className="grid items-center grid-cols-2 gap-3">
      <span className="break-words">{name}</span>
      <input type="number" inputMode="numeric" min={0} step={1} max={total} className="desk-field" value={input}
        aria-label={t('nightGame.stack', { name })} onChange={e => change(index, e.target.value)} />
    </label>)}
    <p role="status" className="font-bold tabular-nums">{t('nightGame.sum', {
      n: sum.toLocaleString(language), total: total.toLocaleString(language),
    })}</p>
    {sum <= total && values.filter(v => !v.input).length === 1 && <button className="desk-btn w-full" type="button"
      onClick={() => change(values.findIndex(v => !v.input), String(total - sum))}>{t('nightGame.remaining')}</button>}
    {tie && <div className="space-y-2 rounded-xl border border-amber-500 p-3">
      <p className="text-sm">{t('nightGame.tieHint')}</p>
      {sorted.map(({ name, chips }, i) => {
        const up = sorted[i - 1]?.chips === chips;
        const down = sorted[i + 1]?.chips === chips;
        return up || down ? <div key={name} className="flex items-center gap-1">
          <span className="min-w-0 flex-1 break-words">{i + 1}. {name} · {chips.toLocaleString(language)}</span>
          <button type="button" className="desk-btn" aria-label={t('nightGame.up', { name })} disabled={!up} onClick={() => move(i, i - 1)}>↑</button>
          <button type="button" className="desk-btn" aria-label={t('nightGame.down', { name })} disabled={!down} onClick={() => move(i, i + 1)}>↓</button>
        </div> : null;
      })}
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" className="size-5" checked={tieConfirmed} onChange={e => setTieConfirmed(e.target.checked)} />
        {t('nightGame.tieConfirm')}
      </label>
    </div>}
    <button type="button" disabled={!valid} className="desk-primary" onClick={() => setReview(true)}>{t('nightGame.review')}</button>
  </section>;
}
