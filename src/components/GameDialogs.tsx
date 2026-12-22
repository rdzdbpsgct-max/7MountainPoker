import { lazy, Suspense, type ComponentProps } from 'react';
import type { TournamentConfig, TournamentEvent } from '../domain/types';
import { computePrizePool } from '../domain/logic';
import type { useModalManager } from '../hooks/useModalManager';
import type { GameComputedState } from '../hooks/useGameComputedState';
import { SectionErrorBoundary } from './ErrorBoundary';

const HelpCenter = lazy(() => import('./HelpCenter').then(m => ({ default: m.HelpCenter })));
const StatsDashboard = lazy(() => import('./StatsDashboard').then(m => ({ default: m.StatsDashboard })));
const TournamentLog = lazy(() => import('./TournamentLog').then(m => ({ default: m.TournamentLog })));
const PayoutOverlay = lazy(() => import('./PayoutOverlay').then(m => ({ default: m.PayoutOverlay })));
const IcmCalculator = lazy(() => import('./IcmCalculator').then(m => ({ default: m.IcmCalculator })));
const LeagueLiveTable = lazy(() => import('./LeagueLiveTable').then(m => ({ default: m.LeagueLiveTable })));
const GameSettingsModal = lazy(() => import('./GameSettingsModal').then(m => ({ default: m.GameSettingsModal })));

interface Props {
  mode: 'setup' | 'league' | 'game';
  modals: ReturnType<typeof useModalManager>;
  config: TournamentConfig;
  tournamentEvents: TournamentEvent[];
  leagueDisplayData: GameComputedState['leagueDisplayData'];
  settingsProps: Omit<ComponentProps<typeof GameSettingsModal>, 'config' | 'open' | 'onClose' | 'onShowInstallGuide' | 'onShowIcm'>;
}

export function GameDialogs({ mode, modals, config, tournamentEvents, leagueDisplayData, settingsProps }: Props) {
  return (
    <>
      {/* Help Center */}
      {modals.showHelp && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <HelpCenter onClose={() => modals.setShowHelp(false)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Statistics Dashboard */}
      {modals.showStats && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <StatsDashboard onClose={() => modals.setShowStats(false)} />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Tournament Log */}
      {modals.showTournamentLog && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <TournamentLog
            events={tournamentEvents}
            players={config.players}
            onClose={() => modals.setShowTournamentLog(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Payout Overlay */}
      {modals.showPayoutOverlay && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <PayoutOverlay
            config={config}
            players={config.players}
            onClose={() => modals.setShowPayoutOverlay(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Game Settings Modal */}
      {modals.showGameSettings && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <GameSettingsModal
            open={modals.showGameSettings}
            onClose={() => modals.setShowGameSettings(false)}
            config={config}
            {...settingsProps}
            onShowInstallGuide={() => modals.setShowInstallGuide(true)}
            onShowIcm={() => modals.setShowIcm(true)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* ICM Calculator */}
      {modals.showIcm && mode === 'game' && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <IcmCalculator
            players={config.players}
            payout={config.payout}
            prizePool={computePrizePool(config.players, config.buyIn, config.rebuy.enabled ? config.rebuy.rebuyCost : undefined, config.addOn.enabled ? config.addOn.cost : 0, config.rebuy.separatePot, config.payout)}
            currency={config.currency}
            onClose={() => modals.setShowIcm(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}

      {/* Live league table */}
      {modals.showLeagueLive && mode === 'game' && leagueDisplayData && (
        <SectionErrorBoundary><Suspense fallback={null}>
          <LeagueLiveTable
            leagueName={leagueDisplayData.name}
            standings={leagueDisplayData.standings}
            isLive={leagueDisplayData.isLive}
            onClose={() => modals.setShowLeagueLive(false)}
          />
        </Suspense></SectionErrorBoundary>
      )}
    </>
  );
}
