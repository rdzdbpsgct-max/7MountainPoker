export interface Level {
  id: string;
  type: 'level' | 'break';
  durationSeconds: number;
  smallBlind?: number | undefined;
  bigBlind?: number | undefined;
  ante?: number | undefined;
  label?: string | undefined;
}

export interface Player {
  id: string;
  name: string;
  rebuys: number;
  addOn: boolean;
  status: 'active' | 'eliminated';
  placement: number | null;
  eliminatedBy: string | null;
  knockouts: number;
  rankBonus?: number | undefined;
  chips?: number | undefined;
  /** Last tracked stack, for correcting an accidental elimination. */
  chipsBeforeElimination?: number | undefined;
  /** Number of re-entries this player has used */
  reEntryCount?: number | undefined;
  /** Original player ID when this is a re-entry instance */
  originalPlayerId?: string | undefined;
  /** Epoch ms when this player was eliminated */
  eliminatedAt?: number | undefined;
  /** Timestamps (epoch ms) of each rebuy taken */
  rebuyTimestamps?: number[] | undefined;
  /** Mystery prize paid to the eliminating player for this entry. */
  mysteryBountyAward?: number | undefined;
  /** Fixed or mystery awards. Progressive amounts derive from eliminatedBy links. */
  bountyEarned?: number | undefined;
  /** Agreed payout from a deal/chop (overrides computed payout) */
  dealPayout?: number | undefined;
  /** Money this player has already paid in (buy-in, bounty, rebuys, add-on). */
  paidAmount?: number | undefined;
}

export type PayoutMode = 'percent' | 'euro';

export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'SEK';

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€', USD: '$', GBP: '£', CHF: 'CHF', SEK: 'kr',
};

const VALID_CURRENCIES: readonly string[] = ['EUR', 'USD', 'GBP', 'CHF', 'SEK'];

export function parseCurrency(value: unknown): Currency {
  if (typeof value === 'string' && VALID_CURRENCIES.includes(value)) return value as Currency;
  return 'EUR';
}

export interface PayoutEntry {
  place: number;
  value: number;
}

export interface PayoutConfig {
  mode: PayoutMode;
  entries: PayoutEntry[];
  /** Keep a user-selected distribution even when it matches the current default. */
  manualSplit?: boolean | undefined;
  /** House fee in percent of the gross pool (0–50). */
  rakePercent?: number | undefined;
  /** Fixed house fee per entry (buy-in, re-entry, rebuy). */
  rakePerEntry?: number | undefined;
  /** Money added to the pool by the host/sponsor. */
  addedMoney?: number | undefined;
  /** Guaranteed prize pool — the host tops up any shortfall. */
  guarantee?: number | undefined;
}

export type RebuyLimitType = 'levels' | 'time';

export interface RebuyConfig {
  enabled: boolean;
  limitType: RebuyLimitType;
  /** When limitType === 'levels': rebuy allowed up to this play-level number */
  levelLimit: number;
  /** When limitType === 'time': rebuy period in seconds */
  timeLimit: number;
  /** Cost per rebuy in EUR (defaults to buyIn) */
  rebuyCost: number;
  /** Chips received per rebuy (defaults to startingChips) */
  rebuyChips: number;
  /** Max rebuys per player (undefined = unlimited) */
  maxRebuysPerPlayer?: number | undefined;
  /** When true, rebuy money is tracked as a separate pot instead of adding to prize pool */
  separatePot?: boolean | undefined;
  /** When true, eliminated players can re-enter the tournament with a fresh buy-in */
  reEntryEnabled?: boolean | undefined;
  /** Maximum number of re-entries per player (undefined = unlimited) */
  maxReEntries?: number | undefined;
}

export interface AddOnConfig {
  enabled: boolean;
  /** Cost per add-on in EUR (defaults to buyIn) */
  cost: number;
  /** Chips received per add-on (defaults to startingChips) */
  chips: number;
}

export interface BountyConfig {
  enabled: boolean;
  amount: number;
  type: 'fixed' | 'mystery' | 'progressive';
  mysteryPool?: number[] | undefined;
}

export interface ChipDenomination {
  id: string;
  value: number;
  color: string;
  label: string;
}

export interface ColorUpEntry {
  levelIndex: number;
  denomId: string;
}

export interface ChipConfig {
  enabled: boolean;
  colorUpEnabled: boolean;
  denominations: ChipDenomination[];
  colorUpSchedule: ColorUpEntry[];
}

