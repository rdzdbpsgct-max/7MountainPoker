import type { DataConnection, Peer } from 'peerjs';
import {
  deviceKey, generatePeerId, generateSecret, importHmacKey, isRecord, isToken, MAX_MESSAGE_AGE_MS,
  RateLimiter, signMessage, verifyMessage,
} from './remoteProtocol';
import { buildNightInvite, hasTable, mayUse, nightView, portalName, validAction, validNightView } from './nightPortal';
import type { Answer, NightAccess, NightPublic, NightView, PortalAction, Reply, Role } from './nightPortal';

export const NIGHT_CAPACITY = 16;

export interface PortalCallbacks {
  onReply: (name: string, answer: Answer) => void | boolean;
  onReady: (table: number, hand: number) => void;
  onControl?: ((action: 'start' | 'pause') => void) | undefined;
}

export interface NightDevice {
  id: string;
  role: Role | null;
  online: boolean;
  reply: Reply | null;
}

export interface PortalStatus {
  link: string;
  failed: boolean;
  devices: NightDevice[];
}

interface Grant {
  id: string;
  key: CryptoKey;
  role: Role | null;
  link: Channel | null;
  reply: Reply | null;
  expires: number;
}

interface Channel {
  conn: DataConnection;
  nonce: string;
  context: string;
  grant: Grant | null;
  expires: number;
  lastSent: string;
  authorized: boolean;
  sequence: number;
  supportsHandNumber: boolean;
}

const lifetime = 60_000;
const signallingLoss = new Set(['network', 'socket-closed', 'socket-error']);

function close(conn: DataConnection) {
  try { conn.close(); } catch { /* The channel may already be gone. */ }
}

function send(conn: DataConnection, body: unknown) {
  if (!conn.open) return;
  try {
    void Promise.resolve(conn.send(JSON.stringify(body))).catch(() => close(conn));
  } catch { close(conn); }
}

function parse(raw: unknown, limit: number) {
  if (typeof raw !== 'string' || raw.length > limit || new TextEncoder().encode(raw).length > limit) return null;
  try {
    const data: unknown = JSON.parse(raw);
    return isRecord(data) ? data : null;
  } catch { return null; }
}

function challenge(host: string, client: string, nonce: string, id: string | null) {
  return JSON.stringify(['club', 1, host, client, nonce, id]);
}

/** A shared URL only allows a request. Each approved device gets a separate in-memory grant. */
export class NightHost {
  private host = generatePeerId();
  private secret = generateSecret();
  private peer: Peer | null = null;
  private grants = new Map<string, Grant>();
  private channels = new Set<Channel>();
  private live = false;
  private stopped = false;
  private timer: ReturnType<typeof setInterval>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private connectTimeout?: ReturnType<typeof setTimeout>;
  private revision = 0;
  private data: NightPublic;
  private access: NightAccess;
  private actions: PortalCallbacks;
  private update: (status: PortalStatus) => void;

  constructor(data: NightPublic, access: NightAccess, actions: PortalCallbacks, update: (status: PortalStatus) => void) {
    this.data = data;
    this.access = access;
    this.actions = actions;
    this.update = update;
    this.timer = setInterval(() => this.tick(), 10_000);
    void this.open();
  }

  private notify() {
    if (this.stopped) return;
    this.update({
      link: this.live ? buildNightInvite(this.host, this.secret) : '', failed: false,
      devices: Array.from(this.grants.values(), g => ({ id: g.id, role: g.role, online: !!g.link, reply: g.reply })),
    });
  }

  private fail() {
    if (this.stopped) return;
    this.destroy();
    this.update({ link: '', failed: true, devices: [] });
  }

  private async open() {
    try {
      const { default: Peer } = await import('peerjs');
      if (this.stopped) return;
      if (!crypto.subtle) return this.fail();
      const peer = this.peer = new Peer(this.host);
      let retries = 0;
      const waitForOpen = () => {
        clearTimeout(this.connectTimeout);
        this.connectTimeout = setTimeout(() => this.fail(), 20_000);
      };
      waitForOpen();
      peer.on('open', () => {
        clearTimeout(this.connectTimeout);
        clearTimeout(this.retryTimer);
        retries = 0;
        this.live = true;
        this.notify();
      });
      peer.on('connection', conn => {
        if (this.stopped || this.channels.size >= 2 * NIGHT_CAPACITY) return close(conn);
        this.accept(conn);
      });
      peer.on('error', error => {
        // PeerJS reports a socket error before 'disconnected'. Existing RTC channels may still work.
        if (!signallingLoss.has(error.type) && error.type !== 'peer-unavailable' && error.type !== 'webrtc') this.fail();
      });
      peer.on('close', () => this.fail());
      peer.on('disconnected', () => {
        if (this.stopped) return;
        this.live = false;
        this.notify();
        if (retries >= 3) return this.fail();
        clearTimeout(this.connectTimeout);
        this.retryTimer = setTimeout(() => {
          if (this.stopped || peer.destroyed || !peer.disconnected) return;
          waitForOpen();
          try { peer.reconnect(); } catch { this.fail(); }
        }, 1000 * 2 ** retries++);
      });
    } catch { this.fail(); }
  }

