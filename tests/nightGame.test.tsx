import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  defaultNightRules, finishNightGame, isNightGame, isNightRules, nightDemo, nightFormats, nightGroups,
  nightKnockout, nightReplay, nightRulesIssue, nightScores, nightStages, startNightGame, undoNightKnockout,
  type NightGameState, type NightRules,
} from '../src/domain/nightGame';
import { NightGame } from '../src/components/NightGame';
import { NightRulesEditor } from '../src/components/NightRulesEditor';
import { LanguageProvider } from '../src/i18n';

const roster = (n: number) => Array.from({ length: n }, (_, i) => ({ name: 'P' + (i + 1), team: i % 2 ? 'A' : 'B' }));
const start = (count: number, patch: Partial<NightRules> = {}) =>
  startNightGame(roster(count), { ...defaultNightRules(), ...patch }, 1_000);

function play(game: NightGameState) {
  let current = game;
  for (let i = 0; i < game.players.length - 1; i++) {
    const group = nightGroups(current).find(g => g.length > 1)!;
    current = nightKnockout(current, group[1]!, group[0]!, i);
  }
  return finishNightGame(current);
}

describe('money-free games', () => {
  it.each(nightFormats)('plays %s from a full field to a single confirmed winner', format => {
    const done = play(start(96, { format, ko: 1 }));
    expect(isNightGame(JSON.parse(JSON.stringify(done)))).toBe(true);
    const scores = nightScores(done);
    expect(scores.map(s => s.place)).toEqual(Array.from({ length: 96 }, (_, i) => i + 1));
    expect(scores.reduce((sum, s) => sum + s.knockouts, 0)).toBe(95);
    expect(scores[0]!.name).toBe('P1');
    expect(undoNightKnockout(done)).toBe(done);
    expect(nightKnockout(done, 'P1', 'P2')).toBe(done);
  });

  it('rejects invalid rosters, rules and prizes before launching', () => {
    const rules = defaultNightRules();
    expect(isNightRules(rules)).toBe(true);
    for (const invalid of [null, 1, {}, { ...rules, format: '???' }, { ...rules, mystery: [] },
      { ...rules, places: [-1] }, { ...rules, prizes: ['X'.repeat(81)] }, { ...rules, tableSize: 1 },
      { ...rules, seats: 0 }, { ...rules, ko: 1.5 }, { ...rules, championBonus: NaN }]) {
      expect(isNightRules(invalid)).toBe(false);
    }
    expect(nightRulesIssue([{ name: 'p' }, { name: 'P' }], rules, 1)).toBe('nightGame.badField');
    expect(nightRulesIssue(roster(97), rules, 1)).toBe('nightGame.badField');
    expect(nightRulesIssue(roster(2), rules, 0)).toBe('nightGame.badRules');
    expect(() => start(2, { lastLonger: ['P1'] })).toThrow('nightGame.badSide');
    expect(() => start(2, { champion: 'Px' })).toThrow('nightGame.badChampion');
    expect(() => start(2, { format: 'satellite', seats: 2 })).toThrow('nightGame.badSeats');
    expect(() => start(2, { format: 'ko', ko: 0 })).toThrow('nightGame.badKo');
  });

  it('keeps teams, points by place, champion bonus and the side contest distinct', () => {
    const game = start(3, { format: 'ko', places: [9, 6, 3], entry: 2, ko: 1,
      champion: 'P3', championBonus: 4, prizes: ['Cup', 'Medal'], lastLonger: ['P2', 'P3'] });
    const first = nightKnockout(game, 'P3', 'P1');
    expect(nightScores(first)[0]).toMatchObject({ name: 'P1', place: 0, points: 7, knockouts: 1 });
    expect(nightScores(first)[1]).toMatchObject({ name: 'P2', place: 0, lastLonger: true });
    const pending = nightKnockout(first, 'P2', 'P1');
    expect(pending.finished).toBe(false);
    expect(undoNightKnockout(pending)).toEqual(first);
    const done = finishNightGame(pending);
    expect(nightScores(done)[0]).toMatchObject({ place: 1, points: 17, knockouts: 2, entryPoints: 2,
      koPoints: 2, placePoints: 9, championPoints: 4, team: 'B', prize: 'Cup', lastLonger: false });
    expect(nightScores(done)[1]).toMatchObject({ place: 2, points: 8, team: 'A', prize: 'Medal', lastLonger: true });
    expect(nightScores(done)[2]).toMatchObject({ place: 3, points: 5, team: 'B', prize: '' });
  });

  it('freezes custom points, names and roster on start', () => {
    const players = roster(2);
    const rules = defaultNightRules();
    const game = startNightGame(players, rules, 10);
    players[0]!.name = 'Deleted';
    rules.places[0] = 100;
    expect(nightScores(play(game))[0]).toMatchObject({ name: 'P1', points: 10 });
  });

  it('preserves mystery tickets when correcting a knockout and refills the bag only when empty', () => {
    const game = start(7, { format: 'mystery', mystery: [7, 11], ko: 5 });
    const draw = game.draws[0]!;
    for (let i = 0; i < 6; i += 2) expect(game.draws.slice(i, i + 2).sort((a,b) => a - b)).toEqual([7, 11]);
    const first = nightKnockout(game, 'P7', 'P1');
    const corrected = nightKnockout(undoNightKnockout(first), 'P7', 'P2');
    expect(nightScores(corrected)[1]?.koPoints).toBe(draw);
    expect(nightScores(corrected)[0]?.koPoints).toBe(0);
    expect(isNightGame({ ...game, draws: [draw, draw, ...game.draws.slice(2)] })).toBe(false);
    expect(isNightGame({ ...game, draws: [] })).toBe(false);
  });

  it('spreads first-round byes fairly, enforces opponents and restores an earlier stage on undo', () => {
    const game = start(5, { format: 'headsUp' });
    const groups = nightGroups(game);
    expect(groups.length).toBe(4);
    expect(groups.filter(g => g.length === 1)).toHaveLength(3);
    const pair = groups.find(g => g.length === 2)!;
    const solo = groups.find(g => g.length === 1)!;
    expect(nightKnockout(game, pair[0]!, solo[0]!)).toBe(game);
    const next = nightKnockout(game, pair[1]!, pair[0]!);
    expect(nightGroups(next).map(g => g.length)).toEqual([2, 2]);
    expect(nightGroups(undoNightKnockout(next))).toEqual(groups);
    expect(nightStages(play(game)).map(stage => stage.length)).toEqual([4, 2, 1]);
  });

  it('waits for all shootout winners and preserves table order when results arrive out of order', () => {
    const game = start(5, { format: 'shootout', tableSize: 3 });
    expect(nightGroups(game)).toEqual([['P1', 'P2', 'P3'], ['P4', 'P5']]);
    const a = nightKnockout(game, 'P4', 'P5');
    const b = nightKnockout(a, 'P1', 'P3');
    expect(nightKnockout(b, 'P5', 'P3')).toBe(b);
    const final = nightKnockout(b, 'P3', 'P2');
    expect(nightGroups(final)).toEqual([['P2', 'P5']]);
    expect(nightGroups(undoNightKnockout(final))).toEqual(nightGroups(b));
  });

  it('awards seats as soon as the qualifying line has been reached', () => {
    const game = start(3, { format: 'satellite', seats: 2 });
    expect(nightScores(game).some(p => p.qualified)).toBe(false);
    const first = nightKnockout(game, 'P3', 'P1');
    expect(nightScores(first).map(p => p.qualified)).toEqual([true, true, false]);
    expect(nightScores(play(game)).map(p => p.qualified)).toEqual([true, true, false]);
  });

  it('validates totals, chip order, participants and tie-break order in timed games', () => {
    const game = nightKnockout(start(3, { format: 'timed' }), 'P2', 'P3');
    const count = (a: number, b: number, name = 'P1') => [{ name: 'P3', chips: a }, { name, chips: b }];
    for (const invalid of [[], count(1, 2999), count(1000, 1000), count(1500, 1500, 'P2'),
      count(1500, 1500, 'P3'), count(3001, -1), count(2999.5, 0.5)]) {
      expect(finishNightGame(game, invalid)).toBe(game);
    }
    const done = finishNightGame(game, count(1500, 1500));
    expect(isNightGame(done)).toBe(true);
    expect(nightScores(done).map(p => [p.name, p.place, p.chips])).toEqual([
      ['P3', 1, 1500], ['P1', 2, 1500], ['P2', 3, 0],
    ]);
    expect(isNightGame({ ...done, finished: false })).toBe(false);
    expect(isNightGame({ ...done, counts: count(1000, 0) })).toBe(false);
    expect(nightReplay(done)[1]!.counts).toBeUndefined();
  });

  it('rejects malformed, stale and impossible results without mutating state', () => {
    const game = start(4);
    expect(finishNightGame(game)).toBe(game);
    expect(nightKnockout(game, 'P2', 'P2')).toBe(game);
    const next = nightKnockout(game, 'P2', 'P1');
    expect(nightKnockout(next, 'P3', 'P2')).toBe(next);
    for (const invalid of [null, {}, { ...game, events: [{ out: 'P2', by: 'P3', at: -1 }] },
      { ...game, events: [null] }, { ...game, events: [...next.events, ...next.events] },
      { ...game, finished: true }, { ...game, counts: [] }, { ...game, events: undefined }]) {
      expect(isNightGame(invalid)).toBe(false);
    }
  });

  it('replays a demonstration without money or changes to the archive', () => {
    const demo = nightDemo('en');
    expect(isNightGame(demo)).toBe(true);
    const history = nightReplay(demo);
    expect(history.every(isNightGame)).toBe(true);
    expect(history.map(item => item.events.length)).toEqual([0, 1, 2, 3, 4, 5, 5]);
    expect(history[0]?.finished).toBe(false);
    expect(history[6]?.finished).toBe(true);
  });
});

