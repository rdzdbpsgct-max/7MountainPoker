import { publicFields } from './desk';
import { validHighlights, type SeasonHighlight } from './career';
import type {
  TimerState,
  Level,
  ChipConfig,
  ChipDenomination,
  Player,
  PayoutConfig,
  RebuyConfig,
  AddOnConfig,
  BountyConfig,
  Table,
  ExtendedLeagueStanding,
  PotResult,
  PlayerPayout,
  DisplayScreenConfig,
  DisplayBranding,
  DisplayLayout,
  Currency,
} from './types';

// ---------------------------------------------------------------------------
// Display-State payload — everything the TV window needs to render DisplayMode
// ---------------------------------------------------------------------------

export type DisplayStanding = Pick<ExtendedLeagueStanding, 'rank' | 'name' | 'points' | 'corrections' | 'qualified' |
  'wins' | 'tournaments' | 'liveStatus' | 'livePlace' | 'livePoints' | 'rankChange'>;

export interface DisplayStatePayload {
  timerState: TimerState;
  levels: Level[];
  chipConfig?: ChipConfig | undefined;
  /** Serialized colorUpMap — Map cannot be structured-cloned reliably across browsers */
  colorUpSchedule?: { levelIndex: number; denoms: ChipDenomination[] }[] | undefined;
  tournamentName: string;
  activePlayerCount: number;
  totalPlayerCount: number;
  isBubble: boolean;
  isLastHand: boolean;
  isHandForHand: boolean;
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
  leagueName?: string | undefined;
  highlights?: SeasonHighlight[] | undefined;
  leagueStandings?: DisplayStanding[] | undefined;
  /** Side pot calculator data for TV display (only present when calculator is active) */
  sidePotData?: { pots: PotResult[]; total: number; payouts?: PlayerPayout[] | undefined } | undefined;
  /** Which secondary screens to show (user-configured). undefined = all enabled. */
  displayScreens?: DisplayScreenConfig[] | undefined;
  /** Rotation interval in seconds. undefined = default 15. */
  displayRotationInterval?: number | undefined;
  /** Display layout variant. undefined = 'standard'. */
  displayLayout?: DisplayLayout | undefined;
  branding?: DisplayBranding | undefined;
  /** Currency code for display. undefined = 'EUR'. */
  currency?: Currency | undefined;
}

// ---------------------------------------------------------------------------
// Message types sent from Admin → TV window
// ---------------------------------------------------------------------------

export const DISPLAY_CONTRACT_NAME = 'display-sync' as const;
export const DISPLAY_CONTRACT_VERSION = 1 as const;

type DisplayTick = Pick<TimerState, 'remainingSeconds' | 'status' | 'currentLevelIndex'>;

export function applyDisplayTick(state: DisplayStatePayload | null, tick: DisplayTick): DisplayStatePayload | null {
  if (!state?.levels[tick.currentLevelIndex]) return state;
  const previous = state.timerState;
  if (previous.status === tick.status && previous.currentLevelIndex === tick.currentLevelIndex
    && previous.remainingSeconds === tick.remainingSeconds) return state;
  const { remainingSeconds, currentLevelIndex, status } = tick;
  return { ...state, timerState: { ...previous, remainingSeconds, currentLevelIndex, status } };
}

interface ClockPayload {
  durationSeconds: number;
  remainingSeconds?: number | undefined;
  soundEnabled: boolean;
  voiceEnabled: boolean;
}
export type DisplayClock = Omit<ClockPayload, 'remainingSeconds'> & { endsAt: number };

export function displayClockMessage(clock: DisplayClock | null, now = Date.now()): DisplayMessage {
  if (!clock || clock.endsAt <= now) return withDisplayContract({ type: 'call-the-clock-dismiss' });
  // Only the director plays audio. Keep both flags for older display clients.
  const { durationSeconds } = clock;
  const remainingSeconds = Math.min(durationSeconds, (clock.endsAt - now) / 1000);
  return withDisplayContract({ type: 'call-the-clock', payload: { durationSeconds, remainingSeconds, soundEnabled: false, voiceEnabled: false } });
}

