import type PeerType from 'peerjs';
import type { DataConnection } from 'peerjs';
import { isDisplayMessage, type DisplayMessage } from './displayChannel';
import {
  MAX_CONTROLLERS, MAX_DISPLAYS, MAX_SPECTATORS, MAX_MESSAGE_AGE_MS, MAX_MESSAGE_SIZE,
  REMOTE_STATE_CONTRACT_VERSION as VERSION, RateLimiter, generatePeerId, generateSecret,
  channelContext, clearHostSession, commandPayload, deviceKey, importHmacKey,
  isHelloMessage, isRecord, isRemoteState, isSignedCommand, isSpectatorState, isToken, permits,
  signMessage, spectatorState, stateForRole, verifyMessage,
} from './remoteProtocol';
import type { RemoteCommand, RemoteState, SessionRole, SignedCommand, SpectatorState, TransportRole } from './remoteProtocol';

export * from './remoteProtocol';

type Peer = InstanceType<typeof PeerType>;
export type HostStatus = 'initializing' | 'ready' | 'connected' | 'error';
export type ControllerStatus = 'connecting' | 'confirming' | 'connected' | 'reconnecting' | 'error' | 'denied';

export interface RemoteDevice {
  id: string;
  role: SessionRole;
  status: 'pending' | 'connected' | 'offline';
}

export interface RemoteAccess {
  invitations: Record<SessionRole, string>;
  devices: RemoteDevice[];
  spectators: { secret: string; count: number } | null;
  setSpectatorsEnabled: (enabled: boolean) => void;
  approve: (id: string) => void;
  revoke: (id: string) => void;
  renew: () => void;
}

interface RemoteHostCallbacks {
  onCommand: (cmd: RemoteCommand) => void;
  onStatusChange: (status: HostStatus) => void;
  onAccessChange?: (access: RemoteAccess) => void;
  onPairingRequest?: () => void;
  onError?: (error: string) => void;
}

interface Connection {
  conn: DataConnection;
  nonce: string;
  context: string;
  verifying: boolean;
  grant?: Grant;
  deadline: number;
  lastId: number;
  queue: Promise<void>;
}

interface Grant {
  rateLimiter: RateLimiter;
  role: SessionRole;
  id: string;
  key: CryptoKey;
  approved: boolean;
  active?: Connection | undefined;
}

const INVITATION_MS = 10 * 60_000;
const STALE_MS = 10 * 60_000;
const MAX_CONNECTIONS = MAX_CONTROLLERS + MAX_DISPLAYS;

