import { useState } from 'react';
import { finishNightGame, nightGroups, nightKnockout, nightScores, undoNightKnockout, type NightGameState } from '../domain/nightGame';
import { useTranslation } from '../i18n';
import { NightBracket } from './NightBracket';
import { NightCountForm } from './NightCountForm';
import { NightScores } from './NightScores';

interface Props {
  game: NightGameState;
  onChange: (game: NightGameState) => void;
  timeUp: boolean;
  onFinish: (game: NightGameState) => void;
}

export function NightGame({ game, onChange, timeUp, onFinish }: Props) {
  const { t, language } = useTranslation();
  const [picked, setPicked] = useState<{ out: string; by: string } | null>(null);
  const [filter, setFilter] = useState('');
  const { events, rules } = game;
  const groups = nightGroups(game);
  const active = groups.flat();
  const remaining = active.length;
  const headsUp = rules.format === 'headsUp';
  const shootout = rules.format === 'shootout';
  const [lastHand, setLastHand] = useState(false);
  const expired = rules.format === 'timed' && timeUp && remaining > 1;
  const counted = expired && !lastHand;
  const rows = nightScores(game);
  const last = events[events.length - 1];
  const draw = game.draws[events.length - 1];
  const tentative = remaining === 1 && !game.finished;
  const sideCount = active.filter(name => rules.lastLonger.includes(name)).length;

  function apply(next: NightGameState) {
    if (game === next || (game.countDraft?.some(v=>v.input) && !window.confirm(t('night.discardCounts')))) return;
    setPicked(null);
    setFilter('');
    onChange(next);
  }
  function isMatch(name: string) {
    return name.toLowerCase().includes(filter.trim().toLowerCase());
  }
  const clock = (at: number) => new Date(at).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
  const result = tentative ? finishNightGame(game) : game;
  return <section className="space-y-3 min-w-0" data-testid="night-game">
    <div className="flex items-center justify-between flex-wrap gap-2">
      <h3 className="text-xl font-bold">{t(`nightGame.${rules.format}`)}</h3>
      {!game.finished && <span className="text-sm">{t('nightGame.left', { n: remaining, total: game.players.length })}</span>}
    </div>
    {!game.finished && remaining > 1 && <div className="flex flex-wrap gap-2 text-sm font-bold text-[var(--accent-text)]">
      {remaining <= 3 && game.players.length > 3 && <span>{t('nightGame.podium')}</span>}
      {rules.format === 'satellite' && <span>{remaining <= rules.seats
        ? t('nightGame.qualified') : t('nightGame.seatsLeft', { n: remaining - rules.seats })}</span>}
      {sideCount > 1 && <span>{t('nightGame.sideOpen', { n: sideCount })}</span>}
    </div>}
    <div role="status">
      {last && <p className="text-sm break-words">{t('nightGame.record', { winner: last.by, out: last.out })}</p>}
      {last && draw !== undefined && <p key={events.length} className="bg-gray-900 rounded-xl text-brand text-lg font-bold py-3 px-4 break-words motion-safe:animate-fade-in">
        {t('nightGame.ticketDraw', { name: last.by, n: draw })}
      </p>}
    </div>
    {expired && !game.finished && <button className="desk-btn w-full" type="button"
      onClick={() => {setPicked(null);setLastHand(!lastHand);}}>
      {t(lastHand ? 'night.toCount' : 'night.lastHand')}
    </button>}
    {!game.finished && !counted && last && <button type="button" className="desk-btn w-full" onClick={() => apply(undoNightKnockout(game))}>
      {t('nightGame.undo')}
    </button>}
    {counted && !game.finished && <NightCountForm key={events.length} game={game} onChange={onChange} onFinish={onFinish} />}
    {!game.finished && !counted && remaining > 1 && <>
      {(headsUp || shootout) && <p className="text-sm text-gray-600 dark:text-gray-300">{t('nightGame.order')}</p>}
      {headsUp && <p className="font-semibold">{t('nightGame.whoWins')}</p>}
      {remaining > 12 && <input type="search" className="desk-field" value={filter}
        onChange={e => { setPicked(null); setFilter(e.target.value); }}
        placeholder={t('nightGame.search')} aria-label={t('nightGame.search')} />}
      {filter && !active.some(isMatch) && <p role="status">{t('night.noMatch')}</p>}
      <div className={groups.length > 1 ? 'grid gap-3 md:grid-cols-2' : 'grid gap-3'}>
        {groups.map((group, i) => {
          if (!group.some(isMatch)) return null;
          const selected = picked && group.includes(picked.out) ? picked : null;
          return <div key={i} className="space-y-2 min-w-0 bg-gray-50 dark:bg-gray-800/60 rounded-xl p-3">
            {(groups.length > 1 || headsUp || shootout) && <h4 className="font-semibold text-sm text-[var(--accent-text)]">
              {groups.length > 1 ? t('nightGame.table', { n: i + 1 }) : t('nightGame.finalTable')}
            </h4>}
            {group.map(name => {
              if (!headsUp && !isMatch(name)) return null;
              const row = rows.find(player => player.name === name)!;
              const opponent = group.find(n => n !== name);
              return <div key={name}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex-1 min-w-20 break-words">
                    <p className="font-semibold">{name}</p>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      {row.team && <span>{row.team} · </span>}
                      {t('nightGame.kos', { n: row.knockouts })}
                      {row.points > 0 && ' · ' + t('nightGame.points', { n: row.points })}
                    </p>
                  </div>
                  {!opponent ? <span className="text-sm text-[var(--accent-text)]">✓ {t('nightGame.advance')}</span>
                    : headsUp
                      ? <button type="button" className="desk-btn" aria-label={t('nightGame.confirmWin', { name })}
                        onClick={() => apply(nightKnockout(game, opponent, name))}>{t('nightGame.winner')}</button>
                      : <button type="button" className="desk-btn" aria-label={t('nightGame.eliminate', { name })}
                        aria-expanded={selected?.out === name}
                        onClick={() => setPicked(selected?.out === name ? null : { out: name, by: group.length === 2 ? opponent : '' })}>
                        {t('nightGame.out')}
                      </button>}
                </div>
                {selected?.out === name && <div className="mt-2 space-y-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-3">
                  <label className="block text-sm break-words">{t('nightGame.eliminator', { name })}
                    <select className="desk-field" value={selected.by}
                      onChange={e => setPicked({ out: name, by: e.target.value })}>
                      <option value="">{t('nightGame.chooseBar')}</option>
                      {group.filter(n => n !== name).map(n => <option key={n}>{n}</option>)}
                    </select>
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button className="desk-primary flex-1" type="button" disabled={!selected.by}
                      onClick={() => apply(nightKnockout(game, name, selected.by))}>{t('nightGame.confirmOut')}</button>
                    <button className="desk-btn" type="button" onClick={() => setPicked(null)}>{t('nightGame.cancel')}</button>
                  </div>
                </div>}
              </div>;
            })}
          </div>;
        })}
      </div>
    </>}
    {tentative && <div className="space-y-3">
      <p className="break-words font-bold text-lg text-[var(--accent-text)]">{t('nightGame.ready', { name: active[0]! })}</p>
      <NightScores game={result} />
      <p className="text-sm">{t('nightGame.beforeFinish')}</p>
      <button type="button" className="desk-primary" onClick={() => onFinish(result)}>{t('nightGame.finish')}</button>
    </div>}
    {game.finished && <NightScores game={game} />}
    {headsUp && <NightBracket game={game} />}
    {!tentative && !game.finished && <details>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('nightGame.breakdown')}</summary>
      <NightScores game={game} />
    </details>}
    {events.length > 0 && <details>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('nightGame.history')} · {events.length}</summary>
      <ol className="space-y-2 text-sm">
        {events.map((event, i) => <li key={i} className="break-words">
          <span className="text-gray-500 dark:text-gray-400">{clock(event.at)} · </span>
          {t('nightGame.record', { winner: event.by, out: event.out })}
          {game.draws[i] !== undefined && ' · ' + t('nightGame.points', { n: game.draws[i]! })}
        </li>)}
      </ol>
    </details>}
  </section>;
}
