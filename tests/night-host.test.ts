import { beginNightRound, field, finishNightRound, newNight, nextNight, nightDay, nightStandings,
  nightTables, recordReady, replyFromDevice, resetHand, respond, validNight, type Night } from '../src/domain/night';
import { finishNightGame, nightKnockout, undoNightKnockout } from '../src/domain/nightGame';
import { nightCalendar } from '../src/domain/nightCalendar';
import { computeExtendedStandings, computeWeightedPoints, saveGameDay } from '../src/domain/league';
import { saveLeague } from '../src/domain/leaguePersistence';
import { createFullBackup, parseFullBackup, restoreFullBackup } from '../src/domain/cloudExport';
import { getCached, initStorage, resetStorage, saveAtomically, setCached } from '../src/domain/storage';
import type { League } from '../src/domain/types';

function setup(count = 2): Night {
  return { ...newNight(), season:'A', title:'Mountains', guests:Array.from({ length:count },(_,i)=>({
    name:'P'+(i+1), answer:'here', team:i % 2 ? 'Red':'Green',
  })) };
}

function wonBy(n:Night, winner:string) {
  const started=beginNightRound(n);
  const game=nightKnockout(started.game!,winner==='P1'?'P2':'P1',winner);
  return finishNightRound({...started,game},finishNightGame(game));
}

it('keeps teams, appends renewed confirmations and admits from the queue',()=>{
  const n=setup(3);
  n.capacity=2;
  n.guests=respond(n.guests,' p1 ','no');
  expect(field(n).players.map(p=>p.name)).toEqual(['P2','P3']);
  n.guests=respond(n.guests,'P1','yes');
  expect(field(n).waiting).toEqual([{name:'P1',answer:'yes',team:'Green'}]);
  n.onlyHere=true;
  expect(field(n).waiting).toHaveLength(0);
  expect(respond(n.guests,'\u202e','yes')).toBe(n.guests);
});

it('refuses invalid drafts, corrupt scores and duplicate event identifiers',()=>{
  const n=wonBy(setup(),'P1');
  expect(validNight(JSON.parse(JSON.stringify(n)))).toBe(true);
  for (const patch of [{date:'broken'}, {history:[...n.history,...n.history]}, {guests:[n.guests[0],{name:'p1',answer:'yes'}]},
    {minutes:0},{game:n.history[0]!.game},{history:[{...n.history[0],game:{}}]},{clock:null},{rules:null}]) {
    expect(validNight({...n,...patch})).toBe(false);
  }
  expect(()=>finishNightRound(n,n.history[0]!.game)).toThrow();
});

it('protects the current field, advances recurrence and keeps results between nights',()=>{
  const n=beginNightRound({...setup(),date:'2028-01-31T19:30',repeat:'monthly'});
  expect(nextNight(n)).toBe(n);
  expect(beginNightRound(n)).toBe(n);
  const completed=wonBy(n,'P2');
  const next=nextNight(completed);
  expect(next.event).not.toBe(n.event);
  expect(next.date).toBe('2028-02-29T19:30');
  expect(nextNight({...next,repeat:'weekly'}).date).toBe('2028-03-07T19:30');
  expect(next.history).toEqual(completed.history);
  expect(field(next).players).toEqual([]);
  expect(next.guests[0]?.team).toBe('Green');
});

it('escapes calendar fields, folds UTF-8 lines and uses a local recurring time',()=>{
  const n=setup();
  expect(nightCalendar(n,n.title)).toBeNull();
  const ics=nightCalendar({...n,repeat:'weekly',date:'2027-01-10T19:30',venue:'A,B;C',house:'a\r\nEND:VEVENT'},
    'Berg ⛰'.repeat(12))!;
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(ics).toContain('DTSTART:20270110T193000\r\nDURATION:PT90M\r\nRRULE:FREQ=WEEKLY');
  expect(ics).toContain('LOCATION:A\\,B\\;C\r\nDESCRIPTION:a\\nEND:VEVENT');
  expect(ics).toContain('TRIGGER:-PT2H');
});