function Live({ initial, save, timeUp = false }: { initial: NightGameState; save: (game: NightGameState) => void; timeUp?: boolean }) {
  const [game, setGame] = useState(initial);
  return <LanguageProvider><NightGame game={game} timeUp={timeUp} onChange={setGame} onFinish={save} /></LanguageProvider>;
}

describe('night controls', () => {
  it('shows a live bracket and lets the host undo the last result before saving', () => {
    const save = vi.fn();
    render(<Live initial={start(2, { format: 'headsUp' })} save={save} />);
    expect(screen.getByTestId('night-bracket')).toHaveTextContent('P1');
    fireEvent.click(screen.getByRole('button', { name: 'Gewonnen · P2' }));
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Letzten K. o. zurücknehmen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gewonnen · P1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ergebnis bestätigen und Runde beenden' }));
    expect(nightScores(save.mock.calls[0]![0])[0]!.name).toBe('P1');
  });

  it('requires explicit tie confirmation and a second review before ending on stacks', () => {
    const save = vi.fn();
    render(<Live initial={start(2, { format: 'timed' })} timeUp save={save} />);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Chips von P1' }), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rest eintragen' }));
    const review = screen.getByRole('button', { name: 'Ergebnis prüfen' });
    expect(review).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Stichentscheid bestätigt' }));
    expect(review).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'P2 nach oben' }));
    expect(review).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Stichentscheid bestätigt' }));
    fireEvent.click(review);
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ergebnis bestätigen und Runde beenden' }));
    expect(nightScores(save.mock.calls[0]![0])[0]!.name).toBe('P2');
  });

  it('collects a free knockout and preserves the mystery draw on undo', () => {
    const save = vi.fn();
    render(<Live initial={start(3, { format: 'mystery', mystery: [7] })} save={save} />);
    fireEvent.click(screen.getByRole('button', { name: 'Raus · P3' }));
    fireEvent.change(screen.getByLabelText('Wer hat P3 ausgeschaltet?'), { target: { value: 'P1' } });
    fireEvent.click(screen.getByRole('button', { name: 'K. o. bestätigen' }));
    expect(screen.getByRole('status')).toHaveTextContent('P1 zieht 7 Punkte');
    fireEvent.click(screen.getByRole('button', { name: 'Letzten K. o. zurücknehmen' }));
    expect(screen.getByRole('status')).not.toHaveTextContent('7 Punkte');
  });

  it('selects points or standings only and offers defaults for a KO round', () => {
    const update = vi.fn();
    render(<LanguageProvider><NightRulesEditor players={roster(3)} rules={defaultNightRules()} onChange={update} /></LanguageProvider>);
    fireEvent.click(screen.getByText('Nur Platzierung'));
    expect(update.mock.calls[0]![0].places).toEqual([]);
    fireEvent.change(screen.getByTestId('night-format'), { target: { value: 'ko' } });
    expect(update.mock.calls[1]![0].ko).toBe(1);
  });
});

it('validates count drafts against the remaining field and strips them on archive and replay',()=>{
  const pending=nightKnockout(start(3,{format:'timed'}),'P3','P2');
  const one={name:'P1',input:'1500'};
  const two={name:'P2',input:''};
  const draft={...pending,countDraft:[one,two]};
  expect(isNightGame(JSON.parse(JSON.stringify(draft)))).toBe(true);
  for (const countDraft of [[one],[one,one],[one,{...two,name:'P3'}],[one,{...two,input:'-1'}],
    [one,{...two,input:'1e2'}],[one,{...two,input:'100000000000'}],null]) {
    expect(isNightGame({...pending,countDraft})).toBe(false);
  }
  expect(isNightGame({...start(2),countDraft:[one,two]})).toBe(false);
  expect(undoNightKnockout(draft).countDraft).toBeUndefined();
  expect(nightReplay(draft).every(frame=>frame.countDraft===undefined)).toBe(true);
  const result=finishNightGame(draft,[{name:'P2',chips:1500},{name:'P1',chips:1500}]);
  expect(result.finished).toBe(true);
  expect(result.countDraft).toBeUndefined();
  expect(isNightGame(result)).toBe(true);
});
