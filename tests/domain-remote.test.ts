import { describe, it, expect, beforeEach } from 'vitest';
import {
  generatePeerId,
  generateSecret,
  buildRemoteUrl,
  parseRemoteHash,
  buildHmacPayload,
  signMessage,
  verifyMessage,
  RateLimiter,
  MAX_MESSAGE_SIZE,
  REMOTE_STATE_CONTRACT_VERSION,
  clearHostSession,
  buildDisplayUrl,
  parseDisplayHash,
  isHelloMessage,
  MAX_CONTROLLERS,
  MAX_DISPLAYS,
} from '../src/domain/remote';
import { serializeColorUpMap, deserializeColorUpMap } from '../src/domain/displayChannel';

// =============================================================================
// PeerJS Remote Control
// =============================================================================

describe('generatePeerId', () => {
  it('generates peer ID with 8-character suffix', () => {
    const id = generatePeerId();
    expect(id).toMatch(/^PKR-[A-Z2-9]{8}$/);
    expect(id.length).toBe(12); // "PKR-" (4) + 8 chars
  });

  it('does not contain confusable characters (I, O, 0, 1)', () => {
    // Generate many IDs and check none contain forbidden chars
    for (let i = 0; i < 50; i++) {
      const id = generatePeerId();
      const suffix = id.slice(4); // Remove "PKR-" prefix
      expect(suffix).not.toMatch(/[IO01]/);
    }
  });

  it('generates unique IDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generatePeerId());
    }
    // With 30^8 = 6.56e11 possibilities, 100 should be unique
    expect(ids.size).toBe(100);
  });
});

describe('RemoteHost connection limits', () => {
  it('exports MAX_CONTROLLERS constant as 4', () => {
    expect(MAX_CONTROLLERS).toBe(4);
  });

  it('exports MAX_DISPLAYS constant as 8', () => {
    expect(MAX_DISPLAYS).toBe(8);
  });
});

describe('REMOTE_STATE_CONTRACT_VERSION', () => {
  it('is a positive integer', () => {
    expect(typeof REMOTE_STATE_CONTRACT_VERSION).toBe('number');
    expect(REMOTE_STATE_CONTRACT_VERSION).toBeGreaterThan(0);
    expect(Number.isInteger(REMOTE_STATE_CONTRACT_VERSION)).toBe(true);
  });
});

describe('buildRemoteUrl', () => {
  it('builds a valid URL with #remote= hash', () => {
    const url = buildRemoteUrl('PKR-ABC23DEF', generateSecret(), 'admin');
    expect(url).toContain('#remote=PKR-ABC23DEF');
    expect(url).toContain(window.location.origin);
  });

  it('includes secret in URL when provided', () => {
    const url = buildRemoteUrl('PKR-ABC23DEF', 'testSecret', 'admin');
    expect(url).toContain('#remote=PKR-ABC23DEF&s=testSecret');
  });
});

describe('explicit remote invitations', () => {
  it.each(['admin', 'viewer', 'cashier'] as const)('round-trips an explicit %s invitation', role => {
    const secret = generateSecret();
    const peerId = generatePeerId();
    expect(parseRemoteHash(new URL(buildRemoteUrl(peerId, secret, role)).hash)).toEqual({ peerId, role, secret });
  });
  it.each(['', '#display', '#remote=', '#remote=invalid', '#remote=PKR-ABC23DEF', '#remote=PKR-ABC23DEF&s=',
    '#remote=PKR-ABC23DEF&s=invalid&role=admin&v=3'])('rejects invalid or obsolete link %s', hash => {
    expect(parseRemoteHash(hash)).toBeNull();
  });
  it('rejects ambiguous roles or protocol conflicts', () => {
    const h = new URL(buildRemoteUrl(generatePeerId(), generateSecret(), 'viewer')).hash;
    expect(parseRemoteHash(h + '&role=admin')).toBeNull();
    expect(parseRemoteHash(h.replace('viewer', 'unknown'))).toBeNull();
    expect(parseRemoteHash(h.replace('&role=viewer', ''))).toBeNull();
    expect(parseRemoteHash(h.replace('&v=3', '&v=2'))).toBeNull();
  });
  it('clears former host credentials', () => {
    sessionStorage.setItem('poker-remote-secret', 'old');
    sessionStorage.setItem('poker-remote-peerId', 'old');
    clearHostSession();
    expect(sessionStorage.getItem('poker-remote-secret')).toBeNull();
    expect(sessionStorage.getItem('poker-remote-peerId')).toBeNull();
  });
});