export type AnteMode = 'standard' | 'bigBlindAnte';

export interface LateRegistrationConfig {
  enabled: boolean;
  /** Late registration allowed until this play-level number */
  levelLimit: number;
}

export interface MultiTableConfig {
  enabled: boolean;
  /** Default seats per table when creating new tables */
  seatsPerTable: number;
  /** Dissolve a table when its active player count drops to this threshold or below */
  dissolveThreshold: number;
  /** Automatically balance tables after each elimination */
  autoBalanceOnElimination: boolean;
  /** Redraw seats randomly when the final table forms. Default: true */
  finalTableRedraw?: boolean | undefined;
}

export interface TournamentConfig {
  fieldLimit?: 20 | 48 | 96 | undefined;
  waitingNames?: string[] | undefined;
  desk?: import('./desk').Desk | undefined;
  name: string;
  levels: Level[];
  anteEnabled: boolean;
  anteMode: AnteMode;
  players: Player[];
  dealerIndex: number;
  payout: PayoutConfig;
  rebuy: RebuyConfig;
  addOn: AddOnConfig;
  bounty: BountyConfig;
  chips: ChipConfig;
  buyIn: number;
  currency: Currency;
  startingChips: number;
  lateRegistration?: LateRegistrationConfig | undefined;
  leagueId?: string | undefined;
  seriesId?: string | undefined;
  multiTable?: MultiTableConfig | undefined;
  tables?: Table[] | undefined;
}

export type DisplayScreenId =
  | 'players'
  | 'stats'
  | 'payout'
  | 'schedule'
  | 'chips'
  | 'seating'
  | 'league'
  | 'highlights';

export interface DisplayScreenConfig {
  id: DisplayScreenId;
  enabled: boolean;
}

export type DisplayLayout = 'standard' | 'compact' | 'timer-only' | 'ultra-large';

/** Club branding shown on the TV display (all optional) */
export interface DisplayBranding {
  clubName?: string | undefined;
  tagline?: string | undefined;
  /** Small PNG/JPEG/WebP data URL (scaled to max 256 px) */
  logoDataUrl?: string | undefined;
  /** Text for the sponsor/club slide in the rotation */
  sponsorText?: string | undefined;
  /** Burn-in protection: shift the display by a few pixels. Default: on */
  burnInShift?: boolean | undefined;
}

export type AccentColor = 'emerald' | 'blue' | 'purple' | 'red' | 'amber' | 'cyan';

export type BackgroundImage = 'none' | 'felt-green' | 'felt-blue' | 'felt-red' | 'casino' | 'dark-wood' | 'abstract' | 'midnight' | 'sunset';

export interface Settings {
  soundEnabled: boolean;
  /** Output selection to restore after a master mute. */
  mutedOutput?: 'tone' | 'voice' | 'both' | undefined;
  countdownEnabled: boolean;
  autoAdvance: boolean;
  largeDisplay: boolean;
  voiceEnabled: boolean;
  /** Master volume 0–100 (percent). Default: 100. */
  volume: number;
  /** Call-the-Clock countdown duration in seconds. Default: 30. */
  callTheClockSeconds: number;
  /** Background image/pattern. Default: 'none'. */
  backgroundImage?: BackgroundImage | undefined;
  /** User-defined custom alerts/announcements. */
  customAlerts?: AlertConfig[] | undefined;
  /** Which secondary screens to show in TV Display Mode. undefined = all enabled. */
  displayScreens?: DisplayScreenConfig[] | undefined;
  /** Rotation interval for TV Display Mode secondary screens in seconds. Default: 15. */
  displayRotationInterval?: number | undefined;
  /** Display layout for TV mode. Default: 'standard'. */
  displayLayout?: DisplayLayout | undefined;
  /** Club branding for TV mode (logo, name, tagline, sponsor slide). */
  displayBranding?: DisplayBranding | undefined;
  /** Per-category audio toggles. All default to true. */
  audioCategories?: {
    voice: boolean;
    effects: boolean;
    countdown: boolean;
    alerts: boolean;
  } | undefined;
  /** Single-key game shortcuts (Space, N, V, …). Default: true. Can be disabled (WCAG 2.1.4). */
  keyboardShortcutsEnabled?: boolean | undefined;
}

