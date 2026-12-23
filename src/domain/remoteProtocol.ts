import { parseCurrency, type Currency, type RemoteRole } from './types';

/** Alphabet without confusable characters (no I, O, 0, 1) */
const PEER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_ID_LENGTH = 8;
const PEER_PREFIX = 'PKR-';

/** Generate a readable peer ID like "PKR-X7K3MN2P" */
export function generatePeerId(): string {
  let id = '';
  const array = new Uint8Array(PEER_ID_LENGTH);
  crypto.getRandomValues(array);
  for (let i = 0; i < PEER_ID_LENGTH; i++) {
    id += PEER_ALPHABET[array[i]! % PEER_ALPHABET.length];
  }
  return PEER_PREFIX + id;
}

// ---------------------------------------------------------------------------
// HMAC-SHA256 authentication (M31)
// ---------------------------------------------------------------------------

const SECRET_BYTES = 16;
/** Max age for a signed message timestamp (30 seconds) */
export const MAX_MESSAGE_AGE_MS = 30_000;

/** Maximum simultaneous controller connections */
export const MAX_CONTROLLERS = 4;
/** Maximum simultaneous display connections */
export const MAX_DISPLAYS = 8;
/** Separate from the lists of individually approved devices. */
export const MAX_SPECTATORS = 8;

