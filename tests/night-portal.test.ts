import { createElement } from 'react';
import { render } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { NightTV } from '../src/components/NightTV';
import { nightScreenValid, type NightScreen } from '../src/domain/nightDisplay';
import { EventEmitter } from 'node:events';
import {
  buildNightInvite, mayUse, nightView, parseNightInvite, portalName, validAction, validNightView,
  type NightPublic, type Role,
} from '../src/domain/nightPortal';
import { NightClient, NightHost, type GuestStatus, type PortalStatus } from '../src/domain/nightChannel';
import { generatePeerId, generateSecret } from '../src/domain/remoteProtocol';

// Route offers between local, ordered data channels. Keep the actual handshake and messages.
const peers = new Map<string, FakePeer>();
const links: Link[] = [];
class Link extends EventEmitter {
  open = true;
  other!: Link;
  last = '';
  peer: string;
  constructor(peer: string) { super(); this.peer = peer; }
  send(data: string) {
    this.last = data;
    queueMicrotask(() => this.other.emit('data', data));
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.other.open = false;
    queueMicrotask(() => { this.emit('close'); this.other.emit('close'); });
  }
}
class FakePeer extends EventEmitter {
  id: string;
  link?: Link;
  disconnected = false;
  reconnect() {
    this.disconnected = false;
    this.emit('open', this.id);
  }
  constructor(id = 'guest' + peers.size) {
    super();
    this.id = id;
    peers.set(id, this);
    queueMicrotask(() => this.emit('open', id));
  }
  connect(host: string) {
    const client = this.link = new Link(host);
    const server = new Link(this.id);
    client.other = server;
    server.other = client;
    links.push(client);
    queueMicrotask(() => peers.get(host)?.emit('connection', server));
    return client;
  }
  destroy() { this.link?.close(); peers.delete(this.id); }
}
vi.mock('peerjs', () => ({ default: FakePeer }));

const hidden = { plan: false, standings: false };
const shared = { plan: true, standings: true };
const guest = { kind: 'guest' } as const;
const state: NightPublic = {
  title: 'Winter cup', date: '2027-01-08T19:30', hand: 3, ready: [], active: 3, total: 4,
  clock: { running: true, seconds: 91, small: 50, big: 100, ante: 0, nextSmall: 100, nextBig: 200,
    breakIn: 91, level: 2, isBreak: false, elapsed: 200, finished: false, startIn: 0 },
  tables: [['Ace'], ['Queen', 'King']],
  scores: [{ name: 'Ace', rank: 1, points: 10, wins: 1, knockouts: 2 }, { name: 'King', rank: 2, points: 7, wins: 0, knockouts: 1 }],
};

it('only parses exact, versioned club links and treats assignment as a host decision', () => {
  const host = generatePeerId();
  const secret = generateSecret();
  const { hash } = new URL(buildNightInvite(host, secret));
  expect(parseNightInvite(hash)).toEqual({ host, secret });
  for (const invalid of [hash + '&table=2', hash.replace('&v=1', ''), hash.replace('club', 'remote'),
    hash.replace(secret, ''), hash.replace(host, 'bad')]) expect(parseNightInvite(invalid)).toBeNull();
});

it('limits public data to the selected fields, even when internal rows include unrelated data', () => {
  const source = { ...state, notes: 'private', clock: { ...state.clock, player: 'private' },
    scores: state.scores.map(s => ({ ...s, team: 'private', venue: 'private' })) };
  const view = nightView(source, guest, hidden, null, 0);
  expect(validNightView(view)).toBe(true);
  expect(view).toMatchObject({ title: '', date: '', scores: [], personal: null, table: 0, hand: 0 });
  expect(JSON.stringify(view)).not.toMatch(/Ace|King|Queen|Winter|private/);
  const own = nightView(source, { kind: 'member', name: 'King' }, hidden, null, 0);
  expect(own.personal).toMatchObject({ seat: 2, table: 2, rank: 2, score: { points: 7 } });
  expect(JSON.stringify(own)).not.toMatch(/Ace|Queen|private/);
  const all = nightView(source, guest, shared, null, 1);
  expect(all.scores).toEqual(state.scores);
  expect(all.date).toBe(state.date);
  expect(JSON.stringify(all)).not.toMatch(/private|Queen/);
});

it('preserves shared places in the public and personal standings', () => {
  const tied = { ...state, scores: ['Ace', 'King'].map(name => ({ ...state.scores[0]!, name })) };
  const view = nightView(tied, { kind: 'member', name: 'King' }, shared, null, 2);
  expect(validNightView(view)).toBe(true);
  expect(view.scores.map(s => s.rank)).toEqual([1, 1]);
  expect(view.personal?.rank).toBe(1);
  expect(validNightView({ ...view, personal: { ...view.personal, rank: 2 } })).toBe(false);
  expect(validNightView({ ...view, scores: [{ ...view.scores[0], rank: 0 }] })).toBe(false);
});

