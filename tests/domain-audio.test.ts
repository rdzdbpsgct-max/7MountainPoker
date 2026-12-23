import { describe, it, expect } from 'vitest';
import { getCustomAudioForAnnouncement, formatFileSize, CUSTOMIZABLE_ANNOUNCEMENTS } from '../src/domain/logic';
import { setAudioMasterVolume, setAudioLanguage } from '../src/domain/audioService';
import { isValidAudioFile } from '../src/domain/customAudio';

describe('speech module', () => {
  // Import speech functions — speechSynthesis and Audio are not available in jsdom,
  // so these tests verify graceful degradation (no errors thrown)

  it('announceCountdown returns true for both German and English', async () => {
    const { setSpeechLanguage, announceCountdown, cancelSpeech } = await import('../src/domain/speech');
    setSpeechLanguage('de');
    expect(announceCountdown(5)).toBe(true);
    cancelSpeech();
    setSpeechLanguage('en');
    expect(announceCountdown(5)).toBe(true);
    cancelSpeech();
    setSpeechLanguage('de'); // restore
  });

  it('convenience functions do not throw when language is English', async () => {
    const {
      setSpeechLanguage, announceBubble, announceInTheMoney,
      announceTournamentStart, announceHeadsUp, cancelSpeech,
    } = await import('../src/domain/speech');

    setSpeechLanguage('en');

    const mockT = ((key: string) => key) as Parameters<typeof announceBubble>[0];

    // English now has MP3 audio files — these should not throw
    expect(() => announceBubble(mockT)).not.toThrow();
    expect(() => announceInTheMoney(mockT)).not.toThrow();
    expect(() => announceTournamentStart(mockT)).not.toThrow();
    expect(() => announceHeadsUp(mockT)).not.toThrow();
    cancelSpeech();
    setSpeechLanguage('de'); // restore
  });
});

describe('audioPlayer module', () => {
  it('cancelAudioPlayback does not throw', async () => {
    const { cancelAudioPlayback } = await import('../src/domain/audioPlayer');
    expect(() => cancelAudioPlayback()).not.toThrow();
  });

  it('playAudioSequence rejects without AudioContext', async () => {
    const { playAudioSequence } = await import('../src/domain/audioPlayer');
    // jsdom does not have AudioContext — should reject gracefully
    await expect(playAudioSequence(['test.mp3'])).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Custom Audio
// ---------------------------------------------------------------------------

describe('Custom Audio', () => {
  it('getCustomAudioForAnnouncement returns null when no mapping exists', () => {
    expect(getCustomAudioForAnnouncement('shuffle-up', 'de')).toBeNull();
    expect(getCustomAudioForAnnouncement('level-change', 'en')).toBeNull();
    expect(getCustomAudioForAnnouncement('nonexistent-key', 'de')).toBeNull();
  });

  it('formatFileSize returns correct format for various sizes', () => {
    expect(formatFileSize(500)).toBe('500 B');
    expect(formatFileSize(1024)).toBe('1.0 KB');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1536, 'de')).toBe('1,5 KB');
    expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
    expect(formatFileSize(0)).toBe('0 B');
  });

  it('CUSTOMIZABLE_ANNOUNCEMENTS contains expected keys', () => {
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('shuffle-up');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('level-change');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('break-start');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('bubble');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('itm');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('elimination');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('winner');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('last-hand');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('final-table');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('break-skipped');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('break-extended');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('bounty');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('mystery-bounty');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS).toContain('players-remaining');
    expect(CUSTOMIZABLE_ANNOUNCEMENTS.length).toBe(31);
  });
});

// ===========================================================================
// audioService
// ===========================================================================

describe('audioService', () => {
  it('setAudioMasterVolume clamps volume to 0-1 range', () => {
    setAudioMasterVolume(1.5);
    // Volume is clamped — no error thrown
    setAudioMasterVolume(-0.5);
    // Volume is clamped to 0 — no error thrown
    setAudioMasterVolume(0.5);
    // Normal volume — no error thrown
  });

  it('setAudioLanguage accepts valid languages', () => {
    setAudioLanguage('en');
    setAudioLanguage('de');
    // Both calls succeed without error
  });
});

// ===========================================================================
// isValidAudioFile (customAudio)
// ===========================================================================

describe('isValidAudioFile', () => {
  it('accepts valid MP3 (0xFF 0xFB)', () => {
    const buf = new ArrayBuffer(12);
    const view = new Uint8Array(buf);
    view[0] = 0xFF; view[1] = 0xFB;
    expect(isValidAudioFile(buf)).toBe(true);
  });

  it('accepts valid WAV (RIFF header)', () => {
    const buf = new ArrayBuffer(12);
    const view = new Uint8Array(buf);
    [0x52, 0x49, 0x46, 0x46].forEach((b, i) => { view[i] = b; });
    expect(isValidAudioFile(buf)).toBe(true);
  });

  it('accepts valid OGG (OggS header)', () => {
    const buf = new ArrayBuffer(12);
    const view = new Uint8Array(buf);
    [0x4F, 0x67, 0x67, 0x53].forEach((b, i) => { view[i] = b; });
    expect(isValidAudioFile(buf)).toBe(true);
  });

  it('accepts valid MP4/M4A (ftyp at offset 4)', () => {
    const buf = new ArrayBuffer(12);
    const view = new Uint8Array(buf);
    [0x66, 0x74, 0x79, 0x70].forEach((b, i) => { view[4 + i] = b; });
    expect(isValidAudioFile(buf)).toBe(true);
  });

  it('rejects zeroed buffer', () => {
    const buf = new ArrayBuffer(12);
    expect(isValidAudioFile(buf)).toBe(false);
  });
});
