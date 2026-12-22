import type { TournamentConfig } from './types';
import { checkBlindChipCompatibility } from './chips';

interface Edit {
  index: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
}

/** Preserve the current level object, schedule, clock anchor and player undo history. */
export function editFutureBlinds(config: TournamentConfig, currentIndex: number, edit: Edit) {
  const { levels, anteEnabled, anteMode, chips } = config;
  const { index, smallBlind, bigBlind } = edit;
  const level = levels[index];
  if (!level || level.type !== 'level' || index <= currentIndex) return { error: 'futureBlinds.started' } as const;

  const ante = !anteEnabled ? 0 : anteMode === 'bigBlindAnte' ? bigBlind : edit.ante;
  if (![smallBlind, bigBlind, ante].every(value => Number.isSafeInteger(value) && value <= Number.MAX_SAFE_INTEGER / 100)
    || smallBlind <= 0 || bigBlind <= smallBlind || ante < 0) return { error: 'futureBlinds.invalid' } as const;

  const previous = levels.slice(0, index).reverse().find(l => l.type === 'level');
  const next = levels.slice(index + 1).find(l => l.type === 'level');
  if (bigBlind < (previous?.bigBlind ?? 0) || bigBlind > (next?.bigBlind ?? Infinity)) {
    return { error: 'futureBlinds.order' } as const;
  }
  const replacement = { ...level, smallBlind, bigBlind, ante };
  if (chips.enabled && chips.denominations.length) {
    const active = chips.denominations.filter(d => !chips.colorUpEnabled ||
      !chips.colorUpSchedule.some(slot => slot.denomId === d.id && slot.levelIndex <= index));
    if (!active.length || checkBlindChipCompatibility([replacement], active).length) {
      return { error: 'futureBlinds.chips' } as const;
    }
  }
  return { levels: levels.map((item, i) => index === i ? replacement : item) };
}
