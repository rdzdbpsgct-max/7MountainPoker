import { useSyncExternalStore } from 'react';
import { playerProfiles, subscribePlayerProfiles } from '../domain/logic';

export function usePlayerProfiles() {
  return useSyncExternalStore(subscribePlayerProfiles, playerProfiles);
}
