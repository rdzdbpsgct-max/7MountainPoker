import { EventEmitter } from 'node:events';
import {
  RemoteHost, RemoteController, isSignedCommand, permits, stateForRole, isRemoteState, type RemoteState,
  buildSpectatorUrl, parseSpectatorHash, parseRemoteHash, parseDisplayHash, generateSecret,
  isSpectatorState, spectatorState, MAX_SPECTATORS, type TransportRole,
} from '../src/domain/remote';
import { withDisplayContract, isDisplayMessage } from '../src/domain/displayChannel';

// In-memory ordered transport. No browser signalling or external peers.
const peers = new Map<string, FakePeer>();
const links: Link[] = [];
class Link extends EventEmitter {
  open = true;
  duplicateCommands = false;
  other!: Link;
  constructor(public peer: string) { super(); }
  send(data: string) {
    queueMicrotask(() => this.other.emit('data', data));
    if (this.duplicateCommands && JSON.parse(data).type === 'command') queueMicrotask(() => this.other.emit('data', data));
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.other.open = false;
    queueMicrotask(() => { this.emit('close'); this.other.emit('close'); });
  }
}
class FakePeer extends EventEmitter {
  constructor(public id = 'client' + links.length) {
    super();
    peers.set(id, this);
    queueMicrotask(() => this.emit('open', id));
  }
  connect(host: string) {
    const client = new Link(host);
    const server = new Link(this.id);
    client.other = server;
    server.other = client;
    links.push(client);
    queueMicrotask(() => peers.get(host)?.emit('connection', server));
    return client;
  }
  destroy() { peers.delete(this.id); }
}
vi.mock('peerjs', () => ({ default: FakePeer }));

const snapshot: RemoteState['data'] = {
  timerStatus: 'paused', remainingSeconds: 358, currentLevelIndex: 1, levelLabel: '2', smallBlind: 50, bigBlind: 100,
  activePlayerCount: 2, totalPlayerCount: 2, isBubble: true,
  players: [{ id: 'a', n: 'Alice', s: 'a', r: 0, ao: false, o: 5 }],
};

it('preserves the host currency, accepts older hosts and rejects unsupported codes', () => {
  const { data } = stateForRole({ ...snapshot, currency: 'GBP', prizePool: 11.25 }, 'viewer');
  expect(data.currency).toBe('GBP');
  expect(isRemoteState(data, 'viewer')).toBe(true);
  expect(isRemoteState({ ...data, currency: undefined }, 'viewer')).toBe(true);
  expect(isRemoteState({ ...data, currency: 'other' }, 'viewer')).toBe(false);
  expect(data.payments).toBeUndefined();
});

it('limits each role to the required fields and actions', () => {
  for (const role of ['viewer', 'admin', 'cashier'] as const) {
    const { data } = stateForRole(snapshot, role);
    expect(isRemoteState(data, role)).toBe(true);
    expect(!!data.players).toBe(role === 'admin');
    expect(data.players?.[0]?.o).toBeUndefined();
    expect(!!data.payments).toBe(role === 'cashier');
    expect(permits(role, 'togglePaid')).toBe(role === 'cashier');
    expect(permits(role, 'play')).toBe(role === 'admin');
  }
  expect(permits('display', 'togglePaid')).toBe(false);
  expect(permits('display', 'play')).toBe(false);
  expect(isRemoteState({ ...snapshot, remainingSeconds: Infinity }, 'admin')).toBe(false);
  expect(isDisplayMessage(withDisplayContract({ type: 'timer-tick', payload: { status: 'invalid', currentLevelIndex: -1, remainingSeconds: NaN } }))).toBe(false);
  expect(isSignedCommand({ type: 'command', action: 'extendBreak', id: 1, ts: Date.now(), hmac: 'a'.repeat(64), payload: { seconds: -1 } })).toBe(false);
});

