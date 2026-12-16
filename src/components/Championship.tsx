import { useState } from 'react';
import { moneyDigits, championshipDraft, computeExtendedStandings, finalFund, parseCents, seasonHonours, winScenario } from '../domain/logic';
import type { GameDay, League, TournamentConfig } from '../domain/types';
import { useTranslation } from '../i18n';

interface Props {
  league: League;
  days: GameDay[];
  all: GameDay[];
  onDraft: (config: TournamentConfig) => void;
}

export function Championship({ league, days, all, onDraft }: Props) {
  const { t, language } = useTranslation();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('0');
  const [rate, setRate] = useState('0');
  const [across, setAcross] = useState(false);
  const [person, setPerson] = useState('');
  const [year, setYear] = useState('');
  const years = [...new Set(all.map(d => d.date.slice(0, 4)))].sort().reverse();
  const recap = computeExtendedStandings(league, all.filter(d => d.date.startsWith(year || years[0]!)));
  const rows = computeExtendedStandings(league, days);
  const finalists = rows.filter(r => r.qualified);
  const projected = person && winScenario(league, days, person);
  const source = across ? all : days;
  const fund = finalFund(source, parseCents(rate));
  const ok = fund && /^\d+$/.test(step) && Number(step) <= 100000;
  const field = 'desk-btn w-full min-w-0';
  return <details onToggle={e => setOpen(e.currentTarget.open)}
    className="mb-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-sm text-gray-800 dark:text-gray-100">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('final.title')} · {t('final.hall')}</summary>
    {open && <div className="grid gap-3 break-words">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>{t('final.bonus')}<input className={field} inputMode="numeric" value={step} onChange={e => setStep(e.target.value)} /></label>
        <label>{t('final.rate')}<input className={field} inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} /></label>
      </div>
      {all.length !== days.length && <label className="flex items-center gap-2 min-h-11">
        <input type="checkbox" checked={across} onChange={e => setAcross(e.target.checked)} />{t('final.all')}</label>}
      <p>{t('final.help')}</p>
      {ok ? <strong>{t('final.fund')} · {fund.entries} × {rate} = {(fund.total / 100).toLocaleString(language, moneyDigits)} {fund.currency}</strong>
        : <p role="alert">{t('final.invalid')}</p>}
      {finalists.map((r,i) => <div key={r.name} className="flex justify-between gap-2">
        <span>{r.rank}. {r.name}</span><b>+{ok ? (finalists.length - 1 - i) * Number(step) : '–'}</b>
      </div>)}
      {finalists.length < 2 && <p>{t('final.need')}</p>}
      <button className="desk-primary" disabled={!ok || finalists.length < 2 || finalists.length > 96}
        onClick={() => {
          const draft = championshipDraft(league, days, league.name + ' · ' + t('final.title'), Number(step), parseCents(rate), source);
          if (draft) onDraft(draft);
        }}>{t('final.create')}</button>
      {!!league.qualificationSpots && <label>{t('final.scenario')}
        <select className={field} value={person} onChange={e => setPerson(e.target.value)}>
          <option value="">–</option>{rows.map(r => <option key={r.name}>{r.name}</option>)}
        </select></label>}
      {projected && <output>#{projected.rank} · {projected.qualified ? t('final.in') : t('final.out')}</output>}
      <label>{t('final.year')}<select className={field} value={year || years[0]} onChange={e => setYear(e.target.value)}>
        {years.map(y => <option key={y}>{y}</option>)}</select></label>
      {(['wins','knockouts'] as const).map(metric => {
        const best = Math.max(0, ...recap.map(r => r[metric]));
        return best > 0 && <p key={metric}>{t(metric === 'wins' ? 'final.wins' : 'final.kos')} · {best} · {recap.filter(r => r[metric] === best).map(r => r.name).join(', ')}</p>;
      })}
      <strong>{t('final.hall')}</strong>
      {seasonHonours(league, all).map(({ season, winner }) => <p key={season.id}>{season.name} · {winner.name}</p>)}
    </div>}
  </details>;
}