it('uses the same seats for the display, KO and undo, moving as few players as possible',()=>{
  const game=beginNightRound(setup(10)).game!;
  expect(nightTables(game)).toEqual([['P1','P2','P3','P4','P5'],['P6','P7','P8','P9','P10']]);
  expect(nightKnockout(game,'P2','P6')).toBe(game);
  const nine=nightKnockout(game,'P2','P1');
  expect(nightTables(nine)[1]).toEqual(nightTables(game)[1]);
  const eight=nightKnockout(nine,'P6','P7');
  expect(nightTables(eight)).toHaveLength(1);
  expect(nightTables(undoNightKnockout(eight))).toEqual(nightTables(nine));
});

it('rejects stale and duplicate table reports as well as byes',()=>{
  const n=setup(3);
  n.rules.format='headsUp';
  const start=beginNightRound(n);
  const ready=recordReady(start,1,start.hand);
  expect(ready.ready).toEqual([1]);
  expect(recordReady(ready,1,ready.hand)).toBe(ready);
  expect(recordReady(ready,2,ready.hand)).toBe(ready);
  const next=resetHand(ready);
  expect(recordReady(next,1,ready.hand)).toBe(next);
  expect(next.ready).toEqual([]);
});

it('awards shared ranks, counts a team once per round and tracks consecutive wins',()=>{
  const tie=wonBy(wonBy(setup(),'P2'),'P1');
  const tied=nightStandings(tie.history.map(r=>r.game));
  expect(tied.map(r=>r.rank)).toEqual([1,1]);
  const leader=wonBy(tie,'P1');
  expect(nightStandings(leader.history.map(r=>r.game),true)[0]).toMatchObject({
    name:'Green',rank:1,points:27,wins:2,streak:2,appearances:3,
  });
  const n=setup();
  n.guests[1]!.team='Green';
  expect(nightStandings([wonBy(n,'P2').history[0]!.game],true)[0]).toMatchObject({points:17,appearances:1,wins:1});
});

it('applies league points plus fixed bonuses once, without financial activity',async()=>{
  await initStorage();
  const n=setup();
  Object.assign(n.rules,{entry:1,ko:2,champion:'P2',championBonus:3});
  const round=wonBy(n,'P1').history[0]!;
  const league:League={id:'league8',name:'Mountains',pointSystem:{entries:[{place:1,points:20}]},
    createdAt:new Date().toISOString(),activeSeasonId:'y1'};
  const day=nightDay(round,league);
  expect(day).toMatchObject({seasonId:'y1',totalBuyIns:0,cashBalance:0,totalPrizePool:0});
  expect(day.participants[0]).toMatchObject({points:26,nightBonus:6,buyIn:0,payout:0,netBalance:0});
  await saveAtomically(()=>{saveLeague(league);saveGameDay(day);saveGameDay(nightDay(round,league));});
  expect(getCached('gameDays').filter(d=>d.id===day.id)).toHaveLength(1);
  league.pointSystem.entries[0]!.points=12;
  expect(computeExtendedStandings(league,[day])[0]?.points).toBe(18);
  expect([...computeWeightedPoints([day],league.pointSystem).values()]).toContain(18);
  expect(parseFullBackup(JSON.stringify(createFullBackup('8.0.0')))).not.toBeNull();
});

it('restores guest lists, live clocks and chip cases and retains both when loading an old backup',async()=>{
  await initStorage();
  const n=beginNightRound(setup());
  const cases={cases:[{name:'Blue', chips:[{value:100,color:'#2244ff',count:300}]}]};
  await saveAtomically(()=>{ setCached('night',n); setCached('chipCases',cases); });
  await resetStorage();
  await initStorage();
  expect(getCached('night')).toEqual(n);
  expect(getCached('chipCases')).toEqual(cases);
  const backup=createFullBackup('8.0.0');
  expect(parseFullBackup(JSON.stringify(backup))?.stores.night).toEqual(n);
  backup.stores.chipCases={cases:[{}]};
  expect(parseFullBackup(JSON.stringify(backup))).toBeNull();
  delete backup.stores.chipCases;
  delete backup.stores.night;
  await restoreFullBackup(backup);
  expect(getCached('night')).toEqual(n);
  expect(getCached('chipCases')).toEqual(cases);
});