// Transport a relative duration, as an external device may have a different system clock.
export function receiveDisplayClock({ durationSeconds, remainingSeconds }: ClockPayload): DisplayClock {
  return { durationSeconds, endsAt: Date.now() + (remainingSeconds ?? durationSeconds) * 1000,
    soundEnabled: false, voiceEnabled: false };
}

type DisplayMessageBody =
  | { type: 'full-state'; payload: DisplayStatePayload }
  | { type: 'timer-tick'; payload: DisplayTick }
  | { type: 'call-the-clock'; payload: ClockPayload }
  | { type: 'call-the-clock-dismiss' }
  | { type: 'request-state' }
  | { type: 'close' };

export type DisplayMessage = DisplayMessageBody & {
  contract: typeof DISPLAY_CONTRACT_NAME;
  version: typeof DISPLAY_CONTRACT_VERSION;
};

// Imported schedules and seating plans can carry extra fields at any depth.
function displayField(key: string, value: unknown) {
  if (key === 'netBalance' || key === 'dealPayout' || key === 'payments' || key === 'mysteryPool') return undefined;
  return publicFields(key, value);
}

function containsPrivateField(value: unknown, depth = 0): boolean {
  if (!isRecord(value)) return false;
  return depth > 12 || Object.entries(value).some(([key, child]) =>
    (child !== undefined && displayField(key, child) === undefined) || containsPrivateField(child, depth + 1));
}

function highlightsEnabled(screens: unknown) {
  return Array.isArray(screens) && screens.some(s => s?.id === 'highlights' && s.enabled === true);
}