it('accepts only well-formed snapshots, bounded names and a closed set of requests', () => {
  const view = nightView(state, guest, shared, null, 2);
  expect(validNightView({ ...view, extra: true })).toBe(false);
  expect(validNightView({ ...view, date: '2027-02-29T19:00' })).toBe(false);
  expect(nightView({ ...state, date: '2027-02-29T19:00' }, guest, shared, null, 2).date).toBe('');
  expect(validNightView({ ...view, clock: { ...state.clock, elapsed: NaN } })).toBe(false);
  expect(validNightView({ ...view, scores: Array(1000).fill(state.scores[0]) })).toBe(false);
  expect(validNightView({ ...view, scores: [{ ...state.scores[0], note: 'hidden' }] })).toBe(false);
  expect(validNightView({ ...view, personal: { name: 'guest' } })).toBe(false);
  expect(validNightView({ ...view, table: 2 })).toBe(false);
  for (const name of ['', ' ', '\u202e', 'A\nB', 'a'.repeat(41)]) expect(portalName(name)).toBe(false);
  for (const action of [{ kind: 'ready', hand: 3, table: 2 }, { kind: 'reply', name: 'King', answer: 'here' },
    { kind: 'ready', hand: 1.5 }, { kind: 'play' }, { kind: 'start', player: 3 }]) expect(validAction(action)).toBe(false);
});

it('restricts table, member and assistant actions to the current hand, own name and clock state', () => {
  const table = { kind: 'table', table: 2 } as const;
  const ready = { kind: 'ready', hand: 3 } as const;
  expect(mayUse(table, ready, state)).toBe(true);
  expect(mayUse({ ...table, table: 1 }, ready, state)).toBe(false);
  expect(mayUse(table, ready, { ...state, playing: false })).toBe(false);
  const countdown = { ...state, clock: { ...state.clock, startIn: 15, running: false } };
  expect(mayUse(table, ready, countdown)).toBe(false);
  expect(nightView(countdown, table, hidden, null, 2).hand).toBe(0);
  expect(mayUse(table, ready, { ...state, handOpen: false })).toBe(false);
  expect(nightView({ ...state, handOpen: false }, table, hidden, null, 2).hand).toBe(0);
  const single = { ...state, tables: [['Ace', 'Queen', 'King']] };
  expect(mayUse({ ...table, table: 1 }, ready, single)).toBe(false);
  expect(nightView(single, { ...table, table: 1 }, hidden, null, 2).hand).toBe(0);
  expect(nightView({ ...single, playing: false }, { kind: 'member', name: 'King' }, hidden, null, 2).personal?.seat).toBe(0);
  expect(mayUse(table, ready, { ...state, hand: 4 })).toBe(false);
  expect(mayUse(table, ready, { ...state, ready: [2] })).toBe(false);
  expect(mayUse(table, ready, { ...state, tables: [] })).toBe(false);
  expect(mayUse(guest, ready, state)).toBe(false);
  expect(mayUse({ kind: 'member', name: 'King' }, { kind: 'reply', name: 'Ace', answer: 'no' }, state)).toBe(false);
  expect(mayUse({ kind: 'assistant' }, { kind: 'start' }, state)).toBe(false);
  expect(mayUse({ kind: 'assistant' }, { kind: 'pause' }, state)).toBe(true);
});

it('strips extra reply data and refuses cross-role or contradictory snapshots', () => {
  const role = { kind: 'member', name: 'King' } as const;
  const reply = { name: 'King', answer: 'yes', status: 'pending', notes: 'private' } as const;
  const own = nightView(state, role, hidden, reply, 5);
  expect(own.reply).toEqual({ name: 'King', answer: 'yes', status: 'pending' });
  expect(nightView(state, { kind: 'assistant' }, hidden, reply, 5).reply).toBeNull();
  const foreign = { ...own.reply!, name: 'Ace' };
  expect(nightView(state, role, hidden, foreign, 5).reply).toBeNull();
  expect(validNightView({ ...own, reply: foreign })).toBe(false);
  expect(validNightView({ ...own, personal: { ...own.personal, seat: 0 } })).toBe(false);
  expect(validNightView({ ...own, active: 5 })).toBe(false);
  const table = nightView(state, { kind: 'table', table: 2 }, hidden, null, 5);
  expect(validNightView({ ...table, hand: 0, ready: true })).toBe(false);
});

const screen: NightScreen = {
  ...state, playing: true, notice: '', priorWinner: '', last: [], podium: [], leader: null,
  scores: state.scores.map(row => ({ ...row, best: 1, appearances: 1, streak: 1 })),
};

