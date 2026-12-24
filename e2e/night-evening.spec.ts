import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { goToSetup } from './helpers';

const button = (page:Page,name:string) => page.getByRole('button',{name, exact:true});
const tab = (page:Page,name:string) => page.getByTestId('night-nav-'+name).click();
const game = (page:Page) => page.getByTestId('night-game');
const out = (page:Page) => game(page).getByRole('button',{name:/^Raus · /});
async function setNumber(page:Page,name:string,value:number) {
  const box=page.getByRole('spinbutton',{name,exact:true});
  await box.fill(String(value));
  await box.blur();
}
async function checkWidth(page:Page) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  expect(await page.locator('body').innerText()).not.toMatch(/[€$£]|\bnight\w*\.\w+|\{\w+\}/);
}
async function enter(page:Page,english=false) {
  if (english) await page.addInitScript(()=>localStorage.setItem('poker-timer-language','en'));
  await goToSetup(page);
  await page.getByTestId('night-open').click();
  await tab(page,'plan');
  await page.getByTestId('night-names').fill('P1,P2,P3,P4,P5');
  await button(page,english?'Add as attending':'Als Zusagen eintragen').click();
}
async function eliminate(page:Page) {
  await out(page).first().click();
  await game(page).getByRole('combobox').selectOption({index:1});
  await button(page,'K. o. bestätigen').click();
}
async function csv(page:Page) {
  const downloaded=page.waitForEvent('download');
  await button(page,'Tabelle als CSV').click();
  return readFile(await (await downloaded).path(),'utf8');
}

test('DE · six rounds, mixed teams, all elimination formats, new night and season export',async({page})=>{
  test.setTimeout(150000);
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({colorScheme:'dark'});
  await enter(page);
  await page.getByLabel('Saison oder Gruppe').fill('Winter');
  await page.getByLabel('Teamname · P1').fill('Nord');
  await page.getByLabel('Teamname · P2').fill('nord');
  await page.getByLabel('Teamname · P5').fill('West');
  await tab(page,'play');
  const formats=['classic','ko','mystery','headsUp','shootout','satellite'];
  for (const [i,format] of formats.entries()) {
    await test.step(format,async()=>{
      await page.getByTestId('night-format').selectOption(format);
      if (!i) {
        await page.getByText('Punkte, Sachpreise und Bonus',{exact:true}).click();
        await setNumber(page,'Pro Teilnahme',1);
        await page.getByLabel('Sachpreis für Platz 1',{exact:true}).fill('Gold');
        await page.getByText(/Last Longer · Nebenwertung/).click();
        for (const name of ['P1','P3']) await page.getByRole('checkbox',{name,exact:true}).check();
      }
      if (format==='ko') {
        await button(page,'Titelverteidiger übernehmen · P5').click();
        await setNumber(page,'Pro K. o.',3);
      }
      if (format==='shootout') await setNumber(page,'Maximal pro Tisch',3);
      if (format==='satellite') await setNumber(page,'Gewonnene Startplätze',2);
      await page.getByTestId('night-start').click();
      await expect(game(page)).toBeVisible();
      await checkWidth(page);
      if (format==='headsUp') {
        for (let turn=0;turn<4;turn++) {
          const winners=game(page).getByRole('button',{name:/^Gewonnen · /});
          await winners.first().click();
          await expect(game(page).getByText('Verlauf der Runde · '+(turn+1),{exact:true})).toBeAttached();
        }
      } else {
        for (let turn=0;turn<4;turn++) {
          await eliminate(page);
          await expect(game(page).getByText('Verlauf der Runde · '+(turn+1),{exact:true})).toBeAttached();
          if (!turn && format==='mystery') {
            const ticket=game(page).getByText(/zieht \d+ Punkt/);
            const first=await ticket.innerText();
            await button(page,'Letzten K. o. zurücknehmen').click();
            await expect(ticket).toHaveCount(0);
            await eliminate(page);
            await expect(ticket).toHaveText(first);
            await page.reload();
            await expect(ticket).toHaveText(first);
          }
        }
      }
      await expect(game(page)).toContainText('Gold');
      if (!i) await expect(game(page)).toContainText('Last Longer gewonnen');
      if (format==='satellite') await expect(game(page).getByText('Startplatz gewonnen',{exact:true})).toHaveCount(2);
      await checkWidth(page);
      await button(page,'Ergebnis bestätigen und Runde beenden').click();
      await expect(page.getByLabel('Rundenarchiv').locator('option')).toHaveCount(i+1);
      await checkWidth(page);
      if (i+1<formats.length) await button(page,'Nächste Runde').click();
    });
  }
  const scores=await csv(page);
  expect(scores.trim().split('\r\n')).toHaveLength(6);
  expect(scores).toMatch(/"P5",\d+,\d+,\d+,6/);
  await page.getByLabel('Rundenarchiv').selectOption({index:0});
  await page.getByRole('slider').press('Home');
  await expect(page.getByText('Ausgangslage')).toBeVisible();
  await tab(page,'plan');
  page.once('dialog',d=>d.accept());
  await button(page,'Neuen Abend planen').click();
  await expect(page.getByLabel('Rückmeldung für P1')).toHaveValue('maybe');
  await tab(page,'results');
  await expect(page.getByLabel('Rundenarchiv')).toHaveCount(0);
  await page.getByLabel('Wertungszeitraum').selectOption('currentSeason');
  await expect(page.getByLabel('Rundenarchiv').locator('option')).toHaveCount(6);
  expect(await csv(page)).toBe(scores);
});

