import type { TranslationKey } from '../i18n';
import { validateConfig, validatePayoutConfig, loadLeagues } from './logic';
import type { TournamentConfig } from './types';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/**
 * Centralized preflight checks for switching from setup/league into game mode.
 */
export type StartField = 'players' | 'blinds' | 'payout' | 'chips' | 'format' | 'league';

export function collectStartIssues(config: TournamentConfig, t: Translate) {
  const issues: { field: StartField; message: string }[] = [];
  function add(field: StartField, message: string) {
    if (!issues.some(issue => issue.message === message)) issues.push({ field, message });
  }

  // Structural guards
  if (config.levels.filter((l) => l.type === 'level').length === 0) {
    add('blinds', t('app.noLevels'));
  }

  if (config.players.length < 2) {
    add('players', t('app.minPlayersRequired'));
  }

  if (config.players.length >= 2 && config.payout.entries.length > config.players.length) {
    add('payout',
      t('app.morePlacesThanPlayers', {
        places: config.payout.entries.length,
        players: config.players.length,
      }),
    );
  }

  // Starting chips must be positive
  if (config.startingChips <= 0) {
    add('chips', t('app.startingChipsMustBePositive'));
  }

  // Bounty amount must be positive when bounty is enabled
  if (config.bounty.enabled && config.bounty.amount <= 0 && config.bounty.type === 'fixed') {
    add('format', t('app.bountyAmountMustBePositive'));
  }

  // Blind levels must be monotonically increasing (BB[i] >= BB[i-1])
  const playLevels = config.levels.filter((l) => l.type === 'level');
  for (let i = 1; i < playLevels.length; i++) {
    const prevBB = playLevels[i - 1]?.bigBlind ?? 0;
    const currBB = playLevels[i]?.bigBlind ?? 0;
    if (currBB < prevBB) {
      add('blinds', t('app.blindsNotMonotonic', { n: i + 1, bb: currBB, prevBb: prevBB }));
      break; // one warning is enough
    }
  }

  // Payout places must be contiguous (1, 2, 3, ...)
  if (config.payout.entries.length > 0) {
    const sortedPlaces = [...config.payout.entries].map(e => e.place).sort((a, b) => a - b);
    const isContiguous = sortedPlaces.every((p, i) => p === i + 1);
    if (!isContiguous) {
      add('payout', t('app.payoutPlacesNotContiguous'));
    }
  }

  // Dangling league reference check
  if (config.leagueId) {
    const leagues = loadLeagues();
    if (!leagues.some((l) => l.id === config.leagueId)) {
      add('league', t('app.leagueNotFound'));
    }
  }

  // The number of payout places cannot be assessed until players are present.
  for (const message of validatePayoutConfig(config.payout, undefined, t)) add('payout', message);
  for (const issue of validateConfig(config, t)) add('blinds', issue.message);
  return issues;
}

export function collectStartErrors(config: TournamentConfig, t: Translate): string[] {
  return collectStartIssues(config, t).map(issue => issue.message);
}
