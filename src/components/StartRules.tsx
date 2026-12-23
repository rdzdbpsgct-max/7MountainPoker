import type { TournamentConfig } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { isPayoutEntry, moneyDigits } from '../domain/logic';
import { useTranslation } from '../i18n';

interface Props {
  config: TournamentConfig;
}

export function StartRules({ config }: Props) {
  const { t, language } = useTranslation();
  const { payout, bounty, rebuy, addOn, lateRegistration } = config;
  const money = (value: number) => value.toLocaleString(language, moneyDigits) + ' ' + CURRENCY_SYMBOLS[config.currency ?? 'EUR'];
  const split = payout.entries.every(isPayoutEntry)
    ? [...payout.entries].sort((a, b) => a.place - b.place).map(entry => payout.mode === 'percent'
      ? entry.value.toLocaleString(language) + '%' : money(entry.value))
    : [];
  const rules: string[] = [];
  if (config.anteEnabled) rules.push(config.anteMode === 'bigBlindAnte' ? t('app.anteBBA') : t('start.ante'));
  if (rebuy.enabled) {
    rules.push(t('setup.reviewRebuy') + ' · ' + money(rebuy.rebuyCost));
    if (rebuy.reEntryEnabled) rules.push(t('playerPanel.reEntry'));
    if (rebuy.separatePot) rules.push(t('start.separate'));
  }
  if (addOn.enabled) rules.push(t('finished.addOn') + ' · ' + money(addOn.cost));
  if (bounty.enabled) {
    const kind = bounty.type === 'progressive' ? t('pko.title')
      : (bounty.type === 'mystery' ? t('bountyEditor.mystery') + ' ' : '') + t('setup.reviewBounty');
    rules.push(kind + ' · ' + money(bounty.amount));
  }
  if (lateRegistration?.enabled) rules.push(t('start.late', { level: lateRegistration.levelLimit }));
  if (payout.rakePercent) rules.push(t('setup.fee') + ' · ' + payout.rakePercent.toLocaleString(language) + '%');
  if (payout.rakePerEntry) rules.push(t('payoutEditor.rakePerEntry') + ' · ' + money(payout.rakePerEntry));
  if (payout.addedMoney) rules.push(t('payoutEditor.addedMoney') + ' · ' + money(payout.addedMoney));
  if (payout.guarantee) rules.push(t('payoutEditor.guarantee') + ' · ' + money(payout.guarantee));
  return (
    <div className="space-y-2 text-sm text-gray-800 dark:text-gray-100 wrap-anywhere">
      <p><span className="font-semibold">{t('app.payout')}</span> · {split.join(' / ') || '—'}</p>
      {rules.length > 0 && (
        <div data-testid="active-rules" className="space-y-1">
          <h3 className="font-semibold">{t('start.rules')}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {rules.map(rule => <li key={rule} className="rounded-md bg-gray-200/80 dark:bg-gray-700/80 px-2 py-1">{rule}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