  private tick() {
    const now = Date.now();
    for (const c of this.channels) {
      if (c.expires <= now) this.drop(c);
      else if (c.authorized) send(c.conn, { type: 'ping' });
    }
    for (const g of this.grants.values()) if (!g.link && g.expires <= now) this.revoke(g.id);
  }

  private drop(c: Channel, deny = false) {
    if (!this.channels.delete(c)) return;
    if (c.grant?.link === c) {
      c.grant.link = null;
      c.grant.expires = Date.now() + 180_000;
      if (!c.grant.role) this.grants.delete(c.grant.id);
      this.notify();
    }
    if (deny) send(c.conn, { type: 'denied' });
    close(c.conn);
  }

  private active(c: Channel) {
    return this.channels.has(c) && c.conn.open && !this.stopped && c.expires > Date.now();
  }

  private accept(conn: DataConnection) {
    const c: Channel = { conn, grant: null, context: '', nonce: generateSecret(),
      lastSent: '', authorized: false, expires: Date.now() + 20_000, sequence: 0, supportsHandNumber: false };
    this.channels.add(c);
    const start = () => send(conn, { type: 'challenge', nonce: c.nonce });
    if (conn.open) start();
    else conn.on('open', start);
    const rate = new RateLimiter();
    let queue = Promise.resolve();
    conn.on('close', () => this.drop(c));
    conn.on('error', () => this.drop(c));
    conn.on('data', raw => {
      if (!rate.allow()) return;
      const msg = parse(raw, 1024);
      if (!msg) return this.drop(c, true);
      // The peer may close immediately after leaving. Retire only its own grant.
      if (msg.type === 'leave' && c.authorized && c.grant?.link === c) return this.revoke(c.grant.id);
      queue = queue.then(async () => {
        if (!this.active(c)) return;
        if (!c.grant) return this.authenticate(c, msg);
        if (!c.authorized || c.grant.link !== c || !c.grant.role) return;
        if (msg.type === 'pong') c.expires = Date.now() + lifetime;
        else await this.command(c, c.grant, msg);
      }).catch(() => this.drop(c, true));
    });
  }

  private async authenticate(c: Channel, msg: Record<string, unknown>) {
    if (msg.type !== 'hello' || typeof msg.proof !== 'string' || !(msg.id === null || isToken(msg.id))) return this.drop(c, true);
    c.supportsHandNumber = msg.handNumber === true;
    const known = msg.id ? this.grants.get(msg.id) : null;
    if (msg.id && (!known?.role || (!known.link && known.expires <= Date.now()))) return this.drop(c, true);
    const invitation = this.secret;
    const key = known?.key ?? await importHmacKey(invitation);
    c.context = challenge(this.host, c.conn.peer, c.nonce, msg.id);
    if (!await verifyMessage(key, 'join:' + c.context, msg.proof)) return this.drop(c, true);
    const device = known?.key ?? await deviceKey(key, c.context);
    if (!this.active(c)) return;
    if (known) {
      if (!this.grants.has(known.id)) return this.drop(c, true);
      if (known.link) this.drop(known.link);
      known.link = c;
      c.grant = known;
      await this.activate(c, known);
    } else {
      if (this.grants.size >= NIGHT_CAPACITY || invitation !== this.secret) return this.drop(c, true);
      c.grant = { id: c.nonce, role: null, key: device, link: c, reply: null, expires: 0 };
      this.grants.set(c.nonce, c.grant);
      c.expires = Date.now() + 120_000;
      send(c.conn, { type: 'confirm' });
      this.notify();
    }
  }

  private async activate(c: Channel, grant: Grant) {
    const proof = await signMessage(grant.key, 'approved:' + c.context);
    if (!this.active(c) || grant.link !== c) return;
    c.expires = Date.now() + lifetime;
    send(c.conn, { type: 'approved', proof });
    c.authorized = true;
    this.push(grant);
    this.notify();
  }

