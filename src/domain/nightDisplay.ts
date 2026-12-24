import { validNightDate } from './nightCalendar';
import { portalName, validNightClock, validNightText, type NightPublic } from './nightPortal';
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

function count(value: number, max = 1_000_000_000) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function standing(row: Standing, leader = false) {
  // A tie can combine several names in the leader line.
  return !!row && (leader ? validNightText(row.name, 16_384) : portalName(row.name))
    && Number.isFinite(row.points) && count(row.knockouts) && count(row.wins)
    && count(row.appearances) && count(row.best, 96) && count(row.streak);
}

// A broadcast is limited to this origin. Never send replies, private notes, draws or the address.
export function nightScreenValid(value: unknown): value is NightScreen {
  const d = value as NightScreen;
  const names = (arr: unknown, limit: number) => Array.isArray(arr) && arr.length <= limit && arr.every(portalName);
  return !!d && validNightText(d.title, 80) && (d.date === '' || validNightDate(d.date)) && validNightText(d.notice, 160)
    && validNightText(d.priorWinner, 40) && (d.leader === null || standing(d.leader, true))
    && names(d.podium, 3) && names(d.last, 5) && Array.isArray(d.tables) && d.tables.length <= 96
    && d.tables.every(table => names(table, 96)) && d.tables.flat().length === d.active
    && Array.isArray(d.scores) && d.scores.length <= 96
    && d.scores.every(s => standing(s) && count(s.rank, 96) && s.rank > 0)
    && typeof d.playing === 'boolean' && count(d.total, 96) && count(d.active, d.total)
    && (d.handOpen === undefined || typeof d.handOpen === 'boolean')
    && count(d.hand) && (d.handNumber === undefined || count(d.handNumber))
    && Array.isArray(d.ready) && d.ready.length <= 96 && d.ready.every(n => count(n, 96) && n > 0)
    && validNightClock(d.clock);
}
