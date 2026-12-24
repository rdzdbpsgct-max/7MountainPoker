import { createContext } from 'react';

export type NightStart = 'instant' | 'open' | 'resume';
export const NightLaunch = createContext<((action: NightStart) => void) | null>(null);
