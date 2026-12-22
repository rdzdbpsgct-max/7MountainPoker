import { useState } from 'react';
import { useTranslation } from '../i18n';
import { initAudio, playChimeSound } from '../domain/sounds';
import { initSpeech, announceTournamentStart } from '../domain/speech';
import { getSharedAudioContext } from '../domain/audioContext';

interface Props {
  voiceEnabled: boolean;
  soundEnabled: boolean;
  className?: string | undefined;
}

type TestState = 'idle' | 'playing' | 'ok' | 'blocked' | 'muted';

/**
 * Plays a chime (and a short voice sample) so the host can check volume,
 * Bluetooth speaker and silent switch before the tournament starts.
 */
export function SoundTestButton({ voiceEnabled, soundEnabled, className }: Props) {
  const { t } = useTranslation();
  const [state, setState] = useState<TestState>('idle');

  const runTest = () => {
    if (!soundEnabled && !voiceEnabled) {
      setState('muted');
      return;
    }
    initAudio();
    initSpeech();
    setState('playing');
    void (soundEnabled ? playChimeSound() : Promise.resolve())
      .then(() => {
        if (voiceEnabled) announceTournamentStart(t);
        const ctx = getSharedAudioContext();
        setState(ctx && ctx.state !== 'running' ? 'blocked' : 'ok');
      })
      .catch(() => setState('blocked'));
  };

  const hint =
    state === 'ok' ? t('soundTest.ok')
    : state === 'blocked' ? t('soundTest.blocked')
    : state === 'muted' ? t('soundTest.muted')
    : null;

  return (
    <div className={className}>
      <button
        type="button"
        onClick={runTest}
        disabled={state === 'playing'}
        data-testid="sound-test"
        className="w-full min-h-11 px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600/60 bg-white dark:bg-gray-800/80 text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 active:scale-[0.97] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <span aria-hidden="true">🔊</span>
        {state === 'playing' ? t('soundTest.playing') : t('soundTest.button')}
      </button>
      {hint && (
        <p role="status" className={`mt-1.5 text-xs ${state === 'ok' ? 'text-gray-600 dark:text-gray-400' : 'text-amber-700 dark:text-amber-300'}`}>
          {hint}
        </p>
      )}
    </div>
  );
}