export interface TournamentCheckpoint {
  tournamentId?: string | undefined;
  version: 1;
  /** Schema version for checkpoint compatibility checks. Bumped when checkpoint shape changes. */
  schemaVersion?: number | undefined;
  config: TournamentConfig;
  settings: Settings;
  timer: {
    currentLevelIndex: number;
    remainingSeconds: number;
    /** Running time at savedAt. Older checkpoints only have a level position. */
    elapsedSeconds?: number | undefined;
    levelStartSeconds?: number | undefined;
    /** True when the clock was running at save time (enables "continue with elapsed time"). */
    wasRunning?: boolean | undefined;
  };
  savedAt: string; // ISO timestamp
  /** Tournament event log (optional, populated from v6.5.0+) */
  events?: TournamentEvent[] | undefined;
}

export interface RegisteredPlayer {
  /** Optional local display name shared by historical aliases. */
  profileName?: string | undefined;
  id: string;
  name: string;
  createdAt: string; // ISO timestamp
  lastPlayedAt: string; // ISO timestamp
}

/** Local cash ledger for one entry. All amounts are integer cents. */
export interface EntryPaymentCents {
  entryId?: string | undefined;
  buyIn: number;
  rebuys: number;
  addOn: number;
  bounty: number;
  due: number;
  paid: number;
  open: number;
}

export interface PlayerResult {
  name: string;
  place: number;
  payout: number;
  rebuys: number;
  addOn: boolean;
  knockouts: number;
  bountyEarned: number;
  netBalance: number;
  /** Costs across all entries, including bounty fees. Missing on legacy results. */
  totalCost?: number | undefined;
  /** Recorded cash payments. Missing means unknown, including shared results. */
  paidAmount?: number | undefined;
  /** Local payments per entry. Never included in shared links. */
  ledgerId?: string | undefined;
  entryPayments?: EntryPaymentCents[] | undefined;
  /** First entry plus any re-entries. */
  entryCount?: number | undefined;
  /** Number of add-ons across all entries. */
  addOnCount?: number | undefined;
  /** Name of the player who eliminated this one (last elimination) */
  eliminatedBy?: string | undefined;
}

export interface TournamentResult {
  desk?: import('./desk').Desk | undefined;
  id: string;
  name: string;
  date: string; // ISO timestamp
  playerCount: number;
  buyIn: number;
  prizePool: number;
  players: PlayerResult[];
  bountyEnabled: boolean;
  bountyAmount: number;
  bountyType?: BountyConfig['type'] | undefined;
  /** Tournament currency for display. Defaults to EUR for old results. */
  currency?: Currency | undefined;
  rebuyEnabled: boolean;
  totalRebuys: number;
  addOnEnabled: boolean;
  totalAddOns: number;
  elapsedSeconds: number;
  levelsPlayed: number;
  leagueId?: string | undefined;
  /** Cost per rebuy in EUR (fallback: buyIn for old results) */
  rebuyCost?: number | undefined;
  /** Cost per add-on in EUR (fallback: buyIn for old results) */
  addOnCost?: number | undefined;
  /** Separate rebuy pot amount (only set when RebuyConfig.separatePot is true) */
  rebuyPot?: number | undefined;
  /** Full event log for the tournament (optional, populated from v6.5.0+) */
  events?: TournamentEvent[] | undefined;
  /** Snapshot of tournament config for cloning (optional, populated from v7.0.0+) */
  configSnapshot?: TournamentConfig | undefined;
  /** Whether the tournament ended via a deal/chop agreement */
  dealApplied?: boolean | undefined;
  /** House fee taken from the pool (v7.6.0+) */
  rake?: number | undefined;
  /** Money added by the host/sponsor (v7.6.0+) */
  addedMoney?: number | undefined;
  /** Shortfall covered by the host because of a guarantee (v7.6.0+) */
  guaranteeTopUp?: number | undefined;
}

export interface PlayerStat {
  name: string;
  tournaments: number;
  wins: number;
  cashes: number;
  totalPayout: number;
  totalCost: number;
  netBalance: number;
  avgPlace: number;
  bestPlace: number;
  knockouts: number;
}

export interface PointEntry {
  place: number;
  points: number;
}

export interface PointSystem {
  entries: PointEntry[];
}

export interface Season {
  id: string;
  name: string;           // e.g. "Saison 2025/26"
  startDate: string;      // ISO date
  endDate?: string | undefined;       // ISO date, undefined = ongoing
}