describe('League Module', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // ---------------------------------------------------------------------------
  // Sprint 4: Remote pure function Tests
  // ---------------------------------------------------------------------------

  describe('remote module — pure functions', () => {
    it('generatePeerId returns PKR- prefix with 8 alphanumeric chars', () => {
      const id = generatePeerId();
      expect(id).toMatch(/^PKR-[A-Z2-9]{8}$/);
    });

    it('generatePeerId produces unique IDs', () => {
      const ids = new Set(Array.from({ length: 20 }, () => generatePeerId()));
      // With 30^8 = 6.56e11 possibilities, 20 IDs should all be unique
      expect(ids.size).toBe(20);
    });

    it('buildRemoteUrl includes peer ID as hash parameter', () => {
      const url = buildRemoteUrl('PKR-ABCDEFGH', generateSecret(), 'viewer');
      expect(url).toContain('#remote=PKR-ABCDEFGH');
      expect(url).toContain(window.location.origin);
    });

    it('buildRemoteUrl includes secret when provided', () => {
      const url = buildRemoteUrl('PKR-ABCDEFGH', 'mySecret123', 'admin');
      expect(url).toContain('#remote=PKR-ABCDEFGH&s=mySecret123');
    });

    it('requires an authenticated invitation for a valid peer ID', () => {
      expect(parseRemoteHash('#remote=PKR-AB3D5XYZ')).toBeNull();
      expect(parseRemoteHash('#remote=PKR-AB3D5XYZ&s=testSecret')).toBeNull();
    });

    it('parseRemoteHash returns null for invalid format', () => {
      expect(parseRemoteHash('#remote=invalid')).toBeNull();
      expect(parseRemoteHash('#remote=PKR-')).toBeNull();
      expect(parseRemoteHash('#remote=PKR-ABCDEFGH9')).toBeNull(); // too long
      expect(parseRemoteHash('#other=PKR-ABCDEFGH')).toBeNull();
      expect(parseRemoteHash('')).toBeNull();
    });

    it('generatePeerId never produces confusable characters (I, O, 0, 1)', () => {
      // Generate many IDs and verify none contain confusable chars
      for (let i = 0; i < 50; i++) {
        const id = generatePeerId();
        const suffix = id.slice(4); // strip PKR-
        expect(suffix).not.toMatch(/[IO01]/);
      }
    });

    it('parseRemoteHash rejects lowercase', () => {
      expect(parseRemoteHash('#remote=PKR-abcdefgh')).toBeNull();
    });
  });


  // ---------------------------------------------------------------------------
  // Sprint 6: Remote Security — HMAC, Rate Limiting, Message Size (M31/M32)
  // ---------------------------------------------------------------------------

  describe('remote security — HMAC signing (M31)', () => {
    it('generateSecret returns a URL-safe base64 string', () => {
      const secret = generateSecret();
      expect(secret.length).toBeGreaterThan(0);
      // Should not contain +, /, or =
      expect(secret).not.toMatch(/[+/=]/);
    });

    it('generateSecret produces unique values', () => {
      const secrets = new Set(Array.from({ length: 20 }, () => generateSecret()));
      expect(secrets.size).toBe(20);
    });

    it('buildHmacPayload creates canonical payload string', () => {
      expect(buildHmacPayload('toggle', 1234567890)).toBe('command:toggle:1234567890:');
      expect(buildHmacPayload('next', 0)).toBe('command:next:0:');
    });

    it('signMessage + verifyMessage round-trip succeeds', async () => {
      const secret = generateSecret();
      // Import key for both signing and verifying
      const raw = Uint8Array.from(atob(secret.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

      const payload = buildHmacPayload('toggle', Date.now());
      const signature = await signMessage(key, payload);

      expect(signature).toMatch(/^[0-9a-f]{64}$/); // SHA-256 = 32 bytes = 64 hex chars
      const valid = await verifyMessage(key, payload, signature);
      expect(valid).toBe(true);
    });

    it('verifyMessage rejects tampered payload', async () => {
      const secret = generateSecret();
      const raw = Uint8Array.from(atob(secret.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

      const payload = buildHmacPayload('toggle', Date.now());
      const signature = await signMessage(key, payload);

      // Tamper the payload
      const tampered = buildHmacPayload('reset', Date.now());
      const valid = await verifyMessage(key, tampered, signature);
      expect(valid).toBe(false);
    });

    it('verifyMessage rejects wrong secret', async () => {
      const secret1 = generateSecret();
      const secret2 = generateSecret();
      const raw1 = Uint8Array.from(atob(secret1.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const raw2 = Uint8Array.from(atob(secret2.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const key1 = await crypto.subtle.importKey('raw', raw1, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
      const key2 = await crypto.subtle.importKey('raw', raw2, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

      const payload = buildHmacPayload('toggle', Date.now());
      const signature = await signMessage(key1, payload);

      // Verify with wrong key
      const valid = await verifyMessage(key2, payload, signature);
      expect(valid).toBe(false);
    });
  });


  describe('remote security — Rate Limiter (M32)', () => {
    it('allows requests within limit', () => {
      const limiter = new RateLimiter(5);
      for (let i = 0; i < 5; i++) {
        expect(limiter.allow()).toBe(true);
      }
    });

    it('throttles requests exceeding limit', () => {
      const limiter = new RateLimiter(3);
      expect(limiter.allow()).toBe(true);
      expect(limiter.allow()).toBe(true);
      expect(limiter.allow()).toBe(true);
      // 4th request should be throttled
      expect(limiter.allow()).toBe(false);
    });

    it('reset clears the window', () => {
      const limiter = new RateLimiter(2);
      expect(limiter.allow()).toBe(true);
      expect(limiter.allow()).toBe(true);
      expect(limiter.allow()).toBe(false);
      limiter.reset();
      expect(limiter.allow()).toBe(true);
    });

    it('MAX_MESSAGE_SIZE is 1024 bytes', () => {
      expect(MAX_MESSAGE_SIZE).toBe(1024);
    });
  });


  describe('remote — break commands', () => {
    it('RemoteCommand action type includes skipBreak and extendBreak', () => {
      // Type-level test: ensure the action union includes break commands
      // This validates that the types compile correctly
      const skipCmd: import('../src/domain/remote').RemoteCommand = {
        type: 'command',
        action: 'skipBreak',
      };
      const extendCmd: import('../src/domain/remote').RemoteCommand = {
        type: 'command',
        action: 'extendBreak',
        payload: { seconds: 300 },
      };
      expect(skipCmd.action).toBe('skipBreak');
      expect(extendCmd.action).toBe('extendBreak');
      expect(extendCmd.payload?.seconds).toBe(300);
    });
  });


  describe('Remote requestState command', () => {
    it('requestState is a valid command action type', () => {
      const cmd: import('../src/domain/remote').RemoteCommand = {
        type: 'command',
        action: 'requestState',
      };
      expect(cmd.action).toBe('requestState');
    });
  });


  // ---------------------------------------------------------------------------
  // Sprint 4: displayChannel Tests
  // ---------------------------------------------------------------------------

  describe('displayChannel — serialization helpers', () => {
    it('serializeColorUpMap converts Map to array', () => {
      const map = new Map<number, { id: string; value: number; color: string; label: string }[]>();
      map.set(3, [{ id: '1', value: 25, color: '#ff0000', label: 'Red' }]);
      map.set(7, [{ id: '2', value: 100, color: '#0000ff', label: 'Blue' }]);
      const result = serializeColorUpMap(map);
      expect(result).toHaveLength(2);
      expect(result![0].levelIndex).toBe(3);
      expect(result![0].denoms[0].value).toBe(25);
      expect(result![1].levelIndex).toBe(7);
    });

    it('serializeColorUpMap returns undefined for empty/undefined', () => {
      expect(serializeColorUpMap(undefined)).toBeUndefined();
      expect(serializeColorUpMap(new Map())).toBeUndefined();
    });

    it('deserializeColorUpMap converts array back to Map', () => {
      const schedule = [
        { levelIndex: 3, denoms: [{ id: '1', value: 25, color: '#ff0000', label: 'Red' }] },
        { levelIndex: 7, denoms: [{ id: '2', value: 100, color: '#0000ff', label: 'Blue' }] },
      ];
      const map = deserializeColorUpMap(schedule);
      expect(map).toBeInstanceOf(Map);
      expect(map!.size).toBe(2);
      expect(map!.get(3)![0].value).toBe(25);
      expect(map!.get(7)![0].value).toBe(100);
    });

    it('deserializeColorUpMap returns undefined for empty/undefined', () => {
      expect(deserializeColorUpMap(undefined)).toBeUndefined();
      expect(deserializeColorUpMap([])).toBeUndefined();
    });

    it('round-trips through serialize/deserialize', () => {
      const original = new Map<number, { id: string; value: number; color: string; label: string }[]>();
      original.set(5, [{ id: 'a', value: 50, color: '#00ff00', label: 'Green' }]);
      const serialized = serializeColorUpMap(original);
      const restored = deserializeColorUpMap(serialized);
      expect(restored!.size).toBe(original.size);
      expect(restored!.get(5)![0].value).toBe(50);
    });
  });
});

// ---------------------------------------------------------------------------
// Remote — display URL functions & hello handshake
// ---------------------------------------------------------------------------

describe('remote — display URL functions', () => {
  it('buildDisplayUrl includes peer ID as hash parameter', () => {
    const url = buildDisplayUrl('PKR-ABCDEFGH', generateSecret());
    expect(url).toContain('#display=PKR-ABCDEFGH');
  });

  it('buildDisplayUrl uses correct base URL', () => {
    const url = buildDisplayUrl('PKR-ABCDEFGH', generateSecret());
    expect(url).toMatch(/^https?:\/\/.+#display=PKR-ABCDEFGH&s=.+&v=3$/);
  });

  it('parseDisplayHash extracts valid peer ID', () => {
    const secret = generateSecret();
    expect(parseDisplayHash('#display=PKR-AB3D5XYZ')).toBeNull();
    expect(parseDisplayHash(new URL(buildDisplayUrl('PKR-AB3D5XYZ', secret)).hash)).toEqual({ peerId: 'PKR-AB3D5XYZ', secret });
  });

  it('parseDisplayHash returns null for invalid format', () => {
    expect(parseDisplayHash('#display=invalid')).toBeNull();
    expect(parseDisplayHash('#display=')).toBeNull();
    expect(parseDisplayHash('#remote=PKR-AB3D5XYZ')).toBeNull();
  });

  it('parseDisplayHash returns null for missing prefix', () => {
    expect(parseDisplayHash('#PKR-AB3D5XYZ')).toBeNull();
    expect(parseDisplayHash('')).toBeNull();
  });
});

describe('remote — hello handshake', () => {
  it('isHelloMessage validates display hello', () => {
    expect(isHelloMessage({ type: 'hello', role: 'display', version: 3, device: null, hmac: 'a'.repeat(64) })).toBe(true);
  });

  it('isHelloMessage validates remote hello', () => {
    expect(isHelloMessage({ type: 'hello', role: 'admin', version: 3, device: generateSecret(), hmac: 'a'.repeat(64) })).toBe(true);
  });

  it('isHelloMessage rejects invalid messages', () => {
    expect(isHelloMessage({ type: 'command', action: 'play' })).toBe(false);
    expect(isHelloMessage({ type: 'hello' })).toBe(false);
    expect(isHelloMessage({ type: 'hello', role: 'spectator', version: 2 })).toBe(false);
    expect(isHelloMessage(null)).toBe(false);
  });
});

describe('HMAC security', () => {
  it('buildHmacPayload includes serialized payload', () => {
    const payload = buildHmacPayload('eliminatePlayer', 1234567890, { playerId: 'p1', eliminatorId: 'p2' });
    expect(payload).toContain('eliminatePlayer');
    expect(payload).toContain('1234567890');
    expect(payload).toContain('eliminatorId');
    expect(payload).toContain('playerId');
  });

  it('buildHmacPayload without payload matches format with empty trailing', () => {
    const payload = buildHmacPayload('toggle', 1234567890);
    expect(payload).toBe('command:toggle:1234567890:');
  });
});

describe('Remote HMAC security', () => {
  it('signMessage produces 64-char hex string', async () => {
    const key = await crypto.subtle.importKey(
      'raw', new Uint8Array(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
    );
    const sig = await signMessage(key, 'test-payload');
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
  });

  it('verifyMessage accepts valid signature', async () => {
    const key = await crypto.subtle.importKey(
      'raw', new Uint8Array(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
    );
    const payload = buildHmacPayload('toggle', 1234567890);
    const sig = await signMessage(key, payload);
    expect(await verifyMessage(key, payload, sig)).toBe(true);
  });

  it('verifyMessage rejects tampered signature', async () => {
    const key = await crypto.subtle.importKey(
      'raw', new Uint8Array(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
    );
    const payload = buildHmacPayload('toggle', 1234567890);
    const sig = await signMessage(key, payload);
    const tampered = sig.slice(0, -2) + '00';
    expect(await verifyMessage(key, payload, tampered)).toBe(false);
  });

  it('verifyMessage rejects non-hex signature', async () => {
    const key = await crypto.subtle.importKey(
      'raw', new Uint8Array(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
    );
    expect(await verifyMessage(key, 'test', 'not-hex')).toBe(false);
  });

  it('buildHmacPayload sorts payload keys', () => {
    const result = buildHmacPayload('eliminatePlayer', 123, { playerId: 'p1', eliminatorId: 'p2' });
    expect(result.indexOf('eliminatorId')).toBeLessThan(result.indexOf('playerId'));
  });
});
