import { useRefSync } from './useRefSync';
import { useState, useEffect, useRef, useCallback } from 'react';
import type { Settings } from '../domain/types';
import type { TranslationKey } from '../i18n/translations';
import { playVictorySound, playBubbleSound, playInTheMoneySound } from '../domain/sounds';
import { announceWinner, announceTournamentWinner, announceBubble, announceInTheMoney } from '../domain/speech';

interface Params {
  mode: 'setup' | 'game' | 'league';
  settings: Settings;
  tournamentFinished: boolean;
  bubbleActive: boolean;
  inTheMoney: boolean;
  winnerName?: string | undefined;
  pause: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

interface GameEventsReturn {
  showItmFlash: boolean;
  reset: () => void;
}

export function useGameEvents({
  mode,
  settings,
  tournamentFinished,
  bubbleActive,
  inTheMoney,
  winnerName,
  pause,
  t,
}: Params): GameEventsReturn {
  const voice = useRefSync(settings.voiceEnabled);
  const [showItmFlash, setShowItmFlash] = useState(false);

  // Auto-pause timer and play victory sound/voice when tournament finishes
  const victoryPlayedRef = useRef(false);
  useEffect(() => {
    if (mode === 'game' && tournamentFinished) {
      pause();
      if (!victoryPlayedRef.current) {
        victoryPlayedRef.current = true;
        const play = async () => {
          if (settings.soundEnabled) await playVictorySound();
          if (voice.current) {
            if (winnerName) {
              announceTournamentWinner(winnerName, t);
            } else {
              announceWinner(t);
            }
          }
        };
        void play();
      }
    }
    if (!tournamentFinished) {
      victoryPlayedRef.current = false;
    }
  }, [mode, tournamentFinished, winnerName, pause, settings.soundEnabled, voice, t]);

  // Bubble & ITM sound/voice/visual effects
  const prevBubbleRef = useRef(false);
  useEffect(() => {
    if (!showItmFlash) return;
    const timeout = setTimeout(() => setShowItmFlash(false), 5000);
    return () => clearTimeout(timeout);
  }, [showItmFlash]);

  useEffect(() => {
    if (mode === 'game') {
      // Bubble just started
      if (bubbleActive && !prevBubbleRef.current) {
        const play = async () => {
          if (settings.soundEnabled) await playBubbleSound();
          if (voice.current) announceBubble(t);
        };
        void play();
      }

      // Bubble just ended (burst) → show ITM flash
      if (!bubbleActive && prevBubbleRef.current && inTheMoney) {
        setShowItmFlash(true);
        const play = async () => {
          if (settings.soundEnabled) await playInTheMoneySound();
          if (voice.current) announceInTheMoney(t);
        };
        void play();
      }

      prevBubbleRef.current = bubbleActive;
    }
  }, [mode, bubbleActive, inTheMoney, settings.soundEnabled, voice, t]);

  // Reset function for switchToSetup
  const reset = useCallback(() => {
    setShowItmFlash(false);
    prevBubbleRef.current = false;
    victoryPlayedRef.current = false;
  }, []);

  return { showItmFlash, reset };
}
