import { usePlayerProfiles } from '../hooks/usePlayerProfiles';
import { useState, useCallback, useMemo } from 'react';
import type { Player } from '../domain/types';
import { rosterSelection, regularNames, normalizePlayerName, DEFAULT_FIELD_LIMIT, generatePlayerId, movePlayer, shufflePlayers, loadPlayerDatabase, previewPlayerNames, applyPlayerNameList } from '../domain/logic';
import { useTranslation } from '../i18n';
import { NumberStepper } from './NumberStepper';

interface Props {
  limit?: number | undefined;
  players: Player[];
  nameIssues?: ReadonlyMap<number, string> | undefined;
  dealerIndex: number;
  onChange: (players: Player[], dealerIndex: number, waiting?: string[]) => void;
  multiTableEnabled?: boolean | undefined;
  onShuffleToTables?: (() => void) | undefined;
}

/**
 * Inner component that owns drag state.
 * Re-keyed externally when players.length changes.
 */
function PlayerManagerInner({ players, nameIssues, dealerIndex, onChange, multiTableEnabled, onShuffleToTables, limit = DEFAULT_FIELD_LIMIT }: Props) {
  const { t } = useTranslation();
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setChosen] = useState<string[]>([]);
  const [find, setFind] = useState('');
  const [pasteText, setPasteText] = useState('');
  const { names: pastedNames, duplicates } = useMemo(() => previewPlayerNames(pasteText), [pasteText]);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [showShuffleConfirm, setShowShuffleConfirm] = useState(false);

  // Load registered player names for autocomplete (sorted by most recently played)
  const profiles = usePlayerProfiles();
  const roster = useMemo(() => profiles.projection(players), [profiles, players]);
  const registeredNames = useMemo(() => {
    const db = loadPlayerDatabase();
    return regularNames([...db]
      .sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''))
      .map(p => roster.name(p.name)));
  }, [roster]);

  const chosen = regularNames(picked.map(roster.name));
  const occupied = new Set(players.map(p => normalizePlayerName(roster.name(p.name))));
  const additional = chosen.filter(name => !occupied.has(normalizePlayerName(name)));
  const pick = (append: boolean) => {
    // Match existing seats by the displayed name only when replacing the roster.
    // Appending guests must leave all previously entered names untouched.
    const current = append ? players : players.map(player => {
      const name = roster.name(player.name);
      return name === player.name ? player : { ...player, name };
    });
    const next = rosterSelection(current, append ? additional : chosen, limit, append);
    if (!next) return;
    const dealer = next.findIndex(p => p.id === players[dealerIndex]?.id);
    onChange(next, Math.max(0, dealer));
    setChosen([]);
    setQuery('');
  };

  // Opening a larger existing tournament must never silently discard seats.
  const maxPlayers = Math.max(limit, players.length);
  const setPlayerCount = (count: number) => {
    const clamped = Math.max(2, Math.min(maxPlayers, Math.round(count)));
    if (clamped > players.length) {
      const newPlayers = [...players];
      for (let i = players.length; i < clamped; i++) {
        newPlayers.push({ id: generatePlayerId(), name: t('playerManager.playerN', { n: i + 1 }), rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0 });
      }
      onChange(newPlayers, Math.min(dealerIndex, newPlayers.length - 1));
    } else if (clamped < players.length) {
      onChange(players.slice(0, clamped), Math.min(dealerIndex, clamped - 1));
    }
  };

  const updateName = (index: number, name: string) => {
    const updated = players.map((p, i) => (i === index ? { ...p, name } : p));
    onChange(updated, dealerIndex);
  };

  const handleMove = useCallback((index: number, direction: -1 | 1) => {
    const dealerPlayerId = players[dealerIndex]?.id;
    const moved = movePlayer(players, index, direction);
    if (moved === players) return;
    const newDealerIndex = dealerPlayerId
      ? moved.findIndex((p) => p.id === dealerPlayerId)
      : dealerIndex;
    onChange(moved, newDealerIndex >= 0 ? newDealerIndex : 0);
  }, [players, dealerIndex, onChange]);

  const handleShuffle = useCallback(() => {
    const result = shufflePlayers(players);
    // Rotate so dealer is at index 0
    const rotated = [
      ...result.players.slice(result.dealerIndex),
      ...result.players.slice(0, result.dealerIndex),
    ];
    onChange(rotated, 0);
  }, [players, onChange]);

  const handleSetDealer = useCallback((index: number) => {
    onChange(players, index);
  }, [players, onChange]);

  // --- HTML5 Drag & Drop ---

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndex !== null && index !== draggedIndex) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }
    const dealerPlayerId = players[dealerIndex]?.id;
    const result = [...players];
    const [dragged] = result.splice(draggedIndex, 1);
    result.splice(dropIndex, 0, dragged!);
    const newDealerIndex = dealerPlayerId
      ? result.findIndex((p) => p.id === dealerPlayerId)
      : 0;
    onChange(result, newDealerIndex >= 0 ? newDealerIndex : 0);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="space-y-3">
      {registeredNames.length > 0 && <details className="text-sm text-gray-800 dark:text-gray-100">
        <summary className="cursor-pointer min-h-11 py-3">{t('home.regulars')}</summary>
        {registeredNames.length > 10 && <input type="search" value={query} className="desk-field mb-2"
          aria-label={t('home.regulars')} placeholder={t('desk.byName')} onChange={e => setQuery(e.target.value)} />}
        <div className="flex flex-wrap gap-1 max-h-52 overflow-auto sm:max-h-64">
          {registeredNames.filter(name => profiles.matches(name, query)).map(name =>
            <button key={name} className="desk-btn max-w-full wrap-anywhere"
              aria-pressed={chosen.includes(name)} disabled={!chosen.includes(name) && chosen.length >= limit}
              onClick={() => setChosen(chosen.includes(name) ? chosen.filter(n => n !== name) : [...chosen, name])}>{name}</button>)}
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <button className="desk-primary" disabled={chosen.length < 2 || chosen.length > limit}
            onClick={() => pick(false)}>{t('home.replace')} · {chosen.length}</button>
          <button className="desk-btn" disabled={!additional.length || players.length + additional.length > limit ||
            players.length + additional.length < 2} onClick={() => pick(true)}>{t('home.append')} · {additional.length}</button>
        </div>
      </details>}
      {/* Player count */}
      <div id="setup-player-count" className="flex flex-wrap items-center gap-3">
        <label className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wider">{t('playerManager.count')}</label>
        <NumberStepper
          label={t('playerManager.count')}
          value={players.length}
          onChange={(n) => setPlayerCount(n)}
          min={2}
          max={maxPlayers}
          step={1}
        />
        <button
          type="button"
          onClick={() => setShowPaste((v) => !v)}
          aria-expanded={showPaste}
          data-testid="player-paste-toggle"
          className="ml-auto min-h-11 px-3 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-700/60 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          📋 {t('playerManager.pasteList')}
        </button>
      </div>

      {/* Paste a name list (WhatsApp, spreadsheet, CSV) */}
      {showPaste && (
        <div className="space-y-2 p-3 rounded-xl border border-gray-200 dark:border-gray-700/40 bg-gray-50 dark:bg-gray-800/40 animate-fade-in">
          <label className="block text-xs text-gray-600 dark:text-gray-400" htmlFor="player-paste-input">{t('playerManager.pasteHint', { max: limit })}</label>
          <textarea
            id="player-paste-input"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={4}
            maxLength={32000}
            placeholder={t('playerManager.pastePlaceholder')}
            data-testid="player-paste-input"
            className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
          />
          {pastedNames.length > limit && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {t('playerManager.cannotFit', { n: pastedNames.length, max: limit })}
            </p>
          )}
          {pastedNames.length > limit && pastedNames.length <= limit + 500 && (
            <button type="button" className="desk-primary" data-testid="split-queue" onClick={() => {
              onChange(applyPlayerNameList(players, pastedNames.slice(0, limit)), 0,
                pastedNames.slice(limit));
              setPasteText('');
              setShowPaste(false);
            }}>{t('desk.split', { n: limit, count: pastedNames.length - limit })}</button>
          )}
          {duplicates.length > 0 && (
            <p className="text-sm text-amber-800 dark:text-amber-300 wrap-anywhere">
              {t('playerManager.pasteDuplicates')} · {duplicates.join(', ')}
            </p>
          )}
          {pastedNames.length > 0 && (
            <details className="text-sm text-gray-700 dark:text-gray-200">
              <summary className="min-h-11 py-3 cursor-pointer">{t('playerManager.preview')}</summary>
              <ol className="list-decimal pl-6 wrap-anywhere">
                {pastedNames.map(name => <li key={name}>{name}</li>)}
              </ol>
            </details>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-600 dark:text-gray-400" aria-live="polite">
              {t('playerManager.pasteCount', { n: pastedNames.length })}
            </span>
            <button
              type="button"
              disabled={pastedNames.length < 2 || pastedNames.length > limit}
              data-testid="player-paste-apply"
              onClick={() => {
                onChange(applyPlayerNameList(players, pastedNames), 0, []);
                setPasteText('');
                setShowPaste(false);
              }}
              className="ml-auto min-h-11 px-4 rounded-lg text-sm font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.97] transition"
              style={{ backgroundColor: 'var(--accent-700)' }}
            >
              {t('playerManager.pasteApply', { n: pastedNames.length })}
            </button>
          </div>
        </div>
      )}

      {players.length > 10 && <input type="search" className="desk-field dark:text-white" aria-label={t('desk.byName')}
        placeholder={t('desk.byName')} value={find} onChange={e => setFind(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === 'ArrowDown') {
            e.preventDefault();
            e.currentTarget.parentElement?.querySelector<HTMLInputElement>('li:not([hidden]) input[list]')?.focus();
          }
        }} />}
      {/* Player list with seating controls */}
      {players.length > 0 && (
        <ul className="space-y-1" role="list">
          {players.map((player, i) => (
            <li
              key={player.id}
              hidden={!profiles.matches(player.name, find)}
              draggable
              onDragStart={(e) => handleDragStart(e, i)}
              onDragOver={(e) => handleDragOver(e, i)}
              onDrop={(e) => handleDrop(e, i)}
              onDragEnd={handleDragEnd}
              className={`flex flex-wrap items-center gap-0.5 sm:gap-1.5 sm:px-2 py-1.5 rounded-lg transition-all ${
                draggedIndex === i ? 'opacity-40' : ''
              } ${
                dragOverIndex === i && draggedIndex !== null
                  ? 'border-t-2'
                  : 'border-t-2 border-transparent'
              }`}
              style={dragOverIndex === i && draggedIndex !== null ? { borderTopColor: 'var(--accent-500)' } : undefined}
            >
              {/* Drag handle */}
              <span className="hidden sm:inline cursor-grab active:cursor-grabbing text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-400 text-sm select-none" title={t('playerManager.dragTooltip')}>
                ⠿
              </span>

              {/* Seat number */}
              <span className="text-gray-600 dark:text-gray-400 text-xs w-5 text-right shrink-0">{i + 1}.</span>

              {/* Dealer badge */}
              {i === dealerIndex ? (
                <span
                  className="w-11 h-11 rounded-full bg-red-600 text-white text-2xs font-bold flex items-center justify-center shrink-0 shadow-sm shadow-red-500/30"
                  title={t('playerManager.dealer')}
                >
                  D
                </span>
              ) : (
                <button
                  onClick={() => handleSetDealer(i)}
                  className="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-700/40 text-gray-600 dark:text-gray-400 hover:border-red-500 hover:text-red-400 text-2xs font-bold flex items-center justify-center shrink-0 transition-colors"
                  title={t('playerManager.setDealer')}
                  aria-label={`D – ${t('playerManager.setDealer')} ${player.name}`}
                >
                  D
                </button>
              )}

              {/* Name input with autocomplete from player database */}
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  id={'setup-player-' + i}
                  aria-invalid={nameIssues?.has(i) || undefined}
                  aria-describedby={nameIssues?.has(i) ? 'setup-name-error-' + i : undefined}
                  value={player.name}
                  onChange={(e) => updateName(i, e.target.value)}
                  list="registered-players"
                  placeholder={t('playerManager.playerN', { n: i + 1 })}
                  aria-label={t('playerManager.playerN', { n: i + 1 })}
                  maxLength={50}
                  className={`w-full min-w-0 min-h-11 px-2 py-1 bg-white dark:bg-gray-800/80 border rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 transition-all duration-200 ${
                    nameIssues?.has(i)
                      ? 'border-amber-500 dark:border-amber-500 focus:border-amber-500 focus:ring-amber-500/25'
                      : 'border-gray-300 dark:border-gray-700/60 focus:border-[var(--accent-500)] focus:ring-[var(--accent-ring)]'
                  }`}
                />
              </div>

              {/* Arrow buttons */}
              <button
                onClick={() => handleMove(i, -1)}
                disabled={i === 0}
                className="min-w-11 min-h-11 flex justify-center items-center text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 transition-colors"
                title={t('playerManager.moveUp')}
                aria-label={t('playerManager.moveUp')}
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                </svg>
              </button>
              <button
                onClick={() => handleMove(i, 1)}
                disabled={i === players.length - 1}
                className="min-w-11 min-h-11 flex justify-center items-center text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 transition-colors"
                title={t('playerManager.moveDown')}
                aria-label={t('playerManager.moveDown')}
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {nameIssues?.has(i) && (
                <p id={'setup-name-error-' + i} className="basis-full px-1 text-sm text-red-700 dark:text-red-300 wrap-anywhere">
                  {nameIssues.get(i)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Datalist for player name autocomplete */}
      <datalist id="registered-players">
        {registeredNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Shuffle button + confirmation */}
      {players.length >= 2 && !showShuffleConfirm && (
        <button
          onClick={() => setShowShuffleConfirm(true)}
          className="min-h-11 px-4 py-2 text-white rounded-lg text-sm font-medium transition-all duration-200"
          style={{ backgroundColor: 'var(--accent-700)' }}
        >
          🔀 {t('playerManager.shuffle')}
        </button>
      )}
      {showShuffleConfirm && (
        <div className="px-3 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700/40 rounded-lg space-y-2">
          <p className="text-sm text-amber-700 dark:text-amber-300 font-medium">
            {t('playerManager.shuffleConfirm')}
          </p>
          <p className="text-xs text-amber-600 dark:text-amber-500/70">
            {t('playerManager.shuffleWarning')}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setShowShuffleConfirm(false)}
              className="min-h-11 flex-1 px-2 py-1.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg text-xs font-medium transition-colors"
            >
              {t('app.cancel')}
            </button>
            <button
              onClick={() => { handleShuffle(); setShowShuffleConfirm(false); }}
              className="min-h-11 flex-1 px-2 py-1.5 bg-accent-700 text-white rounded-lg text-xs font-medium transition-colors"
            >
              🔀 {t('playerManager.shuffleConfirmBtn')}
            </button>
          </div>
        </div>
      )}
      {multiTableEnabled && onShuffleToTables && players.length >= 2 && (
        <button
          onClick={onShuffleToTables}
          className="min-h-11 px-4 py-2 text-white rounded-lg text-sm font-medium transition-all duration-200"
          style={{ backgroundColor: 'var(--accent-700)' }}
        >
          🎲 {t('players.shuffleToTables')}
        </button>
      )}
    </div>
  );
}

/**
 * Wrapper that re-keys the inner component when players.length changes.
 */
export function PlayerManager(props: Props) {
  return <PlayerManagerInner key={props.players.length} {...props} />;
}