test('EN · timed round, separate invitation, tied stacks across reload and confirmed result',async({page})=>{
  await page.setViewportSize({width:768,height:1024});
  await page.clock.setFixedTime(new Date('2032-03-03T19:00:00Z'));
  await enter(page,true);
  await setNumber(page,'Expected minutes',180);
  await tab(page,'play');
  await page.getByTestId('night-format').selectOption('timed');
  await setNumber(page,'Time limit in minutes',1);
  await tab(page,'plan');
  await expect(page.getByLabel('Expected minutes',{exact:true})).toHaveValue('180');
  await tab(page,'play');
  await page.getByTestId('night-start').click();
  await button(page,'Out · P1').click();
  await game(page).getByRole('combobox').selectOption({index:1});
  await button(page,'Confirm knockout').click();
  await expect(button(page,'Undo last knockout')).toBeVisible();
  await page.clock.setFixedTime(new Date('2032-03-03T19:01:01Z'));
  for (const name of ['P2','P3','P4']) await page.getByLabel('Stack for '+name).fill('25000');
  await button(page,'Use remainder').click();
  await button(page,'Move P3 up').click();
  await page.getByLabel('Tie-break confirmed').check();
  await page.reload();
  await expect(page.getByLabel('Stack for P5')).toHaveValue('25000');
  await expect(button(page,'Move P3 up')).toBeDisabled();
  await expect(button(page,'Review result')).toBeDisabled();
  await page.getByLabel('Tie-break confirmed').check();
  await button(page,'Review result').click();
  await button(page,'Confirm result and finish round').click();
  await expect(page.getByLabel('Round archive').locator('option')).toHaveCount(1);
  await expect(page.getByRole('list').first().getByRole('listitem').first()).toContainText('P3');
  await checkWidth(page);
});

test('EN · scheduled start, draft across tabs, last hand after timeout and protected chip edits',async({page})=>{
  const now=new Date('2032-03-03T19:00:00Z');
  await page.clock.setFixedTime(now);
  await enter(page,true);
  await page.getByTestId('night-names').fill('P6');
  await tab(page,'clock');
  await button(page,'Schedule & blinds').click();
  const start=await page.evaluate(()=>{
    const d=new Date(Date.now()+60_000);
    return [d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
  });
  await page.getByLabel('Automatic start at (optional)').fill(start);
  await button(page,'Preview').click();
  await button(page,'Apply schedule').click();
  await tab(page,'plan');
  await expect(page.getByTestId('night-names')).toHaveValue('P6');
  await tab(page,'play');
  await page.getByTestId('night-format').selectOption('timed');
  await setNumber(page,'Time limit in minutes',1);
  await page.getByTestId('night-start').click();
  await expect(button(page,'Starts in 01:00')).toBeVisible();
  await expect(game(page)).not.toBeVisible();
  await page.clock.setFixedTime(new Date(now.getTime()+65_000));
  await expect(button(page,'Out · P1')).toBeVisible();
  await page.clock.setFixedTime(new Date(now.getTime()+121_000));
  await page.getByLabel('Stack for P1').fill('5000');
  await button(page,'Record final hand').click();
  await button(page,'Out · P1').click();
  await game(page).getByRole('combobox').selectOption({index:1});
  page.once('dialog',d=>d.dismiss());
  await button(page,'Confirm knockout').click();
  await button(page,'Back to chip count').click();
  await expect(page.getByLabel('Stack for P1')).toHaveValue('5000');
  await button(page,'Record final hand').click();
  await button(page,'Out · P1').click();
  await game(page).getByRole('combobox').selectOption({index:1});
  page.once('dialog',d=>d.accept());
  await button(page,'Confirm knockout').click();
  await expect(button(page,'Undo last knockout')).toBeVisible();
  await button(page,'Back to chip count').click();
  await expect(page.getByLabel('Stack for P1')).toHaveCount(0);
  for (const [i,name] of ['P2','P3','P4'].entries()) await page.getByLabel('Stack for '+name).fill(String((i+1)*10000));
  await button(page,'Use remainder').click();
  await button(page,'Review result').click();
  await button(page,'Confirm result and finish round').click();
  await expect(page.getByLabel('Round archive').locator('option')).toHaveCount(1);
});