export type TiebreakerCriterion = 'avgPlace' | 'wins' | 'headToHead' | 'lastResult' | 'cashes';

export interface TiebreakerConfig {
  /** Ordered list of tiebreaker criteria applied when points are equal */
  criteria: TiebreakerCriterion[];
}

export interface LeagueCorrection {
  id: string;
  playerName: string;
  /** Positive = bonus, negative = penalty */
  points: number;
  reason: string;
  date: string; // ISO date
}

export type RankingAlgorithm = 'points' | 'elo' | 'weightedPoints';

export interface EloConfig {
  /** Starting ELO rating. Default: 1200 */
  startRating: number;
  /** K-factor. Default: 32 */
  kFactor: number;
}

export interface WeightedPointsConfig {
  /** Decay factor per tournament (0–1). Default: 0.9 */
  decayFactor: number;
}

export interface HeadToHeadEntry {
  /** How often playerA finished above playerB */
  wins: number;
  /** How often playerB finished above playerA */
  losses: number;
  /** Total times both appeared in same game day */
  meetings: number;
  /** wins / meetings, or null if no meetings */
  winRate: number | null;
}

export interface HeadToHeadMatrix {
  /** Ordered list of player names (row/column labels) */
  players: string[];
  /** matrix[i][j] = playerA(players[i]) vs playerB(players[j]) */
  matrix: (HeadToHeadEntry | null)[][];
}

export interface League {
  id: string;
  name: string;
  pointSystem: PointSystem;
  createdAt: string; // ISO timestamp
  /** Optional tournament defaults stored with this league */
  defaultConfig?: Partial<TournamentConfig> | undefined;
  /** League seasons for grouping game days */
  seasons?: Season[] | undefined;
  /** Currently active season ID */
  activeSeasonId?: string | undefined;
  /** Tiebreaker configuration for equal points */
  tiebreaker?: TiebreakerConfig | undefined;
  /** Manual point corrections (bonus/penalty) */
  corrections?: LeagueCorrection[] | undefined;
  /** Ranking algorithm for standings computation */
  rankingAlgorithm?: RankingAlgorithm | undefined;
  /** ELO configuration (only used when rankingAlgorithm === 'elo') */
  eloConfig?: EloConfig | undefined;
  /** Weighted points config (only used when rankingAlgorithm === 'weightedPoints') */
  weightedPointsConfig?: WeightedPointsConfig | undefined;
  /** Minimum game days to appear in standings (absolute count) */
  minParticipation?: number | undefined;
  /** Only the best N game-day results count (drop results); 0/undefined = all */
  countBestResults?: number | undefined;
  /** Top N places qualify (e.g. for a final table); 0/undefined = off */
  qualificationSpots?: number | undefined;
}

export interface LeagueStanding {
  name: string;
  points: number;
  tournaments: number;
  wins: number;
  cashes: number;
  avgPlace: number;
  bestPlace: number;
}

export interface ExtendedLeagueStanding extends LeagueStanding {
  totalCost: number;
  totalPayout: number;
  netBalance: number;
  /** Participation rate 0–1 (gameDays attended / total gameDays) */
  participationRate: number;
  knockouts: number;
  /** Sum of manual point corrections */
  corrections: number;
  /** 1-based rank in standings */
  rank: number;
  /** ELO rating (set when rankingAlgorithm === 'elo') */
  eloRating?: number | undefined;
  /** Weighted points (set when rankingAlgorithm === 'weightedPoints') */
  weightedPoints?: number | undefined;
  /** Whether player meets minimum participation threshold */
  meetsMinParticipation?: boolean | undefined;
  /** Points not counted because only the best N results count */
  droppedPoints?: number | undefined;
  /** Within the qualification spots (league.qualificationSpots) */
  qualified?: boolean | undefined;
  /** Live: status in the currently running league tournament (undefined = not playing today) */
  liveStatus?: 'active' | 'eliminated' | undefined;
  /** Live: final place in today's tournament (only set when eliminated) */
  livePlace?: number | undefined;
  /** Live: points from today's tournament — final when eliminated, guaranteed minimum while active */
  livePoints?: number | undefined;
  /** Live: rank movement vs. standings before today's tournament (positive = moved up, undefined = new in table) */
  rankChange?: number | undefined;
}

