import { useState, useEffect, useMemo } from 'react';
import { nightReplay, type NightGameState } from '../domain/nightGame';
import { useTranslation } from '../i18n';
import { NightBracket } from './NightBracket';
import { NightScores } from './NightScores';

interface Props { game: NightGameState; autoplay?: boolean }

export function NightReplay({ game, autoplay = false }: Props) {
  const { t } = useTranslation();
  const frames = useMemo(() => nightReplay(game), [game]);
  const last = frames.length - 1;
  const [step, setStep] = useState(autoplay ? 0 : last);
  const [playing, setPlaying] = useState(autoplay);
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      if (step + 1 >= last) setPlaying(false);
      setStep(Math.min(step+1,last));
    },2200);
    return () => clearTimeout(id);
  },[playing,step,last]);
  const frame = frames[step]!;
  const event = frame.events[frame.events.length-1];
  return <section className="space-y-3">
    <h3 className="font-bold">{t('night.replay')}</h3>
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <button className="desk-btn" onClick={() => {
        if (step===last) setStep(0);
        setPlaying(!playing);
      }}>{t(playing?'night.stop':'night.playback')}</button>
      <span>{t('night.stage',{n:step+1,max:frames.length})}</span>
    </div>
    <input className="w-full min-h-11" type="range" min={0} max={last} step={1} value={step} aria-label={t('night.replay')}
      onChange={e => { setPlaying(false); setStep(Number(e.target.value)); }}/>
    <p role="status" className="font-bold text-[var(--accent-text)]">{frame.finished ? t('night.final') : event ?
      t('night.knockout',{a:event.by,b:event.out}) : t('night.first')}</p>
    {frame.rules.format==='headsUp' && <NightBracket game={frame}/>}
    <NightScores game={frame} />
  </section>;
}