it('waits for approval, sends a paused snapshot, deduplicates commands, reconnects and revokes devices independently', async () => {
  const commands = vi.fn();
  const host = new RemoteHost({ onCommand: commands, onStatusChange: vi.fn() });
  const state = vi.fn();
  const status = vi.fn();
  const display = vi.fn();
  const clients: RemoteController[] = [];
  try {
    await vi.waitFor(() => expect(host.status).toBe('ready'));
    host.sendState(snapshot);
    host.setDisplaySnapshot(() => [withDisplayContract({ type: 'timer-tick', payload: { status: 'paused', currentLevelIndex: 1, remainingSeconds: 358 } })]);
    const secret = host.access.invitations.admin;
    const phone = new RemoteController(host.peerId, { onState: state, onStatusChange: status }, secret, 'admin');
    clients.push(phone);
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith('confirming'));
    expect(state).not.toHaveBeenCalled();
    const admin = host.access.devices[0]!;
    expect(host.access.invitations.admin).not.toBe(secret);
    host.access.approve(admin.id);
    await vi.waitFor(() => expect(state).toHaveBeenCalledWith(expect.objectContaining({ remainingSeconds: 358 })));
    links[0]!.duplicateCommands = true;
    await phone.sendCommand('play');
    await phone.sendCommand('togglePaid', { playerId: 'a' });
    await vi.waitFor(() => expect(commands).toHaveBeenCalledTimes(1));
    links[0]!.close();
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith('reconnecting'));
    phone.retry();
    await vi.waitFor(() => expect(state).toHaveBeenCalledTimes(2));
    clients.push(new RemoteController(host.peerId, { onDisplay: display, onStatusChange: vi.fn() }, host.access.invitations.display, 'display'));
    await vi.waitFor(() => expect(host.access.devices).toHaveLength(2));
    expect(display).not.toHaveBeenCalled();
    host.access.approve(host.access.devices[1]!.id);
    await vi.waitFor(() => expect(display).toHaveBeenCalledTimes(1));
    host.access.revoke(admin.id);
    expect(host.displayCount).toBe(1);
    expect(host.controllerCount).toBe(0);
    await phone.sendCommand('pause');
    expect(commands).toHaveBeenCalledTimes(1);
  } finally {
    clients.forEach(c => c.destroy());
    host.destroy();
    links.length = 0;
  }
});

it('limits a burst per approved device and allows other operators to keep working', async () => {
  const commands: string[] = [];
  const host = new RemoteHost({ onCommand: cmd => commands.push(cmd.action), onStatusChange: vi.fn() });
  const clients: RemoteController[] = [];
  try {
    await vi.waitFor(() => expect(host.status).toBe('ready'));
    for (let i = 0; i < 2; i++) {
      const onStatusChange = vi.fn();
      const phone = new RemoteController(host.peerId, { onStatusChange }, host.access.invitations.admin, 'admin');
      clients.push(phone);
      await vi.waitFor(() => expect(onStatusChange).toHaveBeenCalledWith('confirming'));
      host.access.approve(host.access.devices[i]!.id);
      await vi.waitFor(() => expect(onStatusChange).toHaveBeenCalledWith('connected'));
    }

    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    try {
      for (let i = 0; i < 11; i++) await clients[0]!.sendCommand('next');
      await clients[1]!.sendCommand('pause');
      clock.mockReturnValue(start + 1000);
      await clients[0]!.sendCommand('play');
    } finally {
      clock.mockRestore();
    }
    // The host processes each device's messages in order, even during verification.
    await vi.waitFor(() => expect(commands).toContain('play'));
    await vi.waitFor(() => expect(commands).toContain('pause'));
    expect(commands.filter(action => action === 'next')).toHaveLength(10);
  } finally {
    clients.forEach(c => c.destroy());
    host.destroy();
    links.length = 0;
  }
});

it('keeps the spectator link separate from single-device invitations and rejects extra fields', () => {
  const secret = generateSecret();
  const peerId = 'PKR-AB3D5XYZ';
  const { hash } = new URL(buildSpectatorUrl(peerId, secret));
  expect(parseSpectatorHash(hash)).toEqual({ peerId, secret });
  expect(parseSpectatorHash(hash + '&role=viewer')).toBeNull();
  expect(parseSpectatorHash(hash.replace(secret, ''))).toBeNull();
  expect(parseRemoteHash(hash)).toBeNull();
  expect(parseDisplayHash(hash)).toBeNull();
  expect(permits('spectator', 'requestState')).toBe(false);
  expect(permits('spectator', 'play')).toBe(false);
  expect(permits('spectator', 'togglePaid')).toBe(false);
  expect(isSpectatorState({ ...spectatorState(snapshot)?.data, players: [] })).toBe(false);
  expect(spectatorState({ ...snapshot, ante: NaN })).toBeNull();
});

