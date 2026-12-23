import { usePlayerProfiles } from '../hooks/usePlayerProfiles';
import { PlayerIdentities } from './PlayerIdentities';
import { TableScroller } from './TableScroller';
import { CareerProfile } from './CareerProfile';
import { StatsCurrency } from './StatsCurrency';
import { RecordBook } from './RecordBook';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { CURRENCY_SYMBOLS, type Currency } from '../domain/types';
import { useState, useMemo } from 'react';
import { calendarDate, careerDays, cents, fromCents, historyByCurrency, moneyDigits, computePlayerStats, computePlayerTrends } from '../domain/logic';
import { getCached } from '../domain/storage';
import type { TournamentResult, PlayerStat } from '../domain/types';
import { useTranslation } from '../i18n';

interface Props {
  onClose: () => void;
}

const CHART_COLORS = [
  '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#f59e0b',
  '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#6366f1',
];

type TimeFilter = 'all' | 'last10' | 'last20' | 'thisYear';
type ChartType = 'cumulative' | 'roi' | 'cash';

// ---------------------------------------------------------------------------
// SVG chart primitives (matching LeagueCharts pattern)
// ---------------------------------------------------------------------------

const CHART_H = 244;
const PAD = { top: 20, right: 24, bottom: 32, left: 78 };
const INNER_H = CHART_H - PAD.top - PAD.bottom;

function scaleX(i: number, count: number, width: number): number {
  const innerWidth = width - PAD.left - PAD.right;
  if (count <= 1) return PAD.left + innerWidth / 2;
  return PAD.left + (i / (count - 1)) * innerWidth;
}

function scaleY(value: number, min: number, max: number): number {
  const range = max - min || 1;
  return PAD.top + INNER_H - ((value - min) / range) * INNER_H;
}