export interface GameDayParticipant {
  /** Optional non-financial bonuses from game night, fixed at round end. */
  nightBonus?: number | undefined;
  name: string;
  place: number;
  points: number;
  buyIn: number;
  rebuys: number;
  addOnCost: number;
  payout: number;
  /** Recorded separately from prize money so knockouts do not count as cashes. */
  bountyEarned?: number | undefined;
  /** Prize money plus bounties minus costs across all entries. */
  netBalance: number;
  /** Number of players eliminated by this player */
  knockouts?: number | undefined;
  /** Name of the player who eliminated this one (for nemesis statistics) */
  eliminatedBy?: string | undefined;
  /** When true, this player is a guest and may be excluded from overall standings */
  isGuest?: boolean | undefined;
  /** Optional link to RegisteredPlayer for stable identity */
  registeredPlayerId?: string | undefined;
}

export interface GameDay {
  id: string;
  leagueId: string;
  seasonId?: string | undefined;
  date: string;           // ISO date
  label?: string | undefined;         // e.g. "Spieltag 5"
  /** Link to the automatically saved TournamentResult */
  tournamentResultId?: string | undefined;
  participants: GameDayParticipant[];
  totalPrizePool: number;
  totalBuyIns: number;
  /** totalBuyIns - totalPrizePool (cash balance for this game day) */
  cashBalance: number;
  currency?: Currency | undefined;
  notes?: string | undefined;
  venue?: string | undefined;
}

export type TableStatus = 'active' | 'dissolved';

export interface Seat {
  /** 1-based seat number */
  seatNumber: number;
  /** Player ID occupying this seat, or null if empty */
  playerId: string | null;
  /** When true, this seat cannot be assigned to players during distribution/balancing */
  locked?: boolean | undefined;
}

export interface Table {
  id: string;
  name: string;
  /** Maximum number of seats at this table */
  maxSeats: number;
  /** Seat assignments (length === maxSeats) */
  seats: Seat[];
  /** Whether this table is active or has been dissolved */
  status: TableStatus;
  /** Seat number of the dealer at this table (null if no dealer) */
  dealerSeat: number | null;
}

export type TableMoveReason = 'balance' | 'dissolution' | 'final-table' | 'late-registration' | 'manual';

export interface TableMove {
  playerId: string;
  playerName: string;
  fromTableId: string;
  fromTableName: string;
  fromSeat: number;
  toTableId: string;
  toTableName: string;
  toSeat: number;
  reason: TableMoveReason;
  /** Epoch ms when the move occurred */
  timestamp: number;
}

export interface SidePot {
  /** Pot amount in chips */
  amount: number;
  /** Number of players eligible for this pot */
  eligiblePlayers: number;
  /** Display label: "Main Pot" or "Side Pot 1", etc. */
  label: string;
}

// ---------------------------------------------------------------------------
// Side-Pot Calculator (advanced)
// ---------------------------------------------------------------------------

export type PlayerPotStatus = 'active' | 'all-in' | 'folded';

export interface PlayerPotInput {
  id: string;
  name: string;
  invested: number;
  status: PlayerPotStatus;
}

export interface PotResult {
  /** An uncalled amount goes straight back to the sole contributor. */
  type: 'main' | 'side' | 'return';
  /** 0-based index: 0 = main pot, 1 = side pot 1, etc. */
  index: number;
  amount: number;
  /** IDs of players eligible to win this pot */
  eligiblePlayerIds: string[];
  /** Names of players eligible to win this pot */
  eligiblePlayerNames: string[];
}

export interface SidePotCalculationResult {
  pots: PotResult[];
  total: number;
  warnings: string[];
}

/** Winner assignment for a single pot */
export interface PotWinnerAssignment {
  potIndex: number;
  /** IDs of the winner(s) — multiple = split pot */
  winnerIds: string[];
}

/** Payout for a single player after resolving all pots */
export interface PlayerPayout {
  playerId: string;
  playerName: string;
  /** Total amount invested in the hand */
  invested: number;
  /** Total payout received from all pots */
  payout: number;
  /** Net result: payout - invested */
  net: number;
  /** Breakdown per pot: pot index → amount won from that pot */
  perPot: { potIndex: number; amount: number }[];
}

/** Result of resolving winners for all pots */
export interface SidePotPayoutResult {
  payouts: PlayerPayout[];
  /** Odd chips that couldn't be evenly split (remainder per pot) */
  oddChips: { potIndex: number; remainder: number; awardedTo: string }[];
  total: number;
}