it('shares only clock, blinds and counts, keeps device grants separate and revokes the whole group', async () => {
  const onCommand = vi.fn();
  const onPairingRequest = vi.fn();
  const host = new RemoteHost({ onCommand, onPairingRequest, onStatusChange: vi.fn() });
  const clients: RemoteController[] = [];
  function join(secret: string, role: TransportRole = 'spectator') {
    const callbacks = { onSpectatorState: vi.fn(), onDisplay: vi.fn(), onState: vi.fn(), onStatusChange: vi.fn() };
    const client = new RemoteController(host.peerId, callbacks, secret, role);
    clients.push(client);
    return { client, ...callbacks };
  }
  try {
    await vi.waitFor(() => expect(host.status).toBe('ready'));
    expect(host.access.spectators).toBeNull();
    host.sendState({ ...snapshot, tournamentName: 'Private', levelLabel: 'Staff', prizePool: 1000, currency: 'EUR' });
    host.access.setSpectatorsEnabled(true);
    const secret = host.access.spectators!.secret;
    const first = join(secret);
    const second = join(secret);
    for (const guest of [first, second]) {
      await vi.waitFor(() => expect(guest.onSpectatorState).toHaveBeenCalledWith({
        remainingSeconds: 358, timerStatus: 'paused', smallBlind: 50, bigBlind: 100, ante: 0,
        isBreak: false, activePlayerCount: 2, totalPlayerCount: 2,
      }));
      await guest.client.sendCommand('play');
    }
    expect(host.access.spectators?.count).toBe(2);
    expect(host.access.devices).toHaveLength(0);
    expect(host.controllerCount).toBe(0);
    expect(host.displayCount).toBe(0);
    expect(onPairingRequest).not.toHaveBeenCalled();
    const wrongRole = join(secret, 'admin');
    await vi.waitFor(() => expect(wrongRole.onStatusChange).toHaveBeenCalledWith('denied'));
    expect(onPairingRequest).not.toHaveBeenCalled();
    host.access.renew();
    expect(host.access.spectators?.secret).toBe(secret);
    links[0]!.close();
    await vi.waitFor(() => expect(first.onStatusChange).toHaveBeenCalledWith('reconnecting'));
    first.client.retry();
    await vi.waitFor(() => expect(first.onSpectatorState).toHaveBeenCalledTimes(2));
    const phone = join(host.access.invitations.admin, 'admin');
    await vi.waitFor(() => expect(phone.onStatusChange).toHaveBeenCalledWith('confirming'));
    host.access.approve(host.access.devices[0]!.id);
    await vi.waitFor(() => expect(phone.onStatusChange).toHaveBeenCalledWith('connected'));
    host.sendDisplayState(withDisplayContract({ type: 'timer-tick', payload: { status: 'paused', currentLevelIndex: 1, remainingSeconds: 42 } }));
    host.sendState({ ...snapshot, remainingSeconds: 42, isBreak: true, levelLabel: 'Private break' });
    for (const guest of [first, second]) {
      await vi.waitFor(() => expect(guest.onSpectatorState).toHaveBeenLastCalledWith(expect.objectContaining({ remainingSeconds: 42, isBreak: true })));
      expect(guest.onDisplay).not.toHaveBeenCalled();
      expect(guest.onState).not.toHaveBeenCalled();
    }
    expect(onCommand).not.toHaveBeenCalled();
    host.access.setSpectatorsEnabled(false);
    expect(host.access.spectators).toBeNull();
    expect(host.controllerCount).toBe(1);
    for (const guest of [first, second]) {
      await vi.waitFor(() => expect(guest.onStatusChange).toHaveBeenCalledWith('denied'));
    }
    host.access.setSpectatorsEnabled(true);
    expect(host.access.spectators?.secret).not.toBe(secret);
    const stale = join(secret);
    await vi.waitFor(() => expect(stale.onStatusChange).toHaveBeenCalledWith('denied'));
    expect(stale.onSpectatorState).not.toHaveBeenCalled();
    await phone.client.sendCommand('play');
    await vi.waitFor(() => expect(onCommand).toHaveBeenCalledTimes(1));
  } finally {
    clients.forEach(c => c.destroy());
    host.destroy();
    links.length = 0;
  }
});

it('bounds concurrent spectators and ends their session when the host closes', async () => {
  const host = new RemoteHost({ onCommand: vi.fn(), onStatusChange: vi.fn() });
  const clients: RemoteController[] = [];
  try {
    await vi.waitFor(() => expect(host.status).toBe('ready'));
    host.access.setSpectatorsEnabled(true);
    const onStatusChange = vi.fn();
    for (let i = 0; i <= MAX_SPECTATORS; i++) {
      clients.push(new RemoteController(host.peerId, { onStatusChange }, host.access.spectators!.secret, 'spectator'));
    }
    await vi.waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(MAX_SPECTATORS + 1));
    expect(host.access.spectators?.count).toBe(MAX_SPECTATORS);
    expect(onStatusChange).toHaveBeenCalledWith('denied');
    host.destroy();
    expect(host.access.spectators).toBeNull();
    expect(links.every(link => !link.open)).toBe(true);
  } finally {
    clients.forEach(c => c.destroy());
    host.destroy();
    links.length = 0;
  }
});