function buildPolyline(points: { x: number; y: number }[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

// ---------------------------------------------------------------------------
// Sort helpers
// ---------------------------------------------------------------------------
type SortKey = 'name' | 'tournaments' | 'wins' | 'cashes' | 'netBalance' | 'avgPlace' | 'totalPayout' | 'totalCost' | 'knockouts';

function compareStats(a: PlayerStat, b: PlayerStat, key: SortKey, asc: boolean): number {
  const dir = asc ? 1 : -1;
  if (key === 'name') return a.name.localeCompare(b.name) * dir;
  return ((a[key] as number) - (b[key] as number)) * dir;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StatsDashboard({ onClose }: Props) {
  const { t, language } = useTranslation();

  const profiles = usePlayerProfiles();
  const history = useMemo(() => {
    const h = getCached('history') as TournamentResult[] | null;
    return [...profiles.results(h ?? [])].sort((a, b) => calendarDate(b.date).getTime() - calendarDate(a.date).getTime());
  }, [profiles]);

  const dialogRef = useDialogA11y(onClose);
  const [profile, setProfile] = useState('');
  const [activeTab, setActiveTab] = useState<'table' | 'profiles' | 'trends'>('table');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [selection, setSelection] = useState<Set<string>>();
  const [chosenCurrency, setChosenCurrency] = useState<Currency>();
  const [chartWidth, setChartWidth] = useState(340);
  const [chartType, setChartType] = useState<ChartType>('cumulative');
  const [sortKey, setSortKey] = useState<SortKey>('netBalance');
  const [sortAsc, setSortAsc] = useState(false);

  // Filter history by time
  const period = useMemo(() => {
    switch (timeFilter) {
      case 'last10': return history.slice(0, 10);
      case 'last20': return history.slice(0, 20);
      case 'thisYear': {
        const year = new Date().getFullYear();
        return history.filter(t => calendarDate(t.date).getFullYear() === year);
      }
      default: return history;
    }
  }, [history, timeFilter]);

  const groups = useMemo(() => historyByCurrency(period), [period]);
  const currencies = [...groups.keys()];
  const currency = chosenCurrency && groups.has(chosenCurrency) ? chosenCurrency : currencies[0] ?? 'EUR';
  const filteredHistory = useMemo(() => groups.get(currency) ?? [], [groups, currency]);
  const stats = useMemo(() => computePlayerStats(filteredHistory), [filteredHistory]);

  // Sporting records span all currencies in the selected time window.
  const days = useMemo(() => careerDays(period), [period]);
  const names = useMemo(() => {
    const people = new Map<string, string>();
    for (const result of period) for (const player of result.players) {
      const key = player.name.trim().toLowerCase();
      if (!people.has(key)) people.set(key, player.name.trim());
    }
    return [...people.values()].sort((a, b) => a.localeCompare(b, language));
  }, [period, language]);
  const person = names.find(name => name.toLowerCase() === profile.trim().toLowerCase()) ?? names[0];

  const sortedStats = useMemo(() =>
    [...stats].sort((a, b) => compareStats(a, b, sortKey, sortAsc)),
  [stats, sortKey, sortAsc]);

  const selectedPlayers = useMemo(() => selection ?? new Set(stats.slice(0, 5).map(s => s.name)), [selection, stats]);
  const totalTournaments = filteredHistory.length;
  const symbol = CURRENCY_SYMBOLS[currency];
  const totalProfit = fromCents(stats.reduce((sum, s) => sum + cents(s.netBalance), 0));
  const avgRoi = sortedStats.length > 0
    ? Math.round(sortedStats.reduce((sum, s) => sum + (s.totalCost > 0 ? (s.netBalance / s.totalCost) * 100 : 0), 0) / sortedStats.length)
    : 0;
  const avgCashRate = sortedStats.length > 0
    ? Math.round(sortedStats.reduce((sum, s) => sum + (s.cashes / s.tournaments) * 100, 0) / sortedStats.length)
    : 0;

  // Trend data for selected players
  const playerTrends = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computePlayerTrends>>();
    if (activeTab !== 'trends') return map;
    for (const name of selectedPlayers) {
      map.set(name, computePlayerTrends(filteredHistory, name));
    }
    return map;
  }, [selectedPlayers, filteredHistory, activeTab]);

  // Player colors (stable by stats order)
  const playerColors = useMemo(() => {
    const map = new Map<string, string>();
    stats.forEach((s, i) => map.set(s.name, CHART_COLORS[i % CHART_COLORS.length]!));
    return map;
  }, [stats]);

  // Every line shares the same tournament axis, including games on the same day.
  const axis = useMemo(() => [...filteredHistory].sort((a, b) =>
    calendarDate(a.date).getTime() - calendarDate(b.date).getTime()), [filteredHistory]);
  const { lines, yMin, yMax } = useMemo(() => {
    const positions = new Map(axis.map((r, i) => [r.id, i]));
    let min = 0;
    let max = chartType === 'cash' ? 1 : 0;
    const series = [...playerTrends].map(([name, trends]) => {
      let cashes = 0;
      const data = trends.map((tp, index) => {
        if (tp.cashed) cashes++;
        const value = chartType === 'cash' ? cashes / (index + 1)
          : chartType === 'roi' ? tp.roi : tp.cumulativeProfit;
        min = Math.min(min, value);
        max = Math.max(max, value);
        return { x: scaleX(positions.get(tp.tournamentId)!, axis.length, chartWidth), value, date: tp.date };
      });
      return { name, color: playerColors.get(name) ?? CHART_COLORS[0]!, data };
    });
    if (min === max) { min = -1; max = 1; }
    const lines = series.map(({ name, color, data }) => ({ name, color,
      points: data.map(point => ({ ...point, y: scaleY(point.value, min, max) })),
    }));
    return { lines, yMin: min, yMax: max };
  }, [axis, playerTrends, chartType, playerColors, chartWidth]);
  const yLabel = chartType === 'cumulative' ? t('dashboard.cumulativeProfit') + ' · ' + currency
    : t(chartType === 'roi' ? 'dashboard.roiTrend' : 'dashboard.cashTrend');
  const formatY = (value: number) => chartType === 'cumulative'
    ? value.toLocaleString(language, { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
    : (value * (chartType === 'cash' ? 100 : 1)).toLocaleString(language, { maximumFractionDigits: 1 }) + '%';

  // Y-axis ticks
  const yTicks = useMemo(() => {
    const ticks: { value: number; y: number }[] = [];
    const step = (yMax - yMin) / 4;
    for (let i = 0; i <= 4; i++) {
      const value = yMin + step * i;
      ticks.push({ value: Math.round(value * 100) / 100, y: scaleY(value, yMin, yMax) });
    }
    return ticks;
  }, [yMin, yMax]);

  const dateLabels = useMemo(() => {
    const format = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'numeric' });
    const count = Math.min(axis.length, Math.max(2, Math.floor((chartWidth - PAD.left - PAD.right) / 58) + 1));
    return Array.from({ length: count }, (_, i) => {
      const index = Math.round(i * (axis.length - 1) / Math.max(1, count - 1));
      return { index, label: format.format(calendarDate(axis[index]!.date)) };
    });
  }, [axis, language, chartWidth]);

  const togglePlayer = (name: string) => {
    const next = new Set(selectedPlayers);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelection(next);
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(prev => !prev);
    else { setSortKey(key); setSortAsc(false); }
  };

  const sortIndicator = (key: SortKey) => {
    if (sortKey !== key) return '';
    return sortAsc ? ' \u25B2' : ' \u25BC';
  };

  const timeFilters: { key: TimeFilter; labelKey: string }[] = [
    { key: 'all', labelKey: 'dashboard.filterAll' },
    { key: 'last10', labelKey: 'dashboard.filterLast10' },
    { key: 'last20', labelKey: 'dashboard.filterLast20' },
    { key: 'thisYear', labelKey: 'dashboard.filterThisYear' },
  ];

  const chartTabs: { key: ChartType; labelKey: string }[] = [
    { key: 'cumulative', labelKey: 'dashboard.cumulativeProfit' },
    { key: 'roi', labelKey: 'dashboard.roiTrend' },
    { key: 'cash', labelKey: 'dashboard.cashTrend' },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="stats-dashboard-title" className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-hidden animate-scale-in flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700/40">
          <h2 id="stats-dashboard-title" className="text-lg font-bold text-gray-900 dark:text-white">
            {t('dashboard.title' as Parameters<typeof t>[0])}
          </h2>
          <button
            onClick={onClose}
            className="min-w-11 min-h-11 grid place-items-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            aria-label={t('common.close')}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-4 space-y-4 flex-1">
          <PlayerIdentities onChange={name => { setProfile(name); setSelection(undefined); }} />
          {history.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              {t('dashboard.noData' as Parameters<typeof t>[0])}
            </div>
          ) : (
            <>
              {/* Time filter */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-gray-100 dark:bg-gray-800/60 rounded-lg p-0.5">
                {timeFilters.map(f => (
                  <button
                    key={f.key}
                    aria-pressed={timeFilter === f.key}
                    onClick={() => { setTimeFilter(f.key); setSelection(undefined); }}
                    className={`min-h-11 px-1 py-1 rounded-md text-xs font-medium transition-colors ${
                      timeFilter === f.key
                        ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white'
                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    {t(f.labelKey as Parameters<typeof t>[0])}
                  </button>
                ))}
              </div>

              {activeTab === 'profiles' && currencies.length > 1
                ? <p className="text-sm text-gray-700 dark:text-gray-200">{t('quality.allProfiles')}</p>
                : <StatsCurrency options={currencies} currency={currency} onChange={value => {
                  setChosenCurrency(value);
                  setSelection(undefined);
                }} />}
              {activeTab !== 'profiles' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: t('dashboard.tournaments' as Parameters<typeof t>[0]), value: String(totalTournaments) },
                  { label: t('dashboard.profit' as Parameters<typeof t>[0]), value: `${totalProfit >= 0 ? '+' : ''}${totalProfit.toLocaleString(language, moneyDigits)} ${symbol}` },
                  { label: t('dashboard.roi' as Parameters<typeof t>[0]), value: `${avgRoi}%` },
                  { label: t('dashboard.cashRate' as Parameters<typeof t>[0]), value: `${avgCashRate}%` },
                ].map(card => (
                  <div key={card.label} className="bg-gray-100/80 dark:bg-gray-800/40 rounded-xl p-3 text-center">
                    <div className="text-lg break-words font-bold text-gray-900 dark:text-white">{card.value}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{card.label}</div>
                  </div>
                ))}
              </div>)}

              {/* Tab bar */}
              <div className="flex gap-1 bg-gray-100 dark:bg-gray-800/60 rounded-lg p-0.5">
                {([['table', 'dashboard.tableTab'], ['profiles', 'career.tab'], ['trends', 'dashboard.trendsTab']] as const).map(([id, label]) => (
                  <button key={id} onClick={() => setActiveTab(id)}
                    className="flex-1 min-h-11 rounded-md text-sm font-medium text-gray-700 dark:text-gray-200 aria-pressed:bg-white dark:aria-pressed:bg-gray-700 aria-pressed:shadow-sm"
                    data-testid={'stats-' + id} aria-pressed={activeTab === id}>
                    {t(label)}
                  </button>
                ))}
              </div>

              {activeTab === 'profiles' && (person ? <>
                <RecordBook days={days} />
                <label className="block text-sm text-gray-900 dark:text-gray-100">{t('career.person')}
                  <select className="desk-field mt-1" value={person} onChange={e => setProfile(e.target.value)}>
                    {names.map(name => <option key={name}>{name}</option>)}
                  </select>
                </label>
                <CareerProfile key={timeFilter + ':' + person} name={person} days={days} />
              </> : <p>{t('career.empty')}</p>)}

              {/* Table tab */}
              {activeTab === 'table' && (
                <TableScroller>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700/40">
                        {([
                          ['name', t('pdf.playerName')],
                          ['tournaments', '#'],
                          ['wins', t('history.wins' as Parameters<typeof t>[0])],
                          ['cashes', t('history.cashes' as Parameters<typeof t>[0])],
                          ['totalPayout', t('league.standings.payout')],
                          ['totalCost', t('league.standings.cost')],
                          ['netBalance', t('history.balance' as Parameters<typeof t>[0])],
                          ['avgPlace', t('history.avgPlace' as Parameters<typeof t>[0])],
                          ['knockouts', 'KO'],
                        ] as [SortKey, string][]).map(([key, label]) => (
                          <th
                            key={key}
                            className="px-2 py-2 font-medium cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 select-none whitespace-nowrap"
                            aria-sort={sortKey === key ? (sortAsc ? 'ascending' : 'descending') : undefined}
                          >
                            <button className="min-h-11 min-w-11" onClick={() => handleSort(key)}>
                              {label}{sortIndicator(key)}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedStats.map((s, i) => (
                        <tr
                          key={s.name}
                          className={`border-b border-gray-100 dark:border-gray-800/40 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors ${
                            i === 0 && sortKey === 'netBalance' && !sortAsc ? 'border-l-2' : ''
                          }`}
                          style={i === 0 && sortKey === 'netBalance' && !sortAsc ? { borderLeftColor: 'var(--accent-500)' } : undefined}
                        >
                          <td className="px-2 py-2 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                            <button className="min-h-11 underline underline-offset-4" onClick={() => { setProfile(s.name); setActiveTab('profiles'); }}>
                              {s.name}
                            </button>
                          </td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.tournaments}</td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.wins}</td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.cashes}</td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.totalPayout.toLocaleString(language, moneyDigits)}</td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.totalCost.toLocaleString(language, moneyDigits)}</td>
                          <td className={`px-2 py-2 font-medium ${s.netBalance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                            {s.netBalance >= 0 ? '+' : ''}{s.netBalance.toLocaleString(language, moneyDigits)}
                          </td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.avgPlace.toLocaleString(language)}</td>
                          <td className="px-2 py-2 text-gray-600 dark:text-gray-300">{s.knockouts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroller>
              )}

              {/* Trends tab */}
              {activeTab === 'trends' && (
                <div className="space-y-4">
                  {/* Chart type selector */}
                  <div className="flex gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800/60">
                    {chartTabs.map(tab => (
                      <button
                        key={tab.key}
                        aria-pressed={chartType === tab.key} onClick={() => setChartType(tab.key)}
                        className={`flex-1 min-h-11 min-w-0 break-words px-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          chartType === tab.key
                            ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                      >
                        {t(tab.labelKey as Parameters<typeof t>[0])}
                      </button>
                    ))}
                  </div>

                  {/* SVG Chart */}
                  {selectedPlayers.size > 0 ? (
                    <div ref={node => {
                      if (!node || typeof ResizeObserver === 'undefined') return;
                      const observer = new ResizeObserver(([entry]) => {
                        if (entry?.contentRect.width) setChartWidth(Math.round(entry.contentRect.width));
                      });
                      observer.observe(node);
                      return () => observer.disconnect();
                    }}>
                      <p className="text-sm text-gray-700 dark:text-gray-200">{yLabel}</p>
                      <svg
                        role="img" aria-label={yLabel} data-testid="stats-chart"
                        viewBox={`0 0 ${chartWidth} ${CHART_H}`}
                        className="w-full max-w-full"
                      >
                        {/* Grid lines */}
                        {yTicks.map((tick, i) => (
                          <g key={i}>
                            <line
                              x1={PAD.left} y1={tick.y}
                              x2={chartWidth - PAD.right} y2={tick.y}
                              stroke="currentColor" strokeOpacity={0.1} strokeDasharray="4 4"
                            />
                            <text
                              x={PAD.left - 6} y={tick.y + 3}
                              textAnchor="end" fontSize={12}
                              className="fill-gray-600 dark:fill-gray-300"
                            >
                              {formatY(tick.value)}
                            </text>
                          </g>
                        ))}

                        {/* X-axis date labels */}
                        {dateLabels.map(({ label, index }) => (
                          <text key={index} x={scaleX(index, axis.length, chartWidth)} y={CHART_H - 6}
                            textAnchor="middle" fontSize={12} className="fill-gray-600 dark:fill-gray-300">
                            {label}
                          </text>
                        ))}

                        {/* Zero line */}
                        {yMin < 0 && yMax > 0 && (
                          <line
                            x1={PAD.left} y1={scaleY(0, yMin, yMax)}
                            x2={chartWidth - PAD.right} y2={scaleY(0, yMin, yMax)}
                            stroke="currentColor" strokeOpacity={0.3} strokeWidth={1}
                          />
                        )}

                        {/* Data lines */}
                        {lines.map(line => (
                          <g key={line.name} data-player={line.name}>
                            <polyline
                              points={buildPolyline(line.points)}
                              fill="none"
                              stroke={line.color}
                              strokeWidth={2}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            {line.points.map((pt, i) => (
                              <circle
                                key={i} cx={pt.x} cy={pt.y} r={2.5}
                                fill={line.color}
                              >
                                <title>{line.name} · {calendarDate(pt.date).toLocaleDateString(language)} · {formatY(pt.value)}</title>
                              </circle>
                            ))}
                          </g>
                        ))}
                      </svg>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
                      {t('dashboard.noData' as Parameters<typeof t>[0])}
                    </div>
                  )}

                  {/* Player legend / toggles */}
                  <div className="flex flex-wrap gap-2">
                    {stats.map(s => {
                      const color = playerColors.get(s.name) ?? CHART_COLORS[0]!;
                      const active = selectedPlayers.has(s.name);
                      return (
                        <button
                          key={s.name}
                          aria-pressed={active} onClick={() => togglePlayer(s.name)}
                          className={`flex items-center min-h-11 max-w-full break-all gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-all border ${
                            active
                              ? 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 shadow-sm'
                              : 'bg-transparent border-gray-200 dark:border-gray-700/40 text-gray-500 dark:text-gray-400'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: active ? color : 'transparent', border: `2px solid ${color}` }}
                          />
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
