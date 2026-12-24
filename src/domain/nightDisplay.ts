import type { NightPublic } from './nightPortal';
import type { Standing } from './night';

export const NIGHT_TV_CHANNEL = 'poker-timer-night-tv-v1';
export type Profile = 'welcome' | 'board' | 'clockOnly' | 'seatPlan' | 'final';
export interface NightScreen extends NightPublic {
  scores: (Standing & {rank:number})[];
  notice: string;
  podium: string[];
  last: string[];
  priorWinner: string;
  leader: Standing | null;
  playing: boolean;
}

// A broadcast is limited to this origin. Never send replies, private notes, draws or the address.
export function nightScreenValid(value: unknown): value is NightScreen {
  const d = value as NightScreen;
  const names = (arr: unknown) => Array.isArray(arr) && arr.every(i => typeof i === 'string');
  return !!d && typeof d.title === 'string' && typeof d.date === 'string' && typeof d.notice === 'string'
    && typeof d.priorWinner === 'string' && (d.leader === null || typeof d.leader?.name === 'string')
    && names(d.podium) && names(d.last) && Array.isArray(d.tables) && d.tables.every(names)
    && Array.isArray(d.scores) && d.scores.every(s => typeof s?.name === 'string' && Number.isInteger(s.rank) && Number.isInteger(s.knockouts) && Number.isFinite(s.points))
    && typeof d.playing === 'boolean' && Number.isInteger(d.total) && Number.isInteger(d.active)
    && !!d.clock && [d.clock.level, d.clock.small, d.clock.big, d.clock.ante, d.clock.nextSmall,
      d.clock.nextBig, d.clock.startIn, d.clock.seconds, d.clock.breakIn].every(Number.isFinite);
}
