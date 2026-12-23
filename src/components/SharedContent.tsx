import { lazy, Suspense, useState } from 'react';
import { useTranslation } from '../i18n';
import type { useSharedPayloads } from '../hooks/useSharedPayloads';
import { computeBlindStructureSummary, saveAtomically, saveTemplate } from '../domain/logic';
import type { TournamentConfig } from '../domain/types';
import { showToast } from '../domain/toast';
import { SectionErrorBoundary } from './ErrorBoundary';
import { LoadingFallback } from './LoadingFallback';

const SharedResultView = lazy(() => import('./SharedResultView').then(m => ({ default: m.SharedResultView })));
const SharedLeagueView = lazy(() => import('./SharedLeagueView').then(m => ({ default: m.SharedLeagueView })));

interface Props {
  shared: ReturnType<typeof useSharedPayloads>;
  setup: boolean;
  onApply: (config: TournamentConfig) => void;
}

export function SharedContent({ shared, setup, onApply }: Props) {
  const { t } = useTranslation();
  const {
    invalidShare, setInvalidShare, importedTemplate, setImportedTemplate,
    sharedResult, setSharedResult, sharedLeague, setSharedLeague,
  } = shared;
  const [copyingTemplate, setCopyingTemplate] = useState(false);
  const structure = importedTemplate && computeBlindStructureSummary(importedTemplate.levels);

  async function copySharedTemplate() {
    if (!importedTemplate || copyingTemplate) return;
    setCopyingTemplate(true);
    try {
      await saveAtomically(() => saveTemplate(importedTemplate.name, importedTemplate));
      setImportedTemplate(null);
      showToast(t('interchange.templateImported'));
    } catch {
      showToast(t('shared.copyFailed'));
    } finally {
      setCopyingTemplate(false);
    }
  }

  return (
    <>
      {invalidShare && <aside role="alert" className="p-3 text-center bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        {t('shared.invalid')}
        <button className="min-h-11 px-2 underline" onClick={() => setInvalidShare(false)}>{t('common.close')}</button>
      </aside>}
      {importedTemplate && structure && setup && (
        <aside data-testid="shared-preview" className="mx-auto p-4 bg-sky-50 text-sky-950 dark:bg-sky-950 dark:text-sky-100">
          <p>{t('shared.preview', {
            name: importedTemplate.name, players: importedTemplate.players.length,
            levels: structure.levelCount, breaks: structure.breakCount,
          })}</p>
          <fieldset disabled={copyingTemplate} aria-busy={copyingTemplate} className="flex flex-wrap gap-2 disabled:opacity-60">
            <button className="min-h-11 px-3 underline" onClick={() => setImportedTemplate(null)}>{t('common.cancel')}</button>
            <button className="min-h-11 px-3 underline" onClick={copySharedTemplate}>{t('shared.copy')}</button>
            <button className="min-h-11 px-3 font-bold underline" onClick={() => {
              onApply(importedTemplate);
              setImportedTemplate(null);
            }}>{t('shared.apply')}</button>
          </fieldset>
        </aside>
      )}
      {/* Shared Result Modal (from QR code) */}
      {sharedResult && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <SharedResultView result={sharedResult} onClose={() => setSharedResult(null)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Shared League Standings Modal (from QR code) */}
      {sharedLeague && (
        <SectionErrorBoundary><Suspense fallback={<LoadingFallback />}>
          <SharedLeagueView
            leagueName={sharedLeague.leagueName}
            standings={sharedLeague.standings}
            onClose={() => setSharedLeague(null)}
          />
        </Suspense></SectionErrorBoundary>
      )}
    </>
  );
}