it('validates TV clock, leaders, seats and public text before rendering a broadcast', () => {
  const live = { ...screen, leader: screen.scores[0], clock: { ...state.clock, index: 1, total: 1024 } };
  expect(nightScreenValid(live)).toBe(true);
  for (const patch of [
    { notice: 'a'.repeat(161) }, { date: 'invalid' }, { tables: [['Ace\nKing']] },
    { active: 97 }, { scores: [{ ...screen.scores[0], rank: -1 }] },
    { leader: { name: 'King', points: {} } }, { last: Array(6).fill('Ace') },
    { clock: { ...state.clock, running: 'no' } }, { clock: { ...state.clock, seconds: -1 } },
  ]) expect(nightScreenValid({ ...live, ...patch })).toBe(false);
});

it('shows a real break and an expired timer on TV without phantom blinds or a next level', () => {
  const view = (clock: NightScreen['clock']) => createElement(LanguageProvider, {
    children: createElement(NightTV, { source: { ...screen, clock } }),
  });
  const page = render(view({ ...screen.clock, isBreak: true, small: 0, big: 0 }));
  expect(page.queryByText('0 / 0')).toBeNull();
  expect(page.getByText('Danach · 100 / 200')).toBeVisible();
  page.rerender(view({ ...screen.clock, running: false, finished: true, seconds: 0 }));
  expect(page.getByText(/Zeit abgelaufen/)).toBeVisible();
  expect(page.queryByText(/Danach|Pause in|Pausiert/)).toBeNull();
});

const sessions: Array<{ destroy: () => void }> = [];
afterEach(() => {
  sessions.forEach(s => s.destroy());
  sessions.length = 0;
  peers.clear();
  links.length = 0;
});

async function start() {
  let status: PortalStatus = { link: '', devices: [], failed: false };
  const onReply = vi.fn();
  const onReady = vi.fn();
  const onControl = vi.fn();
  const host = new NightHost(state, hidden, { onReply, onReady, onControl }, next => { status = next; });
  sessions.push(host);
  await vi.waitFor(() => expect(status.link).toContain('#club='));
  const invite = parseNightInvite(new URL(status.link).hash)!;
  async function connect(role: Role) {
    let last: GuestStatus = { phase: 'connecting' };
    const client = new NightClient(invite, next => { last = next; });
    sessions.push(client);
    await vi.waitFor(() => expect(last.phase).toBe('confirming'));
    const device = status.devices.find(d => d.id.startsWith(last.code!))!;
    expect(device.role).toBeNull();
    expect(last.view).toBeUndefined();
    host.approve(device.id, role);
    await vi.waitFor(() => expect(last.phase).toBe('connected'));
    return { client, id: device.id, current: () => last };
  }
  return { host, onReply, onReady, onControl, connect, invite, status: () => status };
}

it('keeps RSVPs private, requires local review and clears stale replies when the date changes', async () => {
  const { connect, onControl, onReady, onReply, host } = await start();
  const phone = await connect(guest);
  const member = await connect({ kind: 'member', name: 'King' });
  await phone.client.submit({ kind: 'ready', hand: 3 });
  await phone.client.submit({ kind: 'pause' });
  await phone.client.submit({ kind: 'reply', name: 'Jack', answer: 'yes' });
  await vi.waitFor(() => expect(phone.current().view?.reply?.status).toBe('pending'));
  expect(onReply).not.toHaveBeenCalled();
  expect(onReady).not.toHaveBeenCalled();
  expect(onControl).not.toHaveBeenCalled();
  host.decide(phone.id, true);
  host.decide(phone.id, true);
  await vi.waitFor(() => expect(phone.current().view?.reply?.status).toBe('accepted'));
  expect(onReply).toHaveBeenCalledExactlyOnceWith('Jack', 'yes');
  expect(member.current().view?.reply).toBeNull();
  host.publish(state, shared);
  await vi.waitFor(() => expect(phone.current().view?.scores).toEqual(state.scores));
  await member.client.submit({ kind: 'reply', name: 'King', answer: 'maybe' });
  await vi.waitFor(() => expect(member.current().view?.reply?.status).toBe('pending'));
  host.publish({ ...state, date: '2027-01-15T20:00' }, hidden);
  host.decide(member.id, true);
  expect(onReply).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => expect(member.current().view).toMatchObject({ reply: null, scores: [], date: '' }));
});

it('clears private standings even when a burst of edits exceeds the receive limit', async () => {
  const { connect, host } = await start();
  const phone = await connect(guest);
  host.publish(state, shared);
  await vi.waitFor(() => expect(phone.current().view?.scores).toEqual(state.scores));
  // A paused clock can leave the final update as the last snapshot indefinitely.
  const paused = { ...state, clock: { ...state.clock, running: false } };
  for (let i = 0; i < 30; i++) host.publish({ ...paused, title: 'Cup ' + i }, shared);
  host.publish(paused, hidden);
  await vi.waitFor(() => expect(phone.current().view?.scores ?? []).toEqual([]));
  if (phone.current().phase === 'reconnecting') phone.client.retry();
  await vi.waitFor(() => expect(phone.current().view).toMatchObject({ title: '', date: '', scores: [] }));
});

