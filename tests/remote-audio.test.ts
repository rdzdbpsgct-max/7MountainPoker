import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { defaultConfig, defaultSettings, restartTournament } from '../src/domain/logic';
import { useRemoteHostBridge } from '../src/hooks/useRemoteHostBridge';
import type { RemoteCommand } from '../src/domain/remote';

const remote = vi.hoisted(() => ({ sendState: vi.fn(), send: vi.fn() }));
vi.mock('../src/hooks/useRemoteControl', () => ({
  useRemoteControl({ onCommand }: { onCommand: (cmd: RemoteCommand) => void }) {
    remote.send.mockImplementation(onCommand);
    return { hostRef: { current: remote } };
  },
}));

it.each([[true, false], [false, true], [true, true], [false, false]])(
  'remote mute round trip with sound=%s voice=%s', (soundEnabled, voiceEnabled) => {
    const config = defaultConfig();
    const { result } = renderHook(() => {
      const [settings, setSettings] = useState({ ...defaultSettings(), soundEnabled, voiceEnabled });
      useRemoteHostBridge({
        mode: 'game', config, settings, setSettings, timerState: restartTournament(config.levels),
        timerControls: { start: vi.fn(), pause: vi.fn(), toggleStartPause: vi.fn(), nextLevel: vi.fn(),
          previousLevel: vi.fn(), resetLevel: vi.fn(), extendLevel: vi.fn() },
        activePlayerCount: 2, bubbleActive: false, rebuyActive: false, addOnWindowOpen: false,
        bountyEnabled: false, averageStack: 500, tournamentElapsed: 0, isItm: false,
        onAdvanceDealer: vi.fn(), onEliminatePlayer: vi.fn(), onUpdatePlayerRebuys: vi.fn(),
        onUpdatePlayerAddOn: vi.fn(), setShowCallTheClock: vi.fn(), onAppendEvent: vi.fn(), t: key => key,
      });
      return settings;
    });
    const enabled = soundEnabled || voiceEnabled;
    expect(remote.sendState).toHaveBeenLastCalledWith(expect.objectContaining({ soundEnabled: enabled }));
    act(() => { remote.send({ action: 'toggleSound' }); });
    expect(result.current).toMatchObject({ soundEnabled: !enabled, voiceEnabled: false });
    expect(remote.sendState).toHaveBeenLastCalledWith(expect.objectContaining({ soundEnabled: !enabled }));
    act(() => { remote.send({ action: 'toggleSound' }); });
    expect(result.current).toMatchObject({ soundEnabled, voiceEnabled });
  },
);
