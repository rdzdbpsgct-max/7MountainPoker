import { describe, it, expect } from 'vitest';
import { getLayoutConfig, DISPLAY_LAYOUTS } from '../src/domain/logic';
import { detectPlatform, detectDesktopOS } from '../src/domain/platform';
import { isPresentationApiAvailable, buildPresentationUrl } from '../src/domain/presentationApi';

describe('DisplayLayout type', () => {
  it('should accept valid display layout values', () => {
    const layouts: import('../src/domain/types').DisplayLayout[] = ['standard', 'compact', 'timer-only', 'ultra-large'];
    expect(layouts).toHaveLength(4);
  });
});

describe('displayLayouts', () => {
  it('getLayoutConfig returns standard layout by default', () => {
    const cfg = getLayoutConfig('standard');
    expect(cfg.timerFlex).toBe(55);
    expect(cfg.secondaryFlex).toBe(45);
    expect(cfg.showSecondary).toBe(true);
    expect(cfg.showTicker).toBe(true);
  });

  it('getLayoutConfig returns compact layout', () => {
    const cfg = getLayoutConfig('compact');
    expect(cfg.timerFlex).toBe(40);
    expect(cfg.secondaryFlex).toBe(60);
    expect(cfg.showSecondary).toBe(true);
  });

  it('getLayoutConfig returns timer-only layout', () => {
    const cfg = getLayoutConfig('timer-only');
    expect(cfg.showSecondary).toBe(false);
    expect(cfg.showTicker).toBe(false);
    expect(cfg.timerFlex).toBe(100);
  });

  it('getLayoutConfig returns ultra-large layout', () => {
    const cfg = getLayoutConfig('ultra-large');
    expect(cfg.timerFlex).toBe(70);
    expect(cfg.secondaryFlex).toBe(30);
    expect(cfg.showSecondary).toBe(true);
    expect(cfg.timerFontScale).toBeGreaterThan(1);
  });

  it('getLayoutConfig defaults to standard for undefined', () => {
    const cfg = getLayoutConfig(undefined);
    expect(cfg.timerFlex).toBe(55);
  });

  it('DISPLAY_LAYOUTS has all 4 variants with labels', () => {
    expect(DISPLAY_LAYOUTS).toHaveLength(4);
    expect(DISPLAY_LAYOUTS.map((l: { id: string }) => l.id)).toEqual(['standard', 'compact', 'timer-only', 'ultra-large']);
    for (const l of DISPLAY_LAYOUTS) {
      expect(l.labelKey).toBeTruthy();
      expect(l.descKey).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// Platform detection
// ---------------------------------------------------------------------------

describe('platform detection', () => {
  const originalUA = navigator.userAgent;
  const originalPlatform = navigator.platform;

  afterEach(() => {
    Object.defineProperty(navigator, 'userAgent', { value: originalUA, configurable: true });
    Object.defineProperty(navigator, 'platform', { value: originalPlatform, configurable: true });
  });

  it('detectPlatform returns desktop by default', () => {
    expect(detectPlatform()).toBe('desktop');
  });

  it('detectPlatform returns android for Android UA', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36',
      configurable: true,
    });
    expect(detectPlatform()).toBe('android');
  });

  it('detectPlatform returns ios for iPhone UA', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
      configurable: true,
    });
    expect(detectPlatform()).toBe('ios');
  });

  it('detectDesktopOS returns macos for Mac platform', () => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
    expect(detectDesktopOS()).toBe('macos');
  });

  it('detectDesktopOS returns windows for Win32 platform', () => {
    Object.defineProperty(navigator, 'platform', { value: 'Win32', configurable: true });
    expect(detectDesktopOS()).toBe('windows');
  });
});

describe('Presentation API', () => {
  it('isPresentationApiAvailable returns false in test env', () => {
    expect(isPresentationApiAvailable()).toBe(false);
  });

  it('buildPresentationUrl includes display hash', () => {
    const url = buildPresentationUrl('PKR-AB3D5XYZ');
    expect(url).toContain('#display=PKR-AB3D5XYZ');
  });

  it('buildPresentationUrl uses current origin', () => {
    const url = buildPresentationUrl('PKR-XYZ99ABC');
    expect(url).toMatch(/^https?:\/\//);
  });
});