  approve(id: string, role: Role) {
    const grant = this.grants.get(id);
    if (!grant?.link || grant.role || !this.active(grant.link)) return;
    if (role.kind === 'assistant' && !this.actions.onControl) return;
    if (role.kind === 'table' && !hasTable(this.data, role.table)) return;
    if (role.kind === 'member' && (!portalName(role.name) ||
      !(this.data.tables.some(row => row.includes(role.name)) || this.data.scores.some(s => s.name === role.name)))) return;
    grant.role = role;
    const c = grant.link;
    void this.activate(c, grant).catch(() => this.drop(c, true));
  }

  revoke(id: string) {
    const grant = this.grants.get(id);
    if (!grant) return;
    this.grants.delete(id);
    if (grant.link) this.drop(grant.link, true);
    else this.notify();
  }

  rotate() {
    this.secret = generateSecret();
    for (const g of this.grants.values()) if (!g.role) this.revoke(g.id);
    this.notify();
  }

  decide(id: string, accept: boolean) {
    const g = this.grants.get(id);
    if (!g?.reply || g.reply.status !== 'pending') return;
    const { name, answer } = g.reply;
    const accepted = accept && this.actions.onReply(name, answer) !== false;
    g.reply = { name, answer, status: accepted ? 'accepted' : 'declined' };
    this.push(g);
    this.notify();
  }

  private async command(c: Channel, g: Grant, msg: Record<string, unknown>) {
    const { id, ts, revision, action, proof } = msg;
    if (msg.type !== 'command' || typeof proof !== 'string' || !validAction(action)
      || typeof id !== 'number' || !Number.isSafeInteger(id) || id <= c.sequence
      || typeof ts !== 'number' || !Number.isSafeInteger(ts) || revision !== this.revision) return;
    if (!await verifyMessage(g.key, JSON.stringify([c.context, id, ts, revision, action]), proof)) return;
    if (!this.active(c) || g.link !== c || !g.role || Math.abs(Date.now() - ts) > MAX_MESSAGE_AGE_MS
      || revision !== this.revision || !mayUse(g.role, action, this.data)) return;
    c.sequence = id;
    if (action.kind === 'reply') {
      if (g.reply?.status === 'pending') return;
      g.reply = { name: action.name, answer: action.answer, status: 'pending' };
      this.push(g);
      this.notify();
    } else if (action.kind === 'ready') {
      if (g.role.kind === 'table') this.actions.onReady(g.role.table, action.hand);
    } else this.actions.onControl?.(action.kind);
  }

  private push(g: Grant) {
    const c = g.link;
    if (!c?.authorized || !g.role || !this.active(c)) return;
    const data = nightView(this.data, g.role, this.access, g.reply, this.revision);
    // Version 1 clients reject any unknown field. They still use the monotonic hand ID.
    if (!c.supportsHandNumber) delete data.handNumber;
    if (!validNightView(data)) return this.drop(c, true);
    const current = JSON.stringify(data);
    if (current === c.lastSent) return;
    c.lastSent = current;
    send(c.conn, { type: 'snapshot', data });
  }

  publish(data: NightPublic, access: NightAccess) {
    const changed = this.data.title !== data.title || this.data.date !== data.date;
    if (changed || this.data.playing !== data.playing || this.data.hand !== data.hand ||
      this.data.handOpen !== data.handOpen || this.data.handNumber !== data.handNumber || this.data.clock.running !== data.clock.running ||
      JSON.stringify(this.data.tables) !== JSON.stringify(data.tables)) this.revision++;
    this.data = data;
    this.access = access;
    for (const g of this.grants.values()) {
      if (changed) g.reply = null;
      this.push(g);
    }
    if (changed) this.notify();
  }

  destroy() {
    this.stopped = true;
    clearInterval(this.timer);
    clearTimeout(this.retryTimer);
    clearTimeout(this.connectTimeout);
    for (const c of this.channels) this.drop(c, true);
    this.grants.clear();
    this.peer?.destroy();
    this.peer = null;
  }
}

export interface GuestStatus {
  phase: 'connecting' | 'confirming' | 'connected' | 'reconnecting' | 'denied' | 'error';
  code?: string;
  view?: NightView;
}

export class NightClient {
  private host: string;
  private secret: string;
  private update: (next: GuestStatus) => void;
  private stopped = false;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private key: CryptoKey | null = null;
  private id: string | null = null;
  private context = '';
  private sequence = 0;
  private attempts = 0;
  private queue = Promise.resolve();
  private timer?: ReturnType<typeof setTimeout>;
  private view: NightView | null = null;

  constructor(invite: { host: string; secret: string }, update: (next: GuestStatus) => void) {
    this.host = invite.host;
    this.secret = invite.secret;
    this.update = update;
    void this.open();
  }

