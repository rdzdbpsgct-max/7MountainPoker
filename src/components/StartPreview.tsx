import { createPortal } from 'react-dom';
import { useTranslation } from '../i18n';
import type { TournamentConfig } from '../domain/types';
import { CURRENCY_SYMBOLS } from '../domain/types';
import { moneyDigits, openingSummary, computeBlindStructureSummary } from '../domain/logic';
import { collectStartIssues } from '../domain/startValidation';
import { BottomSheet } from './BottomSheet';
import { StartRules } from './StartRules';

interface Props {
  config: TournamentConfig;
  title: string;
  fallback: boolean;
  onClose: () => void;
  onLoad: () => void;
  onStart: () => void;
}

export function StartPreview({ config, title, fallback, onClose, onLoad, onStart }: Props) {
  const { t, language } = useTranslation();
  const issues = collectStartIssues(config, t);
  const plan = openingSummary(config);
  const blinds = computeBlindStructureSummary(config.levels);
  const money = (value: number) => value.toLocaleString(language, moneyDigits) + ' ' + CURRENCY_SYMBOLS[config.currency ?? 'EUR'];
  return createPortal(
    <BottomSheet onClose={onClose} ariaLabelledBy="draft-title" maxWidth="max-w-md">
      <div className="space-y-4 p-4 text-sm text-gray-800 dark:text-gray-100">
        <h2 id="draft-title" data-dialog-focus tabIndex={-1} className="font-bold text-lg wrap-anywhere">{title}</h2>
        {fallback && <p className="text-amber-900 dark:text-amber-200">{t('home.defaults')}</p>}
        <div className="space-y-1">
          <p className="font-semibold">{t('section.playerCount', { n: plan.count })} · {t('start.terms', {
            fee: money(config.buyIn), chips: config.startingChips.toLocaleString(language),
          })}</p>
          <p>{t('config.summary', { levels: blinds.levelCount, breaks: blinds.breakCount, min: blinds.avgMinutes })}</p>
          <p>{t('setup.initialCash')} · {money(plan.collect)}</p>
        </div>
        <StartRules config={config} />
        {plan.count > 0 && <details open={plan.count <= 8}>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{t('app.players')}</summary>
          <p className="wrap-anywhere">{config.players.map(player => player.name).join(' · ')}</p>
        </details>}
        {issues.length > 0 && <p role="status" className="text-amber-900 dark:text-amber-200">{issues[0]?.message}</p>}
        <p className="text-xs text-gray-600 dark:text-gray-300">{t('start.draftNotice')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="desk-btn grow" onClick={onClose}>{t('accessibility.cancel')}</button>
          <button type="button" className="desk-btn grow" onClick={onLoad}>{t('home.load')}</button>
          {!issues.length && <button type="button" data-testid="draft-start" className="w-full min-h-11 rounded-lg text-white btn-accent-gradient font-bold" onClick={onStart}>
            {t('app.startTournament')}
          </button>}
        </div>
      </div>
    </BottomSheet>, document.body,
  );
}