// ---------------------------------------------------------------------------
// Custom Alert Engine
// ---------------------------------------------------------------------------

export type AlertTrigger =
  | 'level_start'
  | 'time_remaining'
  | 'break_start'
  | 'player_count';

export interface AlertConfig {
  id: string;
  enabled: boolean;
  trigger: AlertTrigger;
  /** For 'level_start': which level (0-based) */
  levelIndex?: number | undefined;
  /** For 'time_remaining': seconds before level end */
  secondsBefore?: number | undefined;
  /** For 'player_count': target count */
  playerCount?: number | undefined;
  /** Template with {level}, {bigBlind}, {smallBlind}, {ante}, {players} */
  text: string;
  voice: boolean;
  sound: 'beep' | 'chime' | 'none';
}

// ---------------------------------------------------------------------------
// Custom Audio
// ---------------------------------------------------------------------------

/** A custom audio file uploaded by the user */
export interface CustomAudioFile {
  id: string;
  /** Human-readable name (e.g. "My Level Change Sound") */
  name: string;
  /** MIME type (audio/mpeg, audio/wav, etc.) */
  mimeType: string;
  /** File size in bytes */
  sizeBytes: number;
  /** The audio data as an ArrayBuffer */
  data: ArrayBuffer;
  createdAt: string; // ISO timestamp
}

/** Maps an announcement key to a custom audio file */
export interface CustomAudioMapping {
  id: string;
  /** The announcement key (e.g. 'shuffle-up', 'level-change', 'break-start') */
  announcementKey: string;
  /** The custom audio file ID */
  audioFileId: string;
  /** Language this mapping applies to ('de' | 'en' | 'all') */
  language: 'de' | 'en' | 'all';
}

export type TimerStatus = 'stopped' | 'running' | 'paused';

export interface TimerState {
  currentLevelIndex: number;
  remainingSeconds: number;
  /** Total time the clock has run, sampled at the same instant as remainingSeconds. */
  elapsedSeconds?: number | undefined;
  /** Accumulated running time when entering this level, independent of clock corrections. */
  levelStartSeconds?: number | undefined;
  status: TimerStatus;
  /** Epoch ms when the timer was last started/resumed */
  startedAt: number | null;
  /** Seconds remaining at the moment the timer was last started/resumed */
  remainingAtStart: number | null;
}

// ─── Tournament Event Log ───────────────────────────────────────────────────

export type TournamentEventType =
  | 'level_start'
  | 'level_skip_forward'
  | 'level_skip_backward'
  | 'timer_paused'
  | 'timer_resumed'
  | 'player_eliminated'
  | 'player_reinstated'
  | 'rebuy_taken'
  | 'addon_taken'
  | 'late_registration'
  | 're_entry'
  | 'dealer_advanced'
  | 'table_move'
  | 'table_dissolved'
  | 'call_the_clock_started'
  | 'call_the_clock_expired'
  | 'break_extended'
  | 'break_skipped'
  | 'tournament_started'
  | 'tournament_finished'
  | 'deal_accepted';

export interface TournamentEvent {
  id: string;
  type: TournamentEventType;
  timestamp: number;
  levelIndex: number;
  data: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Tournament Series
// ---------------------------------------------------------------------------

export type SeriesRankingMode = 'points' | 'netBalance' | 'avgPlace';

export type RemoteRole = 'admin' | 'viewer' | 'cashier';

export interface TournamentSeries {
  id: string;
  name: string;
  startDate: string;          // ISO date
  endDate?: string | undefined;           // ISO date
  /** Ordered list of linked TournamentResult IDs */
  tournamentIds: string[];
  /** Point system — reuses the same PointSystem type as leagues */
  pointSystem: PointSystem;
  /** How "Player of the Series" is determined */
  rankingMode: SeriesRankingMode;
  /** Minimum tournaments played to qualify for standings */
  minTournaments?: number | undefined;
  notes?: string | undefined;
  createdAt: string;          // ISO timestamp
}

export interface SeriesStanding {
  name: string;
  points: number;
  tournaments: number;
  wins: number;
  cashes: number;
  avgPlace: number;
  bestPlace: number;
  totalCost: number;
  totalPayout: number;
  netBalance: number;
  knockouts: number;
  rank: number;
  /** true when player met minTournaments threshold */
  qualified: boolean;
}