  private async open() {
    try {
      const { default: Peer } = await import('peerjs');
      if (this.stopped || this.peer) return;
      const peer = this.peer = new Peer();
      this.timer = setTimeout(() => this.reconnect(peer), 20_000);
      peer.on('open', client => {
        if (this.peer !== peer || this.conn) return;
        const conn = this.conn = peer.connect(this.host, { reliable: true });
        this.listen(conn, peer, client);
      });
      peer.on('error', error => {
        if (this.conn?.open && signallingLoss.has(error.type)) return;
        this.reconnect(peer);
      });
      peer.on('disconnected', () => {
        if (this.peer === peer && !this.conn?.open) this.reconnect(peer);
      });
    } catch {
      if (!this.stopped) this.update({ phase: 'error' });
    }
  }

  private listen(conn: DataConnection, peer: Peer, client: string) {
    let queue = Promise.resolve();
    let nonce = '';
    let context = '';
    let key: CryptoKey | undefined;
    const rate = new RateLimiter(24);
    const receive = async (raw: unknown) => {
      if (this.conn !== conn) return;
      const msg = parse(raw, 32768);
      if (!msg || msg.type === 'denied') return this.deny();
      if (!this.context) {
        if (!context && msg.type === 'challenge' && isToken(msg.nonce)) {
          nonce = msg.nonce;
          context = challenge(this.host, client, nonce, this.id);
          const secret = this.key ?? await importHmacKey(this.secret);
          key = this.key ?? await deviceKey(secret, context);
          const proof = await signMessage(secret, 'join:' + context);
          if (this.conn === conn) send(conn, { type: 'hello', id: this.id, proof, handNumber: true });
          return;
        }
        if (msg.type === 'confirm' && key && !this.id) {
          this.update({ phase: 'confirming', code: nonce.slice(0, 6) });
          clearTimeout(this.timer);
          this.timer = setTimeout(() => this.deny(), 125_000);
          return;
        }
        if (msg.type !== 'approved' || typeof msg.proof !== 'string' || !key
          || !await verifyMessage(key, 'approved:' + context, msg.proof)) {
          if (this.conn === conn) this.deny();
          return;
        }
        if (this.conn !== conn) return;
        this.context = context;
        this.id ??= nonce;
        this.key = key;
        this.secret = '';
        this.attempts = 0;
      } else if (msg.type === 'ping') {
        send(conn, { type: 'pong' });
      } else if (msg.type === 'snapshot' && validNightView(msg.data)) {
        this.view = msg.data;
        this.update({ phase: 'connected', view: msg.data });
      } else return this.deny();
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.reconnect(peer), lifetime);
    };
    conn.on('data', raw => {
      // A discarded snapshot can leave withdrawn standings visible indefinitely on a paused clock.
      // Clear the view and request a fresh snapshot through the existing device grant.
      if (!rate.allow()) return this.reconnect(peer);
      queue = queue.then(() => receive(raw)).catch(() => { if (this.conn === conn) this.deny(); });
    });
    const lost = () => { void queue.then(() => this.reconnect(peer)); };
    conn.on('close', lost);
    conn.on('error', lost);
  }

  submit(action: PortalAction) {
    const { conn, context, key, view } = this;
    if (!conn?.open || !context || !key || !view || !validAction(action)) return Promise.resolve();
    const id = ++this.sequence;
    const ts = Date.now();
    const revision = view.revision;
    this.queue = this.queue.then(async () => {
      const proof = await signMessage(key, JSON.stringify([context, id, ts, revision, action]));
      if (this.conn === conn) send(conn, { type: 'command', id, ts, revision, action, proof });
    }).catch(() => { if (this.conn === conn) this.deny(); });
    return this.queue;
  }

  private deny() {
    this.destroy();
    this.update({ phase: 'denied' });
  }

  private disconnect() {
    clearTimeout(this.timer);
    this.view = null;
    this.context = '';
    this.conn = null;
    const peer = this.peer;
    this.peer = null;
    peer?.destroy();
  }

  private reconnect(peer: Peer) {
    if (this.stopped || this.peer !== peer) return;
    this.disconnect();
    if (this.attempts >= 3) return this.update({ phase: 'error' });
    this.update({ phase: 'reconnecting' });
    this.timer = setTimeout(() => void this.open(), 1500 * 2 ** this.attempts++);
  }

  retry() {
    if (this.stopped) return;
    this.disconnect();
    this.attempts = 0;
    this.update({ phase: 'connecting' });
    void this.open();
  }

  destroy() {
    this.stopped = true;
    if (this.conn?.open && this.context) send(this.conn, { type: 'leave' });
    this.disconnect();
  }
}
