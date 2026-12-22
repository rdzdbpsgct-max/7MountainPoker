import { useState } from 'react';
import { editFutureBlinds, getLevelLabel, rebuyBoundary, timerAt } from '../domain/logic';
import type { Level, TimerState, TournamentConfig } from '../domain/types';
import { useTranslation, type TranslationKey } from '../i18n';
import { showToast } from '../domain/toast';

interface Props {
  config: TournamentConfig;
  timer: TimerState;
  autoAdvance: boolean;
  onSave: (levels: Level[]) => void;
}

export function FutureBlinds({ config, timer, autoAdvance, onSave }: Props) {
  const { t } = useTranslation();
  const { levels, anteEnabled, anteMode } = config;
  const [index, setIndex] = useState(() => levels.findIndex((l, i) => i > timer.currentLevelIndex && l.type === 'level'));
  const [error, setError] = useState<TranslationKey>();
  const level = levels[index];
  if (!level) return null;
  const started = timer.currentLevelIndex >= index;
  const field = 'block w-full min-w-0 mt-1 min-h-11 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 tabular-nums';

  return (
    <details className="mb-3 text-sm text-gray-800 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('futureBlinds.title')}</summary>
      <form className="space-y-3 pb-4" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        // Recheck the wall clock on submit, even if a background tab missed a tick.
        const current = timerAt(timer, levels, Date.now(), autoAdvance, rebuyBoundary(config).addOnPauseLevelIndex);
        const result = editFutureBlinds(config, current.currentLevelIndex, {
          index, smallBlind: Number(data.get('smallBlind')), bigBlind: Number(data.get('bigBlind')), ante: Number(data.get('ante')),
        });
        if (result.error) return setError(result.error);
        onSave(result.levels);
        showToast(t('futureBlinds.saved', { level: getLevelLabel(level, index, levels, t) }));
      }}>
        <p className="text-gray-600 dark:text-gray-300">{t('futureBlinds.hint')}</p>
        <label className="block">{t('futureBlinds.level')}
          <select className={field} value={index} onChange={e => { setIndex(Number(e.target.value)); setError(undefined); }}>
            {levels.map((item, i) => item.type === 'level' && (i > timer.currentLevelIndex || i === index) && (
              <option key={item.id} value={i} disabled={i <= timer.currentLevelIndex}>
                {getLevelLabel(item, i, levels, t)} · {item.smallBlind} / {item.bigBlind}
              </option>
            ))}
          </select>
        </label>
        <fieldset key={level.id} disabled={started} className="grid grid-cols-2 gap-3 min-w-0">
          <label>{t('futureBlinds.small')}<input className={field} name="smallBlind" required inputMode="numeric" pattern="[0-9]+" defaultValue={level.smallBlind} /></label>
          <label>{t('futureBlinds.big')}<input className={field} name="bigBlind" required inputMode="numeric" pattern="[0-9]+" defaultValue={level.bigBlind} /></label>
          {anteEnabled && (anteMode === 'bigBlindAnte'
            ? <p className="col-span-2">{t('app.anteBBA')}</p>
            : <label>{t('timer.ante')}<input className={field} name="ante" required inputMode="numeric" pattern="[0-9]+" defaultValue={level.ante ?? 0} /></label>)}
        </fieldset>
        {(started || error) && <p role="alert" className="text-red-700 dark:text-red-300">{t(started ? 'futureBlinds.started' : error!)}</p>}
        <button type="submit" className="desk-primary w-full disabled:opacity-50" disabled={started}>{t('futureBlinds.apply')}</button>
      </form>
    </details>
  );
}