function parse(raw: unknown, limit: number): unknown {
  try {
    if (typeof raw !== 'string' || raw.length > limit || new TextEncoder().encode(raw).length > limit) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function close(conn: DataConnection) {
  try { conn.close(); } catch { /* Already closed */ }
}

function send(conn: DataConnection, msg: unknown) {
  if (!conn.open) return;
  try {
    void Promise.resolve(conn.send(JSON.stringify(msg))).catch(() => close(conn));
  } catch {
    close(conn);
  }
}

/** Host grants live only for this tournament tab. Refreshing or exiting ends all grants. */
export class RemoteHost {
  private peer: Peer | null = null;
  private destroyed = false;
  private callbacks: RemoteHostCallbacks;
  private _status: HostStatus = 'initializing';
  private _peerId = generatePeerId();
  private invitations = { admin: generateSecret(), cashier: generateSecret(), viewer: generateSecret(), display: generateSecret() };
  private expires = Date.now() + INVITATION_MS;
  private spectators: { secret: string; channels: Set<Connection> } | null = null;
  private grants = new Map<string, Grant>();
  private connections = new Set<Connection>();
  private keepalive: ReturnType<typeof setInterval>;
  private snapshot?: RemoteState['data'];
  private displaySnapshot: (() => DisplayMessage[]) | undefined;

  constructor(callbacks: RemoteHostCallbacks) {
    this.callbacks = callbacks;
    clearHostSession();
    this.keepalive = setInterval(() => this.tick(), 10_000);
    void this.init();
  }

  get peerId() { return this._peerId; }
  get status() { return this._status; }
  get connected() { return this.controllerCount > 0; }

  get controllerCount() {
    return [...this.grants.values()].filter(g => g.role !== 'display' && g.approved && g.active).length;
  }

  get displayCount() {
    return [...this.grants.values()].filter(g => g.role === 'display' && g.approved && g.active).length;
  }

  get access(): RemoteAccess {
    return {
      invitations: { ...this.invitations },
      spectators: this.spectators && { secret: this.spectators.secret, count: this.spectators.channels.size },
      setSpectatorsEnabled: enabled => this.setSpectatorsEnabled(enabled),
      devices: [...this.grants.values()].map(({ role, id, approved, active }) => ({
        role, id, status: !approved ? 'pending' : active ? 'connected' : 'offline',
      })),
      approve: id => this.approve(id),
      revoke: id => this.revoke(id),
      renew: () => this.renew(),
    };
  }

  setDisplaySnapshot(provider: (() => DisplayMessage[]) | undefined) {
    this.displaySnapshot = provider;
  }

  private notify() {
    if (this.destroyed) return;
    if (this._status !== 'error') this._status = this.connected ? 'connected' : 'ready';
    this.callbacks.onStatusChange(this._status);
    this.callbacks.onAccessChange?.(this.access);
  }

  private setSpectatorsEnabled(enabled: boolean) {
    if (this.destroyed || enabled === !!this.spectators) return;
    if (enabled && this._status !== 'ready' && this._status !== 'connected') return;
    const previous = this.spectators;
    this.spectators = enabled ? { secret: generateSecret(), channels: new Set() } : null;
    // Invalidate the link before closing channels, including any handshake still in flight.
    previous?.channels.forEach(c => this.deny(c));
    this.notify();
  }

  private renew() {
    this.invitations = { admin: generateSecret(), cashier: generateSecret(), viewer: generateSecret(), display: generateSecret() };
    this.expires = Date.now() + INVITATION_MS;
    for (const grant of this.grants.values()) {
      if (!grant.approved) this.revoke(grant.id);
    }
    this.notify();
  }

  private async init() {
    try {
      const { default: Peer } = await import('peerjs');
      if (this.destroyed) return;
      const peer = new Peer(this._peerId);
      this.peer = peer;
      peer.on('open', () => {
        if (this.peer !== peer) return;
        this._status = 'ready';
        this.notify();
      });
      peer.on('connection', conn => {
        if (this.peer !== peer || this.connections.size >= MAX_CONNECTIONS * 2) return close(conn);
        this.listen(conn);
      });
      peer.on('error', err => {
        if (this.peer !== peer) return;
        if (err.type === 'unavailable-id' && !this.grants.size) {
          this.peer = null;
          peer.destroy();
          this._peerId = generatePeerId();
          this.renew();
          void this.init();
          return;
        }
        this._status = 'error';
        if (this.spectators) this.setSpectatorsEnabled(false);
        else this.notify();
        this.callbacks.onError?.('Connection error');
      });
      peer.on('disconnected', () => {
        if (this.peer === peer && !peer.destroyed) {
          try { peer.reconnect(); } catch { /* Already reconnecting */ }
        }
      });
    } catch {
      this._status = 'error';
      this.notify();
    }
  }

  private listen(conn: DataConnection) {
    const channel: Connection = {
      conn, nonce: generateSecret(), context: '', verifying: false,
      deadline: Date.now() + 15_000, lastId: 0, queue: Promise.resolve(),
    };
    this.connections.add(channel);
    const challenge = () => send(conn, { type: 'challenge', version: VERSION, nonce: channel.nonce });
    conn.on('close', () => this.drop(channel));
    conn.on('error', () => this.drop(channel));
    conn.on('data', raw => {
      if (!this.live(channel)) return this.drop(channel);
      const msg = parse(raw, MAX_MESSAGE_SIZE);
      if (this.spectators?.channels.has(channel)) {
        // Spectators never get a device grant or reach the command dispatcher.
        if (isRecord(msg) && msg.type === 'pong') channel.deadline = Date.now() + STALE_MS;
        return;
      }
      if (!channel.grant) {
        if (channel.verifying || !isHelloMessage(msg)) return this.deny(channel);
        channel.verifying = true;
        void this.authenticate(channel, msg).catch(() => this.deny(channel));
        return;
      }
      const { grant } = channel;
      if (!grant.approved || grant.active !== channel) return;
      if (isRecord(msg) && msg.type === 'pong') {
        channel.deadline = Date.now() + STALE_MS;
      } else if (isSignedCommand(msg) && permits(grant.role, msg.action) && grant.rateLimiter.allow()) {
        // Keep delivery order even when Web Crypto resolves out of order.
        channel.queue = channel.queue.then(() => this.dispatch(channel, grant, msg)).catch(() => this.drop(channel));
      }
    });
    if (conn.open) challenge();
    else conn.on('open', challenge);
  }

  private live(c: Connection) {
    return !this.destroyed && c.conn.open && this.connections.has(c) && Date.now() < c.deadline;
  }

  private drop(c: Connection) {
    if (!this.connections.delete(c)) return;
    if (this.spectators?.channels.delete(c)) this.notify();
    if (c.grant?.active === c) {
      c.grant.active = undefined;
      if (!c.grant.approved) this.grants.delete(c.grant.id);
      this.notify();
    }
    close(c.conn);
  }

  private deny(c: Connection) {
    send(c.conn, { type: 'denied', version: VERSION });
    this.drop(c);
  }

  private async admitSpectator(c: Connection, proof: string) {
    const session = this.spectators;
    if (!session || session.channels.size >= MAX_SPECTATORS) return this.deny(c);
    const context = channelContext(this.peerId, c.conn.peer, 'spectator', null, c.nonce);
    const key = await importHmacKey(session.secret);
    if (!await verifyMessage(key, 'hello:' + context, proof)) return this.deny(c);
    const hmac = await signMessage(await deviceKey(key, context), 'approved:' + context);
    if (!this.live(c)) return this.drop(c);
    if (session !== this.spectators || session.channels.size >= MAX_SPECTATORS) return this.deny(c);
    session.channels.add(c);
    c.deadline = Date.now() + STALE_MS;
    send(c.conn, { type: 'approved', version: VERSION, hmac });
    if (this.snapshot) {
      const current = spectatorState(this.snapshot);
      if (current) send(c.conn, current);
    }
    this.notify();
  }

  private async authenticate(c: Connection, msg: import('./remoteProtocol').HelloMessage) {
    if (msg.role === 'spectator') return this.admitSpectator(c, msg.hmac);
    const paired = msg.device ? this.grants.get(msg.device) : undefined;
    if (msg.device && (!paired?.approved || paired.role !== msg.role)) return this.deny(c);
    // A proposed role selects a distinct host credential. It confers no permissions.
    const role = paired?.role ?? msg.role;
    const invitation = this.invitations[role];
    const key = paired?.key ?? await importHmacKey(invitation);
    c.context = channelContext(this.peerId, c.conn.peer, role, msg.device, c.nonce);
    if (!await verifyMessage(key, 'hello:' + c.context, msg.hmac)) return this.deny(c);
    const nextKey = paired?.key ?? await deviceKey(key, c.context);
    if (!this.live(c)) return this.drop(c);

    if (paired) {
      if (this.grants.get(paired.id) !== paired) return this.deny(c);
      if (paired.active) this.drop(paired.active);
      c.grant = paired;
      paired.active = c;
      await this.activate(c, paired);
      return;
    }

    const display = role === 'display';
    const used = [...this.grants.values()].filter(g => (g.role === 'display') === display).length;
    if (used >= (display ? MAX_DISPLAYS : MAX_CONTROLLERS)
      || Date.now() >= this.expires || invitation !== this.invitations[role]) return this.deny(c);
    // Consume this invitation atomically before showing the request. The device
    // must use its derived key to reconnect, even if it kept the original link.
    this.invitations[role] = generateSecret();
    c.grant = { rateLimiter: new RateLimiter(), role, id: c.nonce, key: nextKey, approved: false, active: c };
    c.deadline = Math.min(this.expires, Date.now() + 120_000);
    this.grants.set(c.nonce, c.grant);
    send(c.conn, { type: 'confirm', version: VERSION });
    this.notify();
    this.callbacks.onPairingRequest?.();
  }

  private approve(id: string) {
    const grant = this.grants.get(id);
    if (!grant || grant.approved || !grant.active) return;
    const channel = grant.active;
    void this.activate(channel, grant).catch(() => this.drop(channel));
  }

  private async activate(c: Connection, grant: Grant) {
    const hmac = await signMessage(grant.key, 'approved:' + c.context);
    if (!this.live(c) || this.grants.get(grant.id) !== grant || grant.active !== c) return this.drop(c);
    grant.approved = true;
    c.deadline = Date.now() + STALE_MS;
    send(c.conn, { type: 'approved', version: VERSION, hmac });
    if (grant.role === 'display') {
      this.displaySnapshot?.().forEach(msg => this.sendDisplay(c, msg));
    } else if (this.snapshot) {
      send(c.conn, stateForRole(this.snapshot, grant.role));
    }
    this.notify();
  }

  private revoke(id: string) {
    const grant = this.grants.get(id);
    if (!grant) return;
    this.grants.delete(id);
    if (grant.active) this.deny(grant.active);
    else this.notify();
  }

  private async dispatch(c: Connection, grant: Grant, msg: SignedCommand) {
    if (msg.id <= c.lastId || !await verifyMessage(grant.key, commandPayload(c.context, msg), msg.hmac)) return;
    // Re-check after verification: a device may have been revoked or replaced while waiting.
    if (!this.live(c) || grant.active !== c || this.grants.get(grant.id) !== grant
      || !grant.approved || Math.abs(Date.now() - msg.ts) > MAX_MESSAGE_AGE_MS) return;
    c.lastId = msg.id;
    if (msg.action === 'requestState') {
      if (this.snapshot && grant.role !== 'display') send(c.conn, stateForRole(this.snapshot, grant.role));
      return;
    }
    this.callbacks.onCommand(msg);
  }

  private tick() {
    if (Date.now() >= this.expires) this.renew();
    for (const c of this.connections) {
      if (Date.now() >= c.deadline) this.deny(c);
      else if (c.grant?.approved || this.spectators?.channels.has(c)) send(c.conn, { type: 'ping' });
    }
  }

  sendState(state: RemoteState['data']) {
    this.snapshot = state;
    if (this.spectators?.channels.size) {
      const current = spectatorState(state);
      if (current) {
        for (const c of this.spectators.channels) {
          if (this.live(c)) send(c.conn, current);
        }
      }
    }
    for (const g of this.grants.values()) {
      if (g.approved && g.active && this.live(g.active) && g.role !== 'display') {
        send(g.active.conn, stateForRole(state, g.role));
      }
    }
  }

  private sendDisplay(c: Connection, msg: DisplayMessage) {
    if (this.live(c) && isDisplayMessage(msg)) send(c.conn, msg);
  }

  sendDisplayState(msg: DisplayMessage) {
    for (const g of this.grants.values()) {
      if (g.approved && g.active && g.role === 'display') this.sendDisplay(g.active, msg);
    }
  }

  destroy() {
    this.destroyed = true;
    clearInterval(this.keepalive);
    this.grants.clear();
    this.spectators?.channels.forEach(c => this.deny(c));
    this.spectators = null;
    for (const c of this.connections) this.drop(c);
    const peer = this.peer;
    this.peer = null;
    peer?.destroy();
  }
}

interface RemoteControllerCallbacks {
  onState?: (state: RemoteState['data']) => void;
  onSpectatorState?: (state: SpectatorState) => void;
  onDisplay?: (message: DisplayMessage) => void;
  onStatusChange: (status: ControllerStatus) => void;
  onCode?: (code: string) => void;
  onVersionMismatch?: (remoteVersion: number) => void;
}

/** Shared authenticated transport for phones, cross-device TVs and spectators. */
export class RemoteController {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: RemoteControllerCallbacks;
  private host: string;
  private role: TransportRole;
  private secret: string;
  private key?: CryptoKey;
  private device: string | null = null;
  private context = '';
  private status: ControllerStatus = 'connecting';
  private attempts = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  private sequence = 0;
  private queue = Promise.resolve();

  constructor(host: string, callbacks: RemoteControllerCallbacks, secret: string, role: TransportRole) {
    this.callbacks = callbacks;
    this.host = host;
    this.role = role;
    this.secret = secret;
    void this.connect();
  }

  private setStatus(status: ControllerStatus) {
    this.status = status;
    this.callbacks.onStatusChange(status);
  }

  private async connect() {
    try {
      const { default: Peer } = await import('peerjs');
      if (this.destroyed || this.peer) return;
      const peer = new Peer();
      this.peer = peer;
      this.timer = setTimeout(() => this.reconnect(peer), 20_000);
      peer.on('open', id => {
        if (this.peer !== peer || this.conn) return;
        const conn = peer.connect(this.host, { reliable: true });
        this.conn = conn;
        this.listen(conn, peer, id);
      });
      peer.on('error', () => this.reconnect(peer));
      peer.on('disconnected', () => {
        if (this.peer !== peer) return;
        if (!this.conn?.open) this.reconnect(peer);
        else {
          try { peer.reconnect(); } catch { /* Already reconnecting */ }
        }
      });
    } catch {
      if (!this.destroyed) this.setStatus('error');
    }
  }

  private listen(conn: DataConnection, peer: Peer, clientId: string) {
    let incoming = Promise.resolve();
    let context = '';
    let nonce = '';
    let key: CryptoKey | undefined;
    const receive = async (raw: unknown) => {
      if (this.conn !== conn) return;
      const msg = parse(raw, 2_000_000);
      if (!isRecord(msg)) return;
      if (msg.type === 'denied') return this.deny();
      if (this.status !== 'connected') {
        if (msg.version !== VERSION) {
          this.callbacks.onVersionMismatch?.(Number(msg.version));
          return this.deny();
        }
        if (msg.type === 'challenge' && !context && isToken(msg.nonce)) {
          nonce = msg.nonce;
          context = channelContext(this.host, clientId, this.role, this.device, nonce);
          const secret = this.key ?? await importHmacKey(this.secret);
          const hmac = await signMessage(secret, 'hello:' + context);
          key = this.key ?? await deviceKey(secret, context);
          if (this.conn !== conn) return;
          send(conn, { type: 'hello', version: VERSION, role: this.role, device: this.device, hmac });
          return;
        }
        if (msg.type === 'confirm' && this.role !== 'spectator' && key && !this.device) {
          clearTimeout(this.timer);
          this.timer = setTimeout(() => this.deny(), 125_000);
          this.callbacks.onCode?.(nonce.slice(0, 6));
          this.setStatus('confirming');
          return;
        }
        if (msg.type !== 'approved' || !key || typeof msg.hmac !== 'string'
          || !await verifyMessage(key, 'approved:' + context, msg.hmac)) {
          if (this.conn === conn) this.deny();
          return;
        }
        if (this.conn !== conn) return;
        // Shared links must still be enabled on every reconnect. No persistent grant.
        if (this.role !== 'spectator') {
          this.device ??= nonce;
          this.key = key;
          this.secret = '';
          this.context = context;
        }
        this.attempts = 0;
        clearTimeout(this.timer);
        this.setStatus('connected');
        return;
      }
      if (msg.type === 'ping') return send(conn, { type: 'pong' });
      if (msg.version !== VERSION && this.role !== 'display') {
        this.callbacks.onVersionMismatch?.(Number(msg.version));
        return this.deny();
      }
      if (this.role === 'spectator') {
        if (msg.type === 'watch' && isSpectatorState(msg.data)) this.callbacks.onSpectatorState?.(msg.data);
        else this.deny();
      } else if (this.role === 'display') {
        if (isDisplayMessage(msg)) this.callbacks.onDisplay?.(msg);
        else this.deny();
      } else if (msg.type === 'state' && msg._v === VERSION && isRemoteState(msg.data, this.role)) {
        this.callbacks.onState?.(msg.data);
      } else {
        this.deny();
      }
    };
    conn.on('data', raw => {
      incoming = incoming.then(() => receive(raw)).catch(() => {
        if (this.conn === conn) this.deny();
      });
    });
    // A final denial can be queued immediately before the channel closes.
    // Finish handling it before deciding whether this was a transient outage.
    const disconnected = () => { void incoming.then(() => this.reconnect(peer)); };
    conn.on('close', disconnected);
    conn.on('error', disconnected);
  }

  private deny() {
    this.disconnect();
    this.setStatus('denied');
  }

  private disconnect() {
    clearTimeout(this.timer);
    const peer = this.peer;
    this.peer = null;
    this.conn = null;
    peer?.destroy();
  }

  private reconnect(peer: Peer) {
    if (this.destroyed || this.peer !== peer) return;
    this.disconnect();
    if (this.status === 'confirming') return this.deny();
    this.setStatus(this.attempts < 3 ? 'reconnecting' : 'error');
    this.timer = setTimeout(() => void this.connect(), Math.min(30_000, 2000 * 2 ** this.attempts++));
  }

  retry() {
    if (this.destroyed || this.status === 'denied') return;
    this.disconnect();
    this.attempts = 0;
    this.setStatus('connecting');
    void this.connect();
  }

  sendCommand(action: RemoteCommand['action'], payload?: Record<string, unknown>): Promise<void> {
    const { conn, key, context } = this;
    if (!conn?.open || !key || this.status !== 'connected' || !permits(this.role, action)) return Promise.resolve();
    const cmd = { type: 'command' as const, id: ++this.sequence, ts: Date.now(), action, payload };
    this.queue = this.queue.then(async () => {
      const hmac = await signMessage(key, commandPayload(context, cmd));
      if (this.conn === conn) send(conn, { ...cmd, hmac });
    }).catch(() => { if (this.conn === conn) this.deny(); });
    return this.queue;
  }

  destroy() {
    this.destroyed = true;
    this.disconnect();
  }
}