it('shows a round-relative hand while accepting only the monotonic hand ID', async () => {
  const { host, onReady, connect } = await start();
  host.publish({ ...state, handNumber: 1 }, hidden);
  const table = await connect({ kind: 'table', table: 2 });
  const view = table.current().view!;
  expect(view).toMatchObject({ hand: 3, handNumber: 1 });
  expect(validNightView({ ...view, handNumber: 0 })).toBe(false);
  expect(validNightView({ ...view, handNumber: '1' })).toBe(false);
  expect(validNightView({ ...view, hand: 0 })).toBe(false);
  await table.client.submit({ kind: 'ready', hand: 1 });
  await table.client.submit({ kind: 'ready', hand: 3 });
  await vi.waitFor(() => expect(onReady).toHaveBeenCalledExactlyOnceWith(2, 3));
  host.publish({ ...state, hand: 4, handNumber: 1 }, hidden);
  await vi.waitFor(() => expect(table.current().view).toMatchObject({ hand: 4, handNumber: 1 }));
  await table.client.submit({ kind: 'ready', hand: 3 });
  await table.client.submit({ kind: 'ready', hand: 4 });
  await vi.waitFor(() => expect(onReady.mock.calls).toEqual([[2, 3], [2, 4]]));
});

it('keeps table devices running the original v1 protocol connected', async () => {
  const { host, connect } = await start();
  host.publish({ ...state, handNumber: 1 }, hidden);
  const send = Link.prototype.send;
  const legacy = vi.spyOn(Link.prototype, 'send').mockImplementation(function (this: Link, data: string) {
    const message = JSON.parse(data);
    if (message.type === 'hello') delete message.handNumber;
    send.call(this, JSON.stringify(message));
  });
  try {
    const table = await connect({ kind: 'table', table: 2 });
    expect(table.current().view?.hand).toBe(3);
    expect(table.current().view).not.toHaveProperty('handNumber');
  } finally { legacy.mockRestore(); }
});

it('keeps grants across channel loss, drops duplicate actions and rejects a rotated link', async () => {
  const { connect, onControl, onReady, host, invite } = await start();
  const table = await connect({ kind: 'table', table: 2 });
  await table.client.submit({ kind: 'pause' });
  await table.client.submit({ kind: 'ready', hand: 3 });
  links[0]!.send(links[0]!.last);
  await vi.waitFor(() => expect(onReady).toHaveBeenCalledExactlyOnceWith(2, 3));
  host.publish({ ...state, ready: [2] }, hidden);
  await vi.waitFor(() => expect(table.current().view?.ready).toBe(true));
  expect(onControl).not.toHaveBeenCalled();
  host.rotate();
  links[0]!.close();
  await vi.waitFor(() => expect(table.current().phase).toBe('reconnecting'));
  table.client.retry();
  await vi.waitFor(() => expect(table.current().view?.table).toBe(2));
  const other = vi.fn();
  sessions.push(new NightClient(invite, other));
  await vi.waitFor(() => expect(other).toHaveBeenCalledWith({ phase: 'denied' }));
  host.revoke(table.id);
  await vi.waitFor(() => expect(table.current().phase).toBe('denied'));
  expect(onReady).toHaveBeenCalledTimes(1);
});

it('never accepts a clock command after the responsible assistant was revoked', async () => {
  const { connect, onControl, host } = await start();
  const assistant = await connect({ kind: 'assistant' });
  await assistant.client.submit({ kind: 'pause' });
  await vi.waitFor(() => expect(onControl).toHaveBeenCalledExactlyOnceWith('pause'));
  host.revoke(assistant.id);
  await assistant.client.submit({ kind: 'pause' });
  await vi.waitFor(() => expect(assistant.current().phase).toBe('denied'));
  expect(onControl).toHaveBeenCalledTimes(1);
});

it('keeps an approved channel live while signalling recovers and releases a departing device', async () => {
  const { connect, invite, status, onControl } = await start();
  const assistant = await connect({ kind: 'assistant' });
  const peer = peers.get(invite.host)!;
  peer.disconnected = true;
  peer.emit('error', { type: 'network' });
  peer.emit('disconnected');
  expect(status().link).toBe('');
  await assistant.client.submit({ kind: 'pause' });
  await vi.waitFor(() => expect(onControl).toHaveBeenCalledWith('pause'));
  await vi.waitFor(() => expect(status().link).toContain('#club='), { timeout: 2500 });
  assistant.client.destroy();
  await vi.waitFor(() => expect(status().devices).toHaveLength(0));
});
