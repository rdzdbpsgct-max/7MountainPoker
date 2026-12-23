import {
  defaultPayoutConfig,
  defaultRebuyConfig,
  defaultAddOnConfig,
  defaultBountyConfig,
  defaultChipConfig,
} from '../src/domain/logic';
import type { Level, TournamentConfig, Player } from '../src/domain/types';

export function makeConfig(partial: Partial<TournamentConfig> & { name: string; levels: Level[] }): TournamentConfig {
  return {
    anteEnabled: false,
    anteMode: 'standard' as const,
    players: [],
    dealerIndex: 0,
    payout: defaultPayoutConfig(),
    rebuy: defaultRebuyConfig(),
    addOn: defaultAddOnConfig(),
    bounty: defaultBountyConfig(),
    chips: defaultChipConfig(),
    buyIn: 10,
    currency: 'EUR' as const,
    startingChips: 20000,
    ...partial,
  };
}

export function makePlayer(partial: Partial<Player> & { id: string; name: string }): Player {
  return {
    rebuys: 0,
    addOn: false,
    status: 'active',
    placement: null,
    eliminatedBy: null,
    knockouts: 0,
    ...partial,
  };
}