it('retains the original monthly date, including the calendar rule and non-leap February',()=>{
  const jan:Night={...setup(),date:'2031-01-30T19:30',repeat:'monthly'};
  const feb=nextNight(jan);
  expect(feb.date).toBe('2031-02-28T19:30');
  expect(nextNight(feb).date).toBe('2031-03-30T19:30');
  expect(nightCalendar(feb,'Club')).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=30,-1;BYSETPOS=1');
  expect(validNight({...jan,date:'2031-02-29T19:30'})).toBe(false);
  expect(validNight({...jan,monthDay:32})).toBe(false);
  expect(nextNight({...jan,date:'9999-12-30T10:00'}).date).toBe('');
});

it('preserves legacy timed limits and keeps the event duration independent',()=>{
  const n=setup();
  n.rules.format='timed';
  const live=beginNightRound({...n,minutes:120,timeLimit:1});
  expect(nightCalendar({...live,date:'2031-01-01T10:00'},'Club')).toContain('DURATION:PT120M');
  expect(live.timeLimit).toBe(1);
  expect(beginNightRound({...n,minutes:120,timeLimit:undefined}).timeLimit).toBe(120);
  expect(validNight({...n,timeLimit:0})).toBe(false);
  expect(validNight({...n,timeLimit:1441})).toBe(false);
});

it('numbers each first hand from one while rejecting stale table approvals across rounds',()=>{
  const n=setup(4);
  n.rules.format='headsUp';
  const start=beginNightRound(n);
  expect(start.handNumber).toBe(1);
  const next=resetHand(start);
  expect(next.handNumber).toBe(2);
  const second=beginNightRound({...next,game:null});
  expect(second.handNumber).toBe(1);
  expect(recordReady(second,1,start.hand)).toBe(second);
});

it('keeps checked-in guests in the field on repeat device confirmations',()=>{
  const n=setup();
  n.onlyHere=true;
  n.guests=replyFromDevice(n.guests,'p1','yes');
  expect(field(n).players).toHaveLength(2);
  n.guests=replyFromDevice(n.guests,'P1','no');
  expect(field(n).players).toHaveLength(1);
  expect(respond(setup().guests,'P1','yes')[0]?.answer).toBe('yes');
});

it('does not archive another round or a stale result after an undo',()=>{
  const start=beginNightRound(setup());
  const done=finishNightGame(nightKnockout(start.game!,'P2','P1'));
  expect(()=>finishNightRound(start,done)).toThrow();
  expect(()=>finishNightRound(beginNightRound(setup()),done)).toThrow();
});

it('includes guaranteed points for survivors and respects custom award orders',()=>{
  const start=beginNightRound(setup(3));
  const game=nightKnockout(start.game!,'P3','P2');
  const scores=nightStandings([game]);
  expect(scores.map(s=>s.points)).toEqual([7,7,5]);
  expect(scores[2]?.name).toBe('P3');
  const custom={...game,rules:{...game.rules,places:[4,8,2]}};
  expect(nightStandings([custom]).map(s=>s.points)).toEqual([4,4,2]);
  expect(nightStandings([{...game,rules:{...game.rules,places:[10]}}]).every(s=>s.points===0)).toBe(true);
});

it('keeps finish order in a places-only round even if third scored more knockouts',()=>{
  const n=setup(5);
  n.rules.places=[];
  let game=beginNightRound(n).game!;
  for (const [out,by] of [['P5','P3'],['P4','P3'],['P3','P1'],['P2','P1']] as const)
    game=nightKnockout(game,out,by);
  expect(nightStandings([finishNightGame(game)]).map(s=>s.name)).toEqual(['P1','P2','P3','P4','P5']);
});
