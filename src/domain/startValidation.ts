import type { TranslationKey } from '../i18n';
import { validateConfig, validatePayoutConfig, loadLeagues } from './logic';
import { validProgressiveAmount } from './progressiveBounty';
import { fieldLimit } from './players';
import { openingSummary } from './startPlan';
import type { TournamentConfig } from './types';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/**
 * Centralized preflight checks for switching from setup/league into game mode.
 */
export type StartField = 'players' | 'tables' | 'blinds' | 'payout' | 'chips' | 'format' | 'league';

export interface StartIssue {
  field: StartField;
  message: string;
  playerIndex?: number | undefined;
  payoutTarget?: 'count' | 'values' | undefined;
}

export function collectStartIssues(config: TournamentConfig, t: Translate) {
  const issues: StartIssue[] = [];
  function add(field: StartField, message: string, target: Pick<StartIssue, 'playerIndex' | 'payoutTarget'> = {}) {
    if (!issues.some(issue => issue.message === message && issue.playerIndex === target.playerIndex)) {
      issues.push({ field, message, ...target });
    }
  }

  // Structural guards
  if (config.levels.filter((l) => l.type === 'level').length === 0) {
    add('blinds', t('app.noLevels'));
  }

  const plan = openingSummary(config);
  const limit = fieldLimit(config);
  if (plan.count > limit) add('players', t('desk.overLimit', { count: plan.count, limit }));
  // Keep the original list index, including any rows skipped as re-entries.
  const names = new Map<string, number>();
  config.players.forEach((player, playerIndex) => {
    if (player.originalPlayerId) return;
    const name = player.name.trim();
    const key = name.toLowerCase();
    if (!name) add('players', t('app.namesMissing'), { playerIndex });
    else if (names.has(key)) add('players', t('app.duplicateName', { name }), { playerIndex });
    else names.set(key, playerIndex);
  });
  if (config.waitingNames?.length && !config.lateRegistration?.enabled) add('players', t('desk.needsLate'));
  const waiting = new Set<string>();
  for (const name of config.waitingNames ?? []) {
    const key = name.trim().toLowerCase();
    if (names.has(key) || waiting.has(key)) {
      add('players', t('app.duplicateName', { name: name.trim() }), { playerIndex: names.get(key) });
    }
    waiting.add(key);
  }
  if (config.tables?.length && plan.seats !== undefined && plan.seats < plan.count) {
    add('tables', t('app.seatsMissing', { seats: plan.seats, players: plan.count }));
  }

  if (plan.count < 2) {
    add('players', t('app.minPlayersRequired'));
  }

  if (plan.count >= 2 && config.payout.entries.length > plan.count) {
    add('payout',
      t('app.morePlacesThanPlayers', {
        places: config.payout.entries.length,
        players: plan.count,
      }), { payoutTarget: 'count' },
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

  if (config.bounty.enabled && config.bounty.type === 'progressive' && !validProgressiveAmount(config.bounty.amount)) {
    add('format', t('pko.invalid'));
  }

  if (config.bounty.enabled && config.bounty.type === 'mystery' && !config.bounty.mysteryPool?.some(amount => amount > 0)) {
    add('format', t('app.mysteryPoolRequired'));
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
    const sortedPlaces = config.payout.entries.map(e => e?.place).sort((a, b) => a - b);
    const isContiguous = sortedPlaces.every((p, i) => p === i + 1);
    if (!isContiguous) {
      add('payout', t('app.payoutPlacesNotContiguous'), { payoutTarget: 'count' });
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
  for (const message of validatePayoutConfig(config.payout, undefined, t, plan.count >= 2 ? plan.net : undefined)) {
    add('payout', message, { payoutTarget: config.payout.entries.length ? 'values' : 'count' });
  }
  for (const issue of validateConfig(config, t)) add('blinds', issue.message);
  return issues;
}

export function collectStartErrors(config: TournamentConfig, t: Translate): string[] {
  return collectStartIssues(config, t).map(issue => issue.message);
}
