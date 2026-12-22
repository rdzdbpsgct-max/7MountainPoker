import { SeasonHighlights } from './SeasonHighlights';
import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo } from 'react';
import type { TimerState, Level, ChipConfig, ChipDenomination, Player, PayoutConfig, RebuyConfig, AddOnConfig, BountyConfig, Table, DisplayScreenConfig, DisplayLayout, Currency, DisplayBranding } from '../../domain/types';
import { CURRENCY_SYMBOLS } from '../../domain/types';
import { getLayoutConfig } from '../../domain/displayLayouts';
import { DEFAULT_DISPLAY_SCREENS, DEFAULT_ROTATION_INTERVAL } from '../../domain/configPersistence';
import { breakLabel, formatTime, getLevelLabel, getBlindsText, computePrizePool, computeAverageStackInBB, computeRebuyPot, isRebuyActive, hasSponsorSlide, computeBurnInOffset } from '../../domain/logic';
import { useTranslation } from '../../i18n';
import { PlayersScreen } from './PlayersScreen';
import { StatsScreen } from './StatsScreen';
import { PayoutScreen } from './PayoutScreen';
import { ScheduleScreen } from './ScheduleScreen';
import { ChipsScreen } from './ChipsScreen';
import { SeatingScreen } from './SeatingScreen';
import { LeagueScreen } from './LeagueScreen';
import { SidePotScreen } from './SidePotScreen';
import type { SidePotDisplayData } from './SidePotScreen';

type SecondaryScreen = 'players' | 'stats' | 'payout' | 'schedule' | 'chips' | 'seating' | 'league' | 'highlights' | 'sponsor' | 'sidepot';

interface Props {
  timerState: TimerState;
  levels: Level[];
  chipConfig?: ChipConfig | undefined;
  colorUpMap?: Map<number, ChipDenomination[]> | undefined;
  tournamentName: string;
  activePlayerCount: number;
  totalPlayerCount: number;
  isBubble: boolean;
  isLastHand: boolean;
  isHandForHand?: boolean | undefined;
  onExit: () => void;
  players: Player[];
  dealerIndex: number;
  buyIn: number;
  payout: PayoutConfig;
  rebuy: RebuyConfig;
  addOn: AddOnConfig;
  bounty: BountyConfig;
  averageStack: number;
  tournamentElapsed: number;
  tables?: Table[] | undefined;
  showDealerBadges?: boolean | undefined;
  highlights?: import('../../domain/career').SeasonHighlight[] | undefined;
  leagueName?: string | undefined;
  leagueStandings?: import('../../domain/displayChannel').DisplayStanding[] | undefined;
  sidePotData?: SidePotDisplayData | undefined;
  displayScreens?: DisplayScreenConfig[] | undefined;
  displayRotationInterval?: number | undefined;
  displayLayout?: DisplayLayout | undefined;
  branding?: DisplayBranding | undefined;
  currency?: Currency | undefined;
}

// Removed static ROTATION_INTERVAL — now configurable via props

/**
 * Seamless infinite ticker banner — pixel-perfect rAF scrolling.
 *
 * How it works:
 * 1. Measure the pixel width of one content set (via useLayoutEffect + ResizeObserver)
 * 2. Compute how many copies are needed to fill the viewport with no visible gaps
 * 3. requestAnimationFrame drives translate3d at 80 px/s
 * 4. Modulo wrap at exactly one content-set width → perfectly seamless loop
 */
const TICKER_SPEED = 80; // pixels per second