/** Generate a 16-byte random secret, returned as URL-safe base64 */
export function generateSecret(): string {
  const bytes = new Uint8Array(SECRET_BYTES);
  crypto.getRandomValues(bytes);
  // Convert to base64 (URL-safe: replace + → -, / → _)
  const b64 = btoa(String.fromCharCode(...bytes));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Import a base64 secret into a CryptoKey for HMAC operations */
export async function importHmacKey(secretB64: string): Promise<CryptoKey> {
  // Reverse URL-safe base64
  const b64 = secretB64.replace(/-/g, '+').replace(/_/g, '/');
  const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** Sign a payload string with HMAC-SHA256, returning hex digest */
export async function signMessage(key: CryptoKey, payload: string): Promise<string> {
  const encoded = new TextEncoder().encode(payload);
  const sig = await crypto.subtle.sign('HMAC', key, encoded);
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Verify an HMAC-SHA256 signature against a payload */
export async function verifyMessage(key: CryptoKey, payload: string, signature: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
  const sigBytes = new Uint8Array(signature.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  const encoded = new TextEncoder().encode(payload);
  return crypto.subtle.verify('HMAC', key, sigBytes, encoded);
}

/** Build the canonical payload string for HMAC: "type:action:timestamp" */
export function buildHmacPayload(action: string, ts: number, payload?: Record<string, unknown>): string {
  const payloadStr = payload ? JSON.stringify(payload, Object.keys(payload).sort()) : '';
  return `command:${action}:${ts}:${payloadStr}`;
}

// ---------------------------------------------------------------------------
// Rate limiting (M32)
// ---------------------------------------------------------------------------

/** Max message size in bytes */
export const MAX_MESSAGE_SIZE = 1024;
/** Max commands per second */
const MAX_COMMANDS_PER_SECOND = 10;

/** Sliding-window rate limiter */
export class RateLimiter {
  private timestamps: number[] = [];
  private windowMs: number;
  private maxCount: number;

  constructor(maxPerSecond: number = MAX_COMMANDS_PER_SECOND) {
    this.windowMs = 1000;
    this.maxCount = maxPerSecond;
  }

  /** Returns true if the request is allowed, false if throttled */
  allow(): boolean {
    const now = Date.now();
    // Evict timestamps older than the window
    this.timestamps = this.timestamps.filter((t) => now - t < this.windowMs);
    if (this.timestamps.length >= this.maxCount) {
      return false;
    }
    this.timestamps.push(now);
    return true;
  }

  /** Reset the limiter */
  reset(): void {
    this.timestamps = [];
  }
}

// ---------------------------------------------------------------------------
// Versioned, role-specific invitations. The host never restores old shared keys.
// ---------------------------------------------------------------------------

export const REMOTE_STATE_CONTRACT_VERSION = 3;
export type SessionRole = RemoteRole | 'display';
export type TransportRole = SessionRole | 'spectator';

export function clearHostSession(): void {
  try {
    sessionStorage.removeItem('poker-remote-peerId');
    sessionStorage.removeItem('poker-remote-secret');
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function buildRemoteUrl(peerId: string, secret: string, role: RemoteRole): string {
  return window.location.origin + import.meta.env.BASE_URL + '#remote=' + peerId
    + '&s=' + secret + '&role=' + role + '&v=' + REMOTE_STATE_CONTRACT_VERSION;
}

export function buildDisplayUrl(peerId: string, secret: string): string {
  return window.location.origin + import.meta.env.BASE_URL + '#display=' + peerId
    + '&s=' + secret + '&v=' + REMOTE_STATE_CONTRACT_VERSION;
}

export function buildSpectatorUrl(peerId: string, secret: string): string {
  return window.location.origin + import.meta.env.BASE_URL + '#watch=' + peerId
    + '&s=' + secret + '&v=' + REMOTE_STATE_CONTRACT_VERSION;
}

const TOKEN = /^[A-Za-z0-9_-]{22}$/;
const PEER = /^PKR-[A-HJ-NP-Z2-9]{8}$/;

function invite(hash: string, kind: 'remote' | 'display' | 'watch') {
  if (!hash.startsWith('#' + kind + '=') || hash.length > 150) return null;
  const params = new URLSearchParams(hash.slice(1));
  const peerId = params.get(kind);
  const secret = params.get('s');
  if (params.get('v') !== String(REMOTE_STATE_CONTRACT_VERSION)
    || !peerId || !PEER.test(peerId) || !secret || !TOKEN.test(secret)
    || params.size !== (kind === 'remote' ? 4 : 3)) return null;
  return { peerId, secret, role: params.get('role') };
}

export function parseRemoteHash(hash: string) {
  const result = invite(hash, 'remote');
  if (!result) return null;
  const { peerId, secret, role } = result;
  if (role !== 'admin' && role !== 'viewer' && role !== 'cashier') return null;
  return { peerId, secret, role: role as RemoteRole };
}

export function parseDisplayHash(hash: string) {
  const result = invite(hash, 'display');
  return result ? { peerId: result.peerId, secret: result.secret } : null;
}

export function parseSpectatorHash(hash: string) {
  const result = invite(hash, 'watch');
  return result ? { peerId: result.peerId, secret: result.secret } : null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function isToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value);
}

function isSignature(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export interface HelloMessage {
  type: 'hello';
  version: number;
  role: TransportRole;
  device: string | null;
  hmac: string;
}

export function isHelloMessage(msg: unknown): msg is HelloMessage {
  return isRecord(msg) && Object.keys(msg).length === 5 && msg.type === 'hello'
    && msg.version === REMOTE_STATE_CONTRACT_VERSION
    && (msg.role === 'admin' || msg.role === 'viewer' || msg.role === 'display' || msg.role === 'cashier' || (msg.role === 'spectator' && msg.device === null))
    && (msg.device === null || isToken(msg.device))
    && isSignature(msg.hmac);
}

/** Every proof and command binds both peers, the host-issued role and a fresh channel nonce. */
export function channelContext(host: string, peer: string, role: TransportRole, device: string | null, nonce: string): string {
  return JSON.stringify([REMOTE_STATE_CONTRACT_VERSION, host, peer, role, device, nonce]);
}

/** A consumed invitation cannot be used to reconnect directly. */
export async function deviceKey(invitation: CryptoKey, context: string): Promise<CryptoKey> {
  const bytes = await crypto.subtle.sign('HMAC', invitation, new TextEncoder().encode('device:' + context));
  return crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** Commands sent from Controller → Host */
export interface RemoteCommand {
  type: 'command';
  action:
    | 'play'
    | 'pause'
    | 'toggle'
    | 'next'
    | 'prev'
    | 'reset'
    | 'call-the-clock'
    | 'advanceDealer'
    | 'toggleSound'
    | 'eliminatePlayer'
    | 'rebuyPlayer'
    | 'addOnPlayer'
    | 'togglePaid'
    | 'skipBreak'
    | 'extendBreak'
    | 'requestState';
  payload?: Record<string, unknown> | undefined;
}

/** Compact player info sent in RemoteState (short field names for message size) */
export interface RemotePlayerInfo {
  /** Player ID (needed for commands) */
  id: string;
  /** Display name (truncated to 15 chars for size) */
  n: string;
  /** 'a' = active, 'e' = eliminated */
  s: 'a' | 'e';
  /** Current rebuy count */
  r: number;
  /** Has add-on */
  ao: boolean;
  canRebuy?: boolean | undefined;
  /** Open amount this entry still has to pay (payment tracking, v7.6.0+) */
  o?: number | undefined;
}

/** State updates sent from Host → Controller */
export interface RemoteState {
  type: 'state';
  version: number;
  /** Contract version for mismatch detection across app versions */
  _v: number;
  data: {
    timerStatus: 'running' | 'paused' | 'finished';
    remainingSeconds: number;
    currentLevelIndex: number;
    levelLabel: string;
    smallBlind: number;
    bigBlind: number;
    ante?: number | undefined;
    activePlayerCount: number;
    totalPlayerCount: number;
    isBubble: boolean;
    tournamentName?: string | undefined;
    soundEnabled?: boolean | undefined;
    /** Compact player list for remote player management */
    players?: RemotePlayerInfo[] | undefined;
    payments?: { id: string; n: string; o: number }[] | undefined;
    /** Whether bounty is enabled (controller needs for eliminator selection) */
    bountyEnabled?: boolean | undefined;
    /** Whether rebuy phase is currently active */
    rebuyActive?: boolean | undefined;
    /** Whether add-on window is currently open */
    addOnWindowOpen?: boolean | undefined;
    /** Prize pool in currency units */
    prizePool?: number | undefined;
    currency?: Currency | undefined;
    /** Average stack in big blinds (1 decimal) */
    avgStackBB?: number | undefined;
    /** Tournament elapsed time in seconds */
    elapsedSeconds?: number | undefined;
    /** Next level description, e.g. "Level 5: 200/400" or "Pause 10 Min" */
    nextLevelLabel?: string | undefined;
    /** Whether current level is a break */
    isBreak?: boolean | undefined;
    /** Whether players are in the money */
    isItm?: boolean | undefined;
  };
}

/** Valid command actions for whitelist validation */
const VALID_COMMAND_ACTIONS: ReadonlySet<RemoteCommand['action']> = new Set([
  'play', 'pause', 'toggle', 'next', 'prev', 'reset',
  'call-the-clock', 'advanceDealer', 'toggleSound',
  'eliminatePlayer', 'rebuyPlayer', 'addOnPlayer', 'togglePaid',
  'skipBreak', 'extendBreak',
  'requestState',
]);


export type SignedCommand = RemoteCommand & { id: number; ts: number; hmac: string };

export function commandPayload(context: string, cmd: RemoteCommand & { id: number; ts: number }): string {
  return context + ':' + cmd.id + ':' + buildHmacPayload(cmd.action, cmd.ts, cmd.payload);
}

function isPlayerId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 128;
}

export function isSignedCommand(msg: unknown): msg is SignedCommand {
  if (!isRecord(msg) || msg.type !== 'command' || !VALID_COMMAND_ACTIONS.has(msg.action as RemoteCommand['action'])
    || !isSignature(msg.hmac) || !Number.isSafeInteger(msg.ts) || !Number.isSafeInteger(msg.id)
    || Number(msg.id) <= 0 || Object.keys(msg).length !== (msg.payload === undefined ? 5 : 6)) return false;
  const p = msg.payload;
  switch (msg.action) {
    case 'eliminatePlayer':
      return isRecord(p) && Object.keys(p).length === 2 && isPlayerId(p.playerId)
        && (p.eliminatedBy === null || (isPlayerId(p.eliminatedBy) && p.eliminatedBy !== p.playerId));
    case 'rebuyPlayer':
    case 'togglePaid':
      return isRecord(p) && Object.keys(p).length === 1 && isPlayerId(p.playerId);
    case 'addOnPlayer':
      return isRecord(p) && Object.keys(p).length === 2 && isPlayerId(p.playerId) && p.hasAddOn === true;
    case 'extendBreak':
      return isRecord(p) && Object.keys(p).length === 1 && typeof p.seconds === 'number'
        && Number.isInteger(p.seconds) && p.seconds > 0 && p.seconds <= 600;
    default:
      return p === undefined;
  }
}

export function permits(role: TransportRole, action: RemoteCommand['action']): boolean {
  if (role === 'spectator' || !VALID_COMMAND_ACTIONS.has(action)) return false;
  if (action === 'requestState') return role !== 'display';
  if (action === 'togglePaid') return role === 'cashier';
  return role === 'admin';
}

/** A shared link has its own allowlist. Even level labels can contain private text. */
export type SpectatorState = Pick<RemoteState['data'],
  'timerStatus' | 'remainingSeconds' | 'smallBlind' | 'bigBlind' | 'activePlayerCount' | 'totalPlayerCount'
> & { ante: number; isBreak: boolean };

export function isSpectatorState(data: unknown): data is SpectatorState {
  const amount = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  return isRecord(data) && Object.keys(data).length === 8
    && (data.timerStatus === 'paused' || data.timerStatus === 'running' || data.timerStatus === 'finished')
    && typeof data.isBreak === 'boolean'
    && [data.remainingSeconds, data.smallBlind, data.bigBlind, data.ante].every(amount)
    && [data.activePlayerCount, data.totalPlayerCount].every(v => amount(v) && Number.isSafeInteger(v));
}

export function spectatorState(state: RemoteState['data']) {
  const data: SpectatorState = {
    timerStatus: state.timerStatus, remainingSeconds: state.remainingSeconds,
    smallBlind: state.smallBlind, bigBlind: state.bigBlind, ante: state.ante ?? 0,
    isBreak: state.isBreak ?? false, activePlayerCount: state.activePlayerCount, totalPlayerCount: state.totalPlayerCount,
  };
  return isSpectatorState(data) ? { type: 'watch', version: REMOTE_STATE_CONTRACT_VERSION, data } : null;
}

/** Scoreboard for individually approved controllers. Only the cashier sees outstanding payments. */
export function stateForRole(state: RemoteState['data'], role: RemoteRole): RemoteState {
  const data: RemoteState['data'] = {
    timerStatus: state.timerStatus, remainingSeconds: state.remainingSeconds,
    currentLevelIndex: state.currentLevelIndex, levelLabel: state.levelLabel,
    smallBlind: state.smallBlind, bigBlind: state.bigBlind, ante: state.ante,
    activePlayerCount: state.activePlayerCount, totalPlayerCount: state.totalPlayerCount,
    isBubble: state.isBubble, tournamentName: state.tournamentName, prizePool: state.prizePool, currency: state.currency,
    avgStackBB: state.avgStackBB, elapsedSeconds: state.elapsedSeconds,
    nextLevelLabel: state.nextLevelLabel, isBreak: state.isBreak, isItm: state.isItm,
  };
  if (role === 'admin') {
    data.soundEnabled = state.soundEnabled;
    data.bountyEnabled = state.bountyEnabled;
    data.rebuyActive = state.rebuyActive;
    data.addOnWindowOpen = state.addOnWindowOpen;
    data.players = state.players?.filter(p => p.s === 'a').map(({ id, n, s, r, ao, canRebuy }) => ({ id, n, s, r, ao, canRebuy }));
  } else if (role === 'cashier') {
    data.payments = state.players?.map(({ id, n, o }) => ({ id, n, o: o ?? 0 }));
  }
  return { type: 'state', version: REMOTE_STATE_CONTRACT_VERSION, _v: REMOTE_STATE_CONTRACT_VERSION, data };
}

export function isRemoteState(value: unknown, role: RemoteRole): value is RemoteState['data'] {
  if (!isRecord(value)) return false;
  const numeric = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const integer = (v: unknown) => numeric(v) && Number.isSafeInteger(v);
  const optionalBool = (v: unknown) => v === undefined || typeof v === 'boolean';
  return (value.timerStatus === 'paused' || value.timerStatus === 'running' || value.timerStatus === 'finished')
    && numeric(value.remainingSeconds) && integer(value.currentLevelIndex) && typeof value.levelLabel === 'string'
    && numeric(value.smallBlind) && numeric(value.bigBlind) && integer(value.activePlayerCount)
    && integer(value.totalPlayerCount) && typeof value.isBubble === 'boolean'
    && (value.currency === undefined || parseCurrency(value.currency) === value.currency)
    && [value.ante, value.prizePool, value.avgStackBB, value.elapsedSeconds].every(v => v === undefined || numeric(v))
    && [value.tournamentName, value.nextLevelLabel].every(v => v === undefined || typeof v === 'string')
    && [value.isBreak, value.isItm, value.soundEnabled, value.bountyEnabled, value.rebuyActive, value.addOnWindowOpen].every(optionalBool)
    && (value.players === undefined || (role === 'admin' && Array.isArray(value.players)
      && value.players.every(p => isRecord(p) && isPlayerId(p.id) && typeof p.n === 'string' && p.s === 'a'
        && integer(p.r) && typeof p.ao === 'boolean' && optionalBool(p.canRebuy) && p.o === undefined)))
    && (value.payments === undefined || (role === 'cashier' && Array.isArray(value.payments)
      && value.payments.every(p => isRecord(p) && isPlayerId(p.id) && typeof p.n === 'string' && numeric(p.o))));
}
