/**
 * DisplayChannel Tests — Phase 9/12
 *
 * Tests the BroadcastChannel communication layer for TV display mode.
 * Covers: serializeColorUpMap, deserializeColorUpMap round-trip,
 * createDisplayChannel, sendDisplayMessage error handling.
 */
import {
  applyDisplayTick,
  displayClockMessage,
  receiveDisplayClock,
  serializeColorUpMap,
  deserializeColorUpMap,
  createDisplayChannel,
  sendDisplayMessage,
  withDisplayContract,
  isDisplayMessage,
  DISPLAY_CONTRACT_NAME,
  DISPLAY_CONTRACT_VERSION,
} from '../src/domain/displayChannel';
import type { ChipDenomination } from '../src/domain/types';
import type { DisplayStatePayload } from '../src/domain/displayChannel';

// ---------------------------------------------------------------------------
// serializeColorUpMap / deserializeColorUpMap
// ---------------------------------------------------------------------------

describe('ColorUp Map serialization', () => {
  const sampleDenom: ChipDenomination = {
    id: 'chip-1',
    value: 25,
    color: '#ff0000',
    label: 'Red 25',
  };

  it('round-trips a Map with entries', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(3, [sampleDenom]);
    map.set(7, [{ ...sampleDenom, id: 'chip-2', value: 100 }]);

    const serialized = serializeColorUpMap(map);
    expect(serialized).toHaveLength(2);

    const deserialized = deserializeColorUpMap(serialized);
    expect(deserialized).toBeInstanceOf(Map);
    expect(deserialized!.size).toBe(2);
    expect(deserialized!.get(3)![0].value).toBe(25);
    expect(deserialized!.get(7)![0].value).toBe(100);
  });

  it('serializes undefined → undefined', () => {
    expect(serializeColorUpMap(undefined)).toBeUndefined();
  });

  it('serializes empty map → undefined', () => {
    expect(serializeColorUpMap(new Map())).toBeUndefined();
  });

  it('deserializes undefined → undefined', () => {
    expect(deserializeColorUpMap(undefined)).toBeUndefined();
  });

  it('deserializes empty array → undefined', () => {
    expect(deserializeColorUpMap([])).toBeUndefined();
  });

  it('preserves all chip denomination fields', () => {
    const fullDenom: ChipDenomination = {
      id: 'chip-full',
      value: 500,
      color: '#00ff00',
      label: 'Green 500',
    };
    const map = new Map<number, ChipDenomination[]>();
    map.set(5, [fullDenom]);

    const serialized = serializeColorUpMap(map);
    const deserialized = deserializeColorUpMap(serialized);
    const result = deserialized!.get(5)![0];

    expect(result.id).toBe('chip-full');
    expect(result.value).toBe(500);
    expect(result.color).toBe('#00ff00');
    expect(result.label).toBe('Green 500');
  });

  it('handles multiple denominations per level', () => {
    const map = new Map<number, ChipDenomination[]>();
    map.set(2, [
      { id: 'c1', value: 25, color: '#f00', label: 'Red' },
      { id: 'c2', value: 50, color: '#0f0', label: 'Green' },
    ]);

    const serialized = serializeColorUpMap(map);
    const deserialized = deserializeColorUpMap(serialized);
    expect(deserialized!.get(2)).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// createDisplayChannel
// ---------------------------------------------------------------------------

describe('createDisplayChannel', () => {
  it('creates a BroadcastChannel', () => {
    const channel = createDisplayChannel();
    expect(channel).toBeDefined();
    expect(channel).toBeInstanceOf(BroadcastChannel);
    channel.close();
  });
});

// ---------------------------------------------------------------------------
// sendDisplayMessage
// ---------------------------------------------------------------------------

describe('sendDisplayMessage', () => {
  it('sends a full-state message without throwing', () => {
    const channel = createDisplayChannel();
    expect(() =>
      sendDisplayMessage(channel, {
        ...withDisplayContract({ type: 'close' }),
      })
    ).not.toThrow();
    channel.close();
  });

  it('does not throw on closed channel', () => {
    const channel = createDisplayChannel();
    channel.close();
    // Should catch internally and not throw
    expect(() =>
      sendDisplayMessage(channel, withDisplayContract({ type: 'close' }))
    ).not.toThrow();
  });

  it('sends timer-tick messages', () => {
    const channel = createDisplayChannel();
    expect(() =>
      sendDisplayMessage(channel, withDisplayContract({
        type: 'timer-tick',
        payload: { remainingSeconds: 120, status: 'running', currentLevelIndex: 3 },
      }))
    ).not.toThrow();
    channel.close();
  });

  it('sends call-the-clock messages', () => {
    const channel = createDisplayChannel();
    expect(() =>
      sendDisplayMessage(channel, withDisplayContract({
        type: 'call-the-clock',
        payload: { durationSeconds: 60, soundEnabled: true, voiceEnabled: false },
      }))
    ).not.toThrow();
    channel.close();
  });
});

describe('display contract metadata', () => {
  it('adds contract name and version to messages', () => {
    const msg = withDisplayContract({ type: 'close' });
    expect(msg.contract).toBe(DISPLAY_CONTRACT_NAME);
    expect(msg.version).toBe(DISPLAY_CONTRACT_VERSION);
  });

  it('validates supported messages', () => {
    expect(
      isDisplayMessage(withDisplayContract({ type: 'timer-tick', payload: { remainingSeconds: 10, status: 'running', currentLevelIndex: 0 } })),
    ).toBe(true);
    expect(
      isDisplayMessage({ type: 'timer-tick', payload: { remainingSeconds: 10, status: 'running', currentLevelIndex: 0 } }),
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Cross-device display message validation
// ---------------------------------------------------------------------------

describe('display message for cross-device', () => {
  it('full-state message is valid DisplayMessage', () => {
    const msg = withDisplayContract({
      type: 'full-state',
      payload: {
        timerState: { currentLevelIndex: 0, remainingSeconds: 600, status: 'running', startedAt: null, remainingAtStart: null },
        levels: [{ type: 'level', durationSeconds: 600 }], tournamentName: 'Test', players: [],
        activePlayerCount: 0, totalPlayerCount: 0, averageStack: 0, buyIn: 0, tournamentElapsed: 0, dealerIndex: 0,
        payout: { entries: [] }, rebuy: {}, addOn: {}, bounty: {},
      } as unknown as DisplayStatePayload,
    });
    expect(isDisplayMessage(msg)).toBe(true);
    expect(msg.type).toBe('full-state');
  });

  it('excludes private fields even inside imported tables and drops unrequested season highlights', () => {
    const payload = {
      timerState: { currentLevelIndex: 0, remainingSeconds: 100, status: 'paused', startedAt: null, remainingAtStart: null },
      levels: [{ type: 'level', durationSeconds: 600, notes: 'PrivateLevel' }], tournamentName: 'Cup', players: [],
      activePlayerCount: 0, totalPlayerCount: 0, averageStack: 0, buyIn: 0, tournamentElapsed: 0, dealerIndex: 0,
      payout: { entries: [] }, rebuy: {}, addOn: {}, bounty: {},
      tables: [{ name: 'West', seats: [{ seatNumber: 1, playerId: null, entryPayments: ['PrivateSeat'] }] }],
      desk: { notes: ['PrivateRuling'], rows: ['PrivateBooking'] },
      highlights: [{ metric: 'wins', name: 'Winner', value: 3, others: 0 }],
    } as unknown as DisplayStatePayload;
    const message = withDisplayContract({ type: 'full-state', payload });
    expect(isDisplayMessage({ ...message, payload })).toBe(false);
    expect(isDisplayMessage(message)).toBe(true);
    expect(JSON.stringify(message)).not.toMatch(/Private|Winner/);
    expect(JSON.stringify(message)).toContain('West');
    const on = withDisplayContract({ type: 'full-state', payload: {
      ...payload, displayScreens: [{ id: 'highlights', enabled: true }],
    } });
    expect(isDisplayMessage(on)).toBe(true);
    expect(JSON.stringify(on)).toContain('Winner');
    expect(JSON.stringify(payload)).toContain('PrivateSeat');
  });

  it('updates seconds, level and pause status together and ignores ticks without a matching schedule', () => {
    const snapshot = {
      levels: [{ type: 'level' }, { type: 'break' }],
      timerState: { remainingSeconds: 7, currentLevelIndex: 0, status: 'running' },
    } as DisplayStatePayload;
    const tick = { currentLevelIndex: 1, remainingSeconds: 299.8, status: 'paused' as const };
    expect(applyDisplayTick(null, tick)).toBeNull();
    expect(applyDisplayTick(snapshot, { ...tick, currentLevelIndex: 2 })).toBe(snapshot);
    expect(applyDisplayTick(snapshot, tick)?.timerState).toMatchObject(tick);
    expect(snapshot.timerState.remainingSeconds).toBe(7);
  });

  it('keeps desk and note fields out of short clock messages in both directions', () => {
    const extra = { desk: { rows: ['PrivateBooking'] }, notes: 'PrivateDecision' };
    for (const body of [
      { type: 'timer-tick', payload: { remainingSeconds: 15, status: 'paused', currentLevelIndex: 0, ...extra } },
      { type: 'call-the-clock', payload: { durationSeconds: 30, soundEnabled: true, voiceEnabled: true, ...extra } },
    ] as const) {
      const sent = withDisplayContract(body);
      expect(isDisplayMessage({ ...sent, payload: body.payload })).toBe(false);
      expect(JSON.stringify(sent)).not.toContain('Private');
      expect(isDisplayMessage(sent)).toBe(true);
    }
  });

  it('sends only the remaining decision time on approval and dismisses a stale or expired overlay', () => {
    const clock = { endsAt: 32_000, durationSeconds: 30, soundEnabled: true, voiceEnabled: false };
    const approved = displayClockMessage(clock, 14_500);
    expect(isDisplayMessage(approved)).toBe(true);
    expect(approved).toMatchObject({ type: 'call-the-clock', payload: { remainingSeconds: 17.5, durationSeconds: 30 } });
    expect(JSON.stringify(approved)).not.toContain('endsAt');
    expect(displayClockMessage(clock, 32_000).type).toBe('call-the-clock-dismiss');
    expect(displayClockMessage(null, 14_500).type).toBe('call-the-clock-dismiss');
  });

  it('leaves decision clock audio on the director, even with an older display or sender', () => {
    const clock = { durationSeconds: 30, soundEnabled: true, voiceEnabled: true };
    const muted = { soundEnabled: false, voiceEnabled: false };
    expect(displayClockMessage({ ...clock, endsAt: 30000 }, 0)).toMatchObject({ payload: muted });
    expect(receiveDisplayClock(clock)).toMatchObject(muted);
  });

  it('timer-tick message is valid DisplayMessage', () => {
    const msg = withDisplayContract({
      type: 'timer-tick',
      payload: { remainingSeconds: 300, status: 'running', currentLevelIndex: 2 },
    });
    expect(isDisplayMessage(msg)).toBe(true);
  });

  it('call-the-clock message is valid DisplayMessage', () => {
    const msg = withDisplayContract({
      type: 'call-the-clock',
      payload: { durationSeconds: 60, soundEnabled: true, voiceEnabled: false },
    });
    expect(isDisplayMessage(msg)).toBe(true);
  });

  it('close message is valid DisplayMessage', () => {
    const msg = withDisplayContract({ type: 'close' });
    expect(isDisplayMessage(msg)).toBe(true);
  });

  it('call-the-clock-dismiss message is valid DisplayMessage', () => {
    const msg = withDisplayContract({ type: 'call-the-clock-dismiss' });
    expect(isDisplayMessage(msg)).toBe(true);
  });
});