export function withDisplayContract(msg: DisplayMessageBody): DisplayMessage {
  if (msg.type === 'full-state') {
    const snapshot = { ...msg.payload };
    if (!highlightsEnabled(snapshot.displayScreens)) delete snapshot.highlights;
    // Both transports use the same public JSON representation. Never mutate the checkpoint.
    msg = { type: 'full-state', payload: JSON.parse(JSON.stringify(snapshot, displayField)) };
  } else if (msg.type === 'timer-tick') {
    const { remainingSeconds, status, currentLevelIndex } = msg.payload;
    msg = { type: 'timer-tick', payload: { remainingSeconds, status, currentLevelIndex } };
  } else if (msg.type === 'call-the-clock') {
    const { durationSeconds, remainingSeconds, soundEnabled, voiceEnabled } = msg.payload;
    msg = { type: 'call-the-clock', payload: { durationSeconds, remainingSeconds, soundEnabled, voiceEnabled } };
  }
  return {
    ...msg,
    contract: DISPLAY_CONTRACT_NAME,
    version: DISPLAY_CONTRACT_VERSION,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const nonnegative = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const clock = (v: unknown) => isRecord(v) && nonnegative(v.remainingSeconds)
  && Number.isSafeInteger(v.currentLevelIndex) && nonnegative(v.currentLevelIndex)
  && (v.status === 'running' || v.status === 'paused' || v.status === 'stopped');

function validFullState(v: unknown) {
  return isRecord(v) && clock(v.timerState) && typeof v.tournamentName === 'string'
    && Array.isArray(v.levels) && v.levels.length > 0 && isRecord(v.timerState)
    && Number(v.timerState.currentLevelIndex) < v.levels.length
    && v.levels.every(l => isRecord(l) && nonnegative(l.durationSeconds) && (l.type === 'level' || l.type === 'break'))
    && Array.isArray(v.players) && v.players.every(p => isRecord(p) && typeof p.id === 'string'
      && typeof p.name === 'string' && (p.status === 'active' || p.status === 'eliminated')
      && p.paidAmount === undefined && p.dealPayout === undefined)
    && [v.activePlayerCount, v.totalPlayerCount, v.averageStack, v.buyIn, v.tournamentElapsed, v.dealerIndex].every(nonnegative)
    && isRecord(v.payout) && Array.isArray(v.payout.entries) && isRecord(v.rebuy) && isRecord(v.addOn) && isRecord(v.bounty)
    && (v.tables === undefined || (Array.isArray(v.tables) && v.tables.every(t => isRecord(t) && Array.isArray(t.seats))))
    && (v.displayScreens === undefined || (Array.isArray(v.displayScreens) &&
      v.displayScreens.every(s => isRecord(s) && typeof s.id === 'string' && typeof s.enabled === 'boolean')))
    && (v.displayLayout === undefined || ['standard', 'compact', 'ultra-large', 'timer-only'].includes(String(v.displayLayout)))
    && (v.highlights === undefined || (highlightsEnabled(v.displayScreens) && validHighlights(v.highlights)))
    && !containsPrivateField(v)
    && (v.leagueStandings === undefined || (Array.isArray(v.leagueStandings) && v.leagueStandings.every(s =>
      isRecord(s) && typeof s.name === 'string' && Number.isFinite(s.points) && s.netBalance === undefined)))
    && (v.colorUpSchedule === undefined || (Array.isArray(v.colorUpSchedule) && v.colorUpSchedule.every(e => isRecord(e) && Array.isArray(e.denoms))));
}

export function isDisplayMessage(value: unknown): value is DisplayMessage {
  if (!isRecord(value)) return false;
  if (value.contract !== DISPLAY_CONTRACT_NAME) return false;
  if (value.version !== DISPLAY_CONTRACT_VERSION) return false;
  if (typeof value.type !== 'string') return false;

  switch (value.type) {
    case 'full-state':
      return validFullState(value.payload);
    case 'timer-tick':
      return clock(value.payload) && isRecord(value.payload)
        && Object.keys(value.payload).every(k => ['status', 'remainingSeconds', 'currentLevelIndex'].includes(k));
    case 'call-the-clock':
      return isRecord(value.payload)
        && Object.keys(value.payload).every(k => ['durationSeconds', 'remainingSeconds', 'soundEnabled', 'voiceEnabled'].includes(k))
        && nonnegative(value.payload.durationSeconds)
        && (value.payload.remainingSeconds === undefined || (nonnegative(value.payload.remainingSeconds)
          && Number(value.payload.remainingSeconds) <= Number(value.payload.durationSeconds)))
        && typeof value.payload.soundEnabled === 'boolean'
        && typeof value.payload.voiceEnabled === 'boolean';
    case 'call-the-clock-dismiss':
    case 'request-state':
    case 'close':
      return true;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Channel helpers
// ---------------------------------------------------------------------------

const CHANNEL_NAME = 'poker-timer-sync';

export function createDisplayChannel(): BroadcastChannel {
  return new BroadcastChannel(CHANNEL_NAME);
}

export function sendDisplayMessage(channel: BroadcastChannel, msg: DisplayMessage): void {
  try {
    channel.postMessage(msg);
  } catch {
    // Channel may be closed
  }
}

// ---------------------------------------------------------------------------
// Serialization helpers for colorUpMap
// ---------------------------------------------------------------------------

export function serializeColorUpMap(
  map: Map<number, ChipDenomination[]> | undefined,
): { levelIndex: number; denoms: ChipDenomination[] }[] | undefined {
  if (!map || map.size === 0) return undefined;
  return Array.from(map.entries()).map(([levelIndex, denoms]) => ({ levelIndex, denoms }));
}

export function deserializeColorUpMap(
  schedule: { levelIndex: number; denoms: ChipDenomination[] }[] | undefined,
): Map<number, ChipDenomination[]> | undefined {
  if (!schedule || schedule.length === 0) return undefined;
  return new Map(schedule.map(({ levelIndex, denoms }) => [levelIndex, denoms]));
}