const TickerBanner = memo(function TickerBanner({ items }: { items: string[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const singleSetRef = useRef<HTMLDivElement>(null);
  const widthRef = useRef(0);
  const [copies, setCopies] = useState(5);

  // Measure content width and compute needed copies (before paint)
  useLayoutEffect(() => {
    const container = containerRef.current;
    const singleSet = singleSetRef.current;
    if (!container || !singleSet) return;
    const contentW = singleSet.getBoundingClientRect().width;
    widthRef.current = contentW;
    if (contentW > 0) {
      const containerW = container.clientWidth;
      setCopies(Math.max(2, Math.ceil(containerW / contentW) + 1));
    }
  }, [items]);

  // Re-measure on window/container resize
  useEffect(() => {
    const container = containerRef.current;
    const singleSet = singleSetRef.current;
    if (!container || !singleSet) return;
    const recalc = () => {
      const contentW = singleSet.getBoundingClientRect().width;
      widthRef.current = contentW;
      if (contentW > 0) {
        const containerW = container.clientWidth;
        setCopies(Math.max(2, Math.ceil(containerW / contentW) + 1));
      }
    };
    const ro = new ResizeObserver(recalc);
    ro.observe(container);
    return () => ro.disconnect();
  }, [items]);

  // Pixel-perfect rAF animation — modulo wrap for seamless loop
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    // Respect prefers-reduced-motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let offset = 0;
    let lastTime = 0;

    const tick = (now: number) => {
      if (lastTime > 0 && widthRef.current > 0) {
        const dt = (now - lastTime) / 1000;
        offset = (offset + TICKER_SPEED * dt) % widthRef.current;
        track.style.transform = `translate3d(-${offset}px, 0, 0)`;
      }
      lastTime = now;
      rafId = requestAnimationFrame(tick);
    };

    let rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [items, copies]);

  const renderItems = useCallback((prefix: string) =>
    items.map((item, i) => (
      <span key={`${prefix}-${i}`}>
        <span className="mx-4 opacity-70" style={{ color: 'var(--accent-400)' }}>{'\u25C6'}</span>
        {item}
      </span>
    )), [items]);

  return (
    <div ref={containerRef} className="border-t border-gray-800/60 overflow-hidden bg-gray-900/80">
      <div
        ref={trackRef}
        className="whitespace-nowrap py-[0.9vh] text-[max(1rem,2.1vh)] text-gray-200 font-semibold tracking-wide"
        style={{ display: 'flex', willChange: 'transform' }}
      >
        {Array.from({ length: copies }, (_, c) => (
          <div key={c} ref={c === 0 ? singleSetRef : undefined} style={{ flexShrink: 0 }}>
            {renderItems(String(c))}
          </div>
        ))}
      </div>
    </div>
  );
}, (prev, next) => {
  if (prev.items.length !== next.items.length) return false;
  return prev.items.every((item, i) => item === next.items[i]);
});

export function DisplayMode({
  timerState,
  levels,
  chipConfig,
  colorUpMap,
  tournamentName,
  activePlayerCount,
  totalPlayerCount,
  isBubble,
  isLastHand,
  isHandForHand,
  onExit,
  players,
  dealerIndex,
  buyIn,
  payout,
  rebuy,
  addOn,
  bounty,
  averageStack,
  tournamentElapsed,
  tables,
  showDealerBadges,
  highlights,
  leagueName,
  leagueStandings,
  sidePotData,
  displayScreens,
  displayRotationInterval,
  displayLayout,
  branding,
  currency,
}: Props) {
  const sym = CURRENCY_SYMBOLS[currency ?? 'EUR'];
  const { t, language } = useTranslation();
  const baseLayoutConfig = getLayoutConfig(displayLayout);

  // Detect portrait orientation — increase timer ratio for better use of vertical space
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(orientation: portrait)').matches
  );
  useEffect(() => {
    const mql = window.matchMedia('(orientation: portrait)');
    const handler = (e: MediaQueryListEvent) => setIsPortrait(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // In portrait, shift more space to the timer (70/30 split)
  const layoutConfig = isPortrait && baseLayoutConfig.showSecondary
    ? { ...baseLayoutConfig, timerFlex: 70, secondaryFlex: 30 }
    : baseLayoutConfig;

  const rotationIntervalMs = (displayRotationInterval ?? DEFAULT_ROTATION_INTERVAL) * 1000;

  // Resolve which screens the user has enabled (highlights require opt-in)
  const enabledScreenIds = useMemo(() => {
    const cfg = displayScreens ?? DEFAULT_DISPLAY_SCREENS;
    const enabled = cfg.filter((s) => s.enabled).map((s) => s.id);
    // Fallback: if none enabled, use the standard rotation
    return enabled.length > 0 ? new Set(enabled) : new Set(DEFAULT_DISPLAY_SCREENS.filter(s => s.enabled).map((s) => s.id));
  }, [displayScreens]);

  // Build available secondary screens in order (memoized to avoid stale closures)
  const secondaryScreens = useMemo<SecondaryScreen[]>(() => {
    const screens: SecondaryScreen[] = [];
    if (enabledScreenIds.has('players')) screens.push('players');
    if (enabledScreenIds.has('stats')) screens.push('stats');
    if (enabledScreenIds.has('payout')) screens.push('payout');
    if (enabledScreenIds.has('schedule')) screens.push('schedule');
    if (enabledScreenIds.has('chips') && chipConfig?.enabled) screens.push('chips');
    if (enabledScreenIds.has('seating') && players.length > 0) screens.push('seating');
    if (enabledScreenIds.has('league') && leagueStandings && leagueStandings.length > 0) screens.push('league');
    if (enabledScreenIds.has('highlights') && highlights?.length) screens.push('highlights');
    if (hasSponsorSlide(branding)) screens.push('sponsor');
    if (sidePotData && sidePotData.pots.length > 0) screens.push('sidepot');
    // Fallback: ensure at least one screen
    if (screens.length === 0) screens.push('players');
    return screens;
  }, [enabledScreenIds, chipConfig?.enabled, players.length, highlights, leagueStandings, sidePotData, branding]);

  // Burn-in protection: shift the whole display by a few pixels every couple of minutes
  const burnInEnabled = branding?.burnInShift !== false;
  const [burnIn, setBurnIn] = useState(() => computeBurnInOffset(Date.now()));
  useEffect(() => {
    if (!burnInEnabled) return;
    const id = setInterval(() => setBurnIn(computeBurnInOffset(Date.now())), 30_000);
    return () => clearInterval(id);
  }, [burnInEnabled]);

  // The keyboard, pin button and rotation share one sequence, including overflow pages.
  const playersPerPage = isPortrait ? 6 : 15;
  const tablesPerPage = isPortrait ? 1 : 2;
  const slides = useMemo(() => secondaryScreens.flatMap(screen => {
    const count = screen === 'players' ? Math.ceil(players.length / playersPerPage)
      : screen === 'seating' ? Math.ceil((tables?.length ?? 0) / tablesPerPage) : 1;
    const pages = Math.max(1, count);
    return Array.from({ length: pages }, (_, page) => ({ screen, page, pages }));
  }), [secondaryScreens, players.length, playersPerPage, tables?.length, tablesPerPage]);

  const [chosen, setChosen] = useState({ screen: 'players' as SecondaryScreen, page: 0 });
  const selected = slides.find(s => s.screen === chosen.screen && s.page === chosen.page)
    ?? slides.find(s => s.screen === chosen.screen) ?? slides[0]!;
  const { screen: activeSecondary, page, pages } = selected;
  const [rotationPaused, setRotationPaused] = useState(false);
  const slidesRef = useRef(slides);
  useLayoutEffect(() => { slidesRef.current = slides; }, [slides]);
  const advance = useCallback((step: number) => {
    setChosen(prev => {
      const current = slidesRef.current;
      const i = current.findIndex(s => s.screen === prev.screen && s.page === prev.page);
      const start = i < 0 ? Math.max(0, current.findIndex(s => s.screen === prev.screen)) : i;
      return current[(start + step + current.length) % current.length]!;
    });
  }, []);

  useEffect(() => {
    if (slides.length <= 1 || rotationPaused || !layoutConfig.showSecondary) return;
    const id = setInterval(() => advance(1), rotationIntervalMs);
    return () => clearInterval(id);
  }, [slides.length, rotationIntervalMs, rotationPaused, layoutConfig.showSecondary, advance]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyT' || e.code === 'Escape') {
        e.preventDefault();
        onExit();
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        setRotationPaused(p => !p);
      } else if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.code)) {
        e.preventDefault();
        advance(e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [advance, onExit]);

  // Ticker banner items (must be before early return to satisfy hook rules)
  const tagline = branding?.tagline;
  const tickerItems = useMemo(() => {
    const items: string[] = [];
    if (tagline) items.push(tagline);
    items.push(`${activePlayerCount}/${totalPlayerCount} ${t('display.playersRemaining')}`);
    const pool = computePrizePool(players, buyIn, rebuy.rebuyCost, addOn.enabled ? addOn.cost : 0, rebuy.separatePot, payout);
    items.push(`${t('stats.prizePool')}: ${pool.toLocaleString(language)} ${sym}`);
    const rPot = rebuy.separatePot ? computeRebuyPot(players, rebuy.rebuyCost) : 0;
    if (rPot > 0) items.push(`${t('rebuy.separatePotLabel')}: ${rPot.toLocaleString(language)} ${sym}`);
    const curLvl = levels[timerState.currentLevelIndex];
    const curBB = curLvl?.type === 'level' ? (curLvl.bigBlind ?? 0) : 0;
    if (curBB > 0) {
      const avgBB = computeAverageStackInBB(averageStack, curBB);
      items.push(`${t('stats.avgStackBB')}: ${avgBB.toLocaleString(language)} BB`);
    }
    const nIdx = timerState.currentLevelIndex + 1;
    const nLvl = nIdx < levels.length ? levels[nIdx] : null;
    if (nLvl) {
      if (nLvl.type === 'break') {
        items.push(`${t('display.nextLevel')}: ${breakLabel(nLvl.label, t)}`);
      } else {
        items.push(`${t('display.nextLevel')}: ${getBlindsText(nLvl, t, language)}`);
      }
    }
    if (rebuy.enabled && isRebuyActive(rebuy, timerState.currentLevelIndex, levels, tournamentElapsed)) {
      items.push(t('display.rebuyActive'));
    }
    return items;
  }, [tagline, activePlayerCount, totalPlayerCount, players, buyIn, rebuy, addOn, payout, levels, timerState.currentLevelIndex, averageStack, tournamentElapsed, t, sym, language]);

  const currentLevel = levels[timerState.currentLevelIndex];
  if (!currentLevel) return null;

  const remaining = timerState.remainingSeconds;
  const isBreak = currentLevel.type === 'break';
  const isCountdown = remaining <= 10 && remaining > 0 && timerState.status === 'running';
  const label = getLevelLabel(currentLevel, timerState.currentLevelIndex, levels, t);
  const progress = 1 - remaining / currentLevel.durationSeconds;
  const pct = Math.min(100, progress * 100);
  const nextIdx = timerState.currentLevelIndex + 1;
  const nextLevel = nextIdx < levels.length ? levels[nextIdx] : null;

  // Bound both dimensions. Tabular digits must fit on one line even with ten-digit blinds.
  const blinds = getBlindsText({ ...currentLevel, ante: undefined }, t, language);
  const time = formatTime(remaining);
  const shortList = activeSecondary === 'players' && players.length <= 9 && (displayLayout ?? 'standard') === 'standard';
  const blindsStyle = { fontSize: 'min(' + 13.5 * layoutConfig.blindsFontScale + 'dvh * var(--tv-scale, 1), ' + 128 / blinds.length + 'vw)' };
  const timerStyle = { fontSize: 'min(' + 17 * layoutConfig.timerFontScale + 'dvh * var(--tv-scale, 1), ' + 134 / time.length + 'vw)' };

  return (
    <div
      role="region"
      aria-label={tournamentName || t('app.title')}
      className="fixed inset-0 z-50 bg-gray-950 text-white flex flex-col select-none overflow-hidden"
      style={burnInEnabled ? { transform: `translate(${burnIn.x}px, ${burnIn.y}px)` } : undefined}
      data-testid="display-root"
    >
      {/* Top bar: club branding + tournament name + players + exit */}
      <div className="flex items-center justify-between px-[2vw] py-1 border-b border-gray-800/60">
        <div className="hidden sm:flex items-center gap-3 min-w-0 overflow-hidden max-w-[55vw]">
          {branding?.logoDataUrl && (
            <img src={branding.logoDataUrl} alt="" className="h-8 w-auto max-w-24 object-contain shrink-0" data-testid="display-logo" />
          )}
          {branding?.clubName && (
            <span className="text-base font-semibold text-gray-200 truncate shrink-0 max-w-[25vw]">{branding.clubName}</span>
          )}
          {branding?.clubName && <span className="text-gray-600" aria-hidden="true">·</span>}
          <h1 className="text-[max(1rem,2.1vh)] font-bold text-gray-300 tracking-tight truncate">
            {tournamentName || t('app.title')}
          </h1>
        </div>
        <div className="flex w-full sm:w-auto shrink-0 justify-between items-center gap-1 lg:gap-3">
          {/* Secondary screen indicator dots */}
          {layoutConfig.showSecondary && slides.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRotationPaused((p) => !p)}
                data-testid="display-rotation-toggle"
                aria-pressed={rotationPaused}
                aria-label={rotationPaused ? t('display.resumeRotation') : t('display.pauseRotation')}
                title={rotationPaused ? t('display.resumeRotation') : t('display.pauseRotation')}
                className={`min-w-11 min-h-11 px-2 rounded-md text-xs font-semibold transition-colors ${rotationPaused ? 'bg-amber-500 text-gray-900' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'}`}
              >
                {rotationPaused ? '▶' : '⏸'}
              </button>
              <button type="button" className={'min-w-11 min-h-11 ' + (pages === 1 ? 'lg:hidden' : '')}
                onClick={() => advance(-1)} aria-label={t('display.previousPage')}>←</button>
              {pages > 1 && <span className="shrink-0 text-gray-200 text-[min(3.2vw,max(14px,1.9vh))] tabular-nums" data-testid="tv-page">
                {t('display.page', { current: page + 1, total: pages })}
              </span>}
              <button type="button" className={'min-w-11 min-h-11 ' + (pages === 1 ? 'lg:hidden' : '')}
                onClick={() => advance(1)} aria-label={t('display.nextPage')}>→</button>
              {secondaryScreens.map((s) => {
                const screenLabels: Record<SecondaryScreen, string> = {
                  players: t('display.screen.players'),
                  stats: t('display.screen.stats'),
                  payout: t('display.screen.payout'),
                  schedule: t('display.screen.schedule'),
                  chips: t('display.screen.chips'),
                  seating: t('display.screen.seating'),
                  highlights: t('display.screen.highlights'),
                  league: t('display.screen.league'),
                  sponsor: t('display.screen.sponsor'),
                  sidepot: t('display.screen.sidepot'),
                };
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => { setChosen({ screen: s, page: 0 }); setRotationPaused(true); }}
                    className="min-w-11 min-h-11 hidden lg:flex items-center justify-center group"
                    aria-label={`${screenLabels[s]} – ${t('display.pinScreen')}`}
                    aria-current={s === activeSecondary ? 'true' : undefined}
                  >
                    <span
                      className={`w-2 h-2 rounded-full transition-all duration-300 ${s === activeSecondary ? '' : 'bg-gray-600 group-hover:bg-gray-400'}`}
                      style={s === activeSecondary ? { backgroundColor: 'var(--accent-400)', boxShadow: `0 0 6px var(--accent-glow)` } : undefined}
                    />
                  </button>
                );
              })}
            </div>
          )}
          <span className="hidden xl:inline text-gray-400 text-sm font-medium tabular-nums">
            {activePlayerCount}/{totalPlayerCount} {t('display.playersRemaining')}
          </span>
          <button
            onClick={onExit}
            aria-label={t('display.exit')}
            className="min-w-11 min-h-11 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white rounded-lg text-xs font-medium transition-colors border border-gray-700/50"
          >
            <span className="hidden sm:inline">{t('display.exit')}</span>
            <span aria-hidden="true" className="sm:hidden text-lg">×</span>
          </button>
        </div>
      </div>

      {/* Keep the current action and the level in one row. */}
      <div className={`flex flex-col items-center justify-center px-[2vw] py-[1vh] ${shortList ? 'tv-short-list' : ''}`}
        style={{ flex: layoutConfig.timerFlex }}>
        <div className="flex items-center justify-center max-w-full gap-[1vw] font-bold uppercase tracking-wider mb-[0.5vh] text-[min(2.8vh,3.2vw)]">
          <span data-testid="tv-level" className="truncate text-[var(--accent-400)]">
            {isBreak ? t('display.break') : label}
          </span>
          {timerState.status !== 'running' && (
            <span className="text-amber-300">{t(timerState.status === 'paused' ? 'display.clockPaused' : 'timer.stopped')}</span>
          )}
          {isLastHand && <span className="text-amber-300">{t('game.lastHand')}</span>}
          {isBubble && <span className="text-red-300">{t('bubble.bubble')}</span>}
          {isHandForHand && <span className="text-red-300">{t('display.handForHand')}</span>}
        </div>

        {/* Blinds */}
        {currentLevel.type === 'level' && (
          <div className="max-w-full text-center">
            <p data-testid="tv-blinds" className="font-bold tabular-nums whitespace-nowrap tracking-wide leading-none" style={blindsStyle}>
              {blinds}
            </p>
            {currentLevel.ante != null && currentLevel.ante > 0 && (
              <p className="text-gray-300 font-semibold text-[min(3vh,4vw)]">
                {t('display.ante')} {currentLevel.ante.toLocaleString(language)}
              </p>
            )}
          </div>
        )}
        {isBreak && label !== t('display.break') && (
          <p className="max-w-[94vw] truncate text-amber-300 font-semibold text-[min(6vh,6vw)]" title={label}>{label}</p>
        )}

        {/* Timer */}
        <p data-testid="tv-time" data-status={timerState.status} className={`font-mono font-bold tabular-nums whitespace-nowrap leading-none ${
          isCountdown
            ? 'text-red-500 animate-countdown-pulse'
            : timerState.status === 'paused'
            ? 'text-yellow-400 opacity-80'
            : remaining <= 0
            ? 'text-gray-500'
            : 'animate-timer-glow'
        }`} style={timerStyle}>
          {time}
        </p>

        {/* Progress bar */}
        <div className="w-[min(80vw,105vh)] h-[1vh] bg-gray-800 rounded-full overflow-hidden mt-[0.8vh]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isBreak
                ? 'bg-gradient-to-r from-amber-600 to-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]'
                : ''
            }`}
            style={{
              width: `${pct}%`,
              ...(isBreak ? {} : {
                background: 'linear-gradient(to right, var(--accent-600), var(--accent-400))',
                boxShadow: `0 0 10px var(--accent-glow)`,
              }),
            }}
          />
        </div>

        {/* Next level */}
        {layoutConfig.showNextLevel && nextLevel && (
          <div className="max-w-full text-center mt-[0.6vh] text-[min(2.5vh,3vw)]">
            <span className="text-gray-400 uppercase tracking-wider">{t('display.nextLevel')}: </span>
            {nextLevel.type === 'break' ? (
              <span className="text-amber-300 font-semibold">{t('display.break')} ({formatTime(nextLevel.durationSeconds)})</span>
            ) : (
              <span className="text-gray-200 font-semibold">
                {getBlindsText(nextLevel, t, language)} ({formatTime(nextLevel.durationSeconds)})
              </span>
            )}
          </div>
        )}
      </div>

      {/* Separator + SECONDARY AREA — rotates between screens (bottom area) */}
      {layoutConfig.showSecondary && (
        <>
          <div className="border-t border-gray-800/60" />
          <div data-testid="tv-secondary" className="min-h-0 overflow-hidden px-[2vw] py-[0.6vh] animate-fade-in" style={{ flex: layoutConfig.secondaryFlex }} key={activeSecondary}>
            {activeSecondary === 'players' && (
              <PlayersScreen players={players} page={page} perPage={playersPerPage} />
            )}
            {activeSecondary === 'stats' && (
              <StatsScreen
                prizePoolAdjust={payout}
                players={players}
                levels={levels}
                currentLevelIndex={timerState.currentLevelIndex}
                remainingSeconds={timerState.remainingSeconds}
                buyIn={buyIn}
                rebuy={rebuy}
                addOn={addOn}
                bounty={bounty}
                averageStack={averageStack}
                tournamentElapsed={tournamentElapsed}
                activePlayerCount={activePlayerCount}
                totalPlayerCount={totalPlayerCount}
                currency={currency}
              />
            )}
            {activeSecondary === 'payout' && (
              <PayoutScreen
                players={players}
                buyIn={buyIn}
                payout={payout}
                rebuy={rebuy}
                addOn={addOn}
                isBubble={isBubble}
                currency={currency}
              />
            )}
            {activeSecondary === 'schedule' && (
              <ScheduleScreen levels={levels} currentLevelIndex={timerState.currentLevelIndex} />
            )}
            {activeSecondary === 'chips' && chipConfig && (
              <ChipsScreen chipConfig={chipConfig} colorUpMap={colorUpMap ?? new Map()} currentLevelIndex={timerState.currentLevelIndex} levels={levels} />
            )}
            {activeSecondary === 'seating' && (
              <SeatingScreen page={page} perPage={tablesPerPage} players={players} dealerIndex={dealerIndex} tables={tables} showDealerBadges={showDealerBadges} />
            )}
            {activeSecondary === 'highlights' && highlights && (
              <SeasonHighlights rows={highlights} leagueName={leagueName} />
            )}
            {activeSecondary === 'league' && leagueName && leagueStandings && (
              <LeagueScreen leagueName={leagueName} standings={leagueStandings} />
            )}
            {activeSecondary === 'sponsor' && branding && (
              <div className="h-full flex flex-col items-center justify-center gap-4 px-8 text-center animate-fade-in" data-testid="display-sponsor">
                {branding.logoDataUrl && (
                  <img src={branding.logoDataUrl} alt="" className="max-h-[45%] max-w-[50%] object-contain" />
                )}
                {branding.clubName && (
                  <p className="font-bold text-gray-100" style={{ fontSize: 'clamp(1.75rem, 4vw, 3.5rem)' }}>{branding.clubName}</p>
                )}
                {branding.sponsorText && (
                  <p className="text-gray-300 max-w-4xl" style={{ fontSize: 'clamp(1.1rem, 2.4vw, 2rem)' }}>{branding.sponsorText}</p>
                )}
              </div>
            )}
            {activeSecondary === 'sidepot' && sidePotData && (
              <SidePotScreen data={sidePotData} />
            )}
          </div>
        </>
      )}

      {/* Ticker banner */}
      {layoutConfig.showTicker && <TickerBanner items={tickerItems} />}

      {/* Bottom bar: rotation hint */}
      {layoutConfig.showRotationHint && slides.length > 1 && (
        <div className="px-6 py-1 border-t border-gray-800/60 text-center">
          <p className="text-gray-400 text-2xs">
            {rotationPaused ? t('display.pinned') : t('display.rotationHint', { n: rotationIntervalMs / 1000 })}
            <span className="hidden sm:inline"> · ← → {t('display.navigate')} · P {t('display.pauseKey')}</span>
          </p>
        </div>
      )}
    </div>
  );
}
