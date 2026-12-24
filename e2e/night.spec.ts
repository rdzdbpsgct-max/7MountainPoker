import { test, expect, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

const button = (p:Page,name:string) => p.getByRole('button',{name,exact:true});
const tab = (p:Page,id:string) => p.getByTestId('night-nav-'+id).click();

async function open(p:Page) {
  await goToSetup(p);
  await p.getByTestId('night-open').click();
  await expect(p.getByTestId('night-nav-play')).toHaveAttribute('aria-current','page');
}
async function names(p:Page, list='Alex, Kim') {
  await tab(p,'plan');
  await p.getByTestId('night-names').fill(list);
  await button(p,'Als Zusagen eintragen').click();
}
async function fits(page:Page) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  expect(await page.locator('body').innerText()).not.toMatch(/[€$£]|\bnight\w*\.\w+|\{\w+\}/);
}

test('DE · setup, calendar, attendance, waitlist and recovery on mobile',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await open(page);
  await names(page,'Alex, Kim, Alex, Jo');
  await expect(page.getByTestId('night-names')).toHaveValue('Alex');
  await page.getByLabel('Name des Abends').fill('Alpenrunde');
  await page.locator('input[type=datetime-local]').fill('2031-02-14T19:00');
  const calendar=page.waitForEvent('download');
  await button(page,'Kalenderdatei laden').click();
  expect((await calendar).suggestedFilename()).toBe('7Mountain.ics');
  await page.getByLabel('Verfügbare Plätze').fill('2');
  await page.getByLabel('Verfügbare Plätze').blur();
  await expect(page.getByText('Warteliste',{exact:true})).toBeVisible();
  await page.getByLabel('Rückmeldung für Alex').selectOption('no');
  await expect(page.getByText('Warteliste',{exact:true})).toHaveCount(0);
  await fits(page);
  await button(page,'Runde vorbereiten').click();
  await page.getByTestId('night-start').click();
  await expect(page.getByTestId('night-game')).toContainText('Jo');
  await page.reload();
  await expect(page.getByTestId('night-game')).toContainText('Kim');
  await expect(page.getByTestId('night-game')).not.toContainText('Alex');
  await expect(page.getByRole('heading',{name:'Alpenrunde'})).toBeVisible();
  await fits(page);
});

test('heads-up · correction, result, ranked league transfer only once, image and replay',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('poker-timer-leagues',JSON.stringify([
    {id:'club',name:'Club',createdAt:'2030-01-01',pointSystem:{entries:[{place:1,points:20}]}},
  ])));
  await open(page);
  await names(page);
  await button(page,'Runde vorbereiten').click();
  await page.getByTestId('night-format').selectOption('headsUp');
  await page.getByTestId('night-start').click();
  await button(page,'Gewonnen · Kim').click();
  await button(page,'Letzten K. o. zurücknehmen').click();
  await button(page,'Gewonnen · Alex').click();
  await button(page,'Ergebnis bestätigen und Runde beenden').click();
  await expect(page.getByText('Sieg des Abends')).toBeVisible();
  await page.getByLabel('Liga auswählen').selectOption('club');
  page.once('dialog',d=>d.accept());
  await button(page,'In eine Liga übernehmen').click();
  await expect(page.getByText('Als Spieltag gespeichert')).toBeVisible();
  const png=page.waitForEvent('download');
  await button(page,'Ergebnisbild laden').click();
  expect((await png).suggestedFilename()).toBe('7Mountain.png');
  await page.getByRole('slider').press('Home');
  await expect(page.getByText('Ausgangslage')).toBeVisible();
  await button(page,'Nächste Runde').click();
  await expect(page.getByRole('heading',{name:'Runde 2'})).toBeVisible();
  await tab(page,'results');
  await expect(page.getByText('Als Spieltag gespeichert')).toBeVisible();
  await expect(button(page,'In eine Liga übernehmen')).toHaveCount(0);
  await fits(page);
});

test('timed · protect the cap, count chips across tabs and confirm',async({page})=>{
  await page.clock.setFixedTime(new Date('2032-03-03T19:00:00Z'));
  await open(page);
  await names(page);
  await tab(page,'play');
  await page.getByTestId('night-format').selectOption('timed');
  await page.getByLabel('Zeitlimit in Minuten').fill('1');
  await page.getByLabel('Zeitlimit in Minuten').blur();
  await page.getByTestId('night-start').click();
  await tab(page,'plan');
  await expect(page.getByRole('spinbutton',{name:'Geplante Dauer in Minuten'})).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2032-03-03T19:01:01Z'));
  await tab(page,'play');
  await page.getByLabel('Chips von Alex').fill('23000');
  await tab(page,'clock');
  await tab(page,'play');
  await expect(page.getByLabel('Chips von Alex')).toHaveValue('23000');
  await expect(button(page,'Ergebnis prüfen')).toBeDisabled();
  await button(page,'Rest eintragen').click();
  await expect(page.getByLabel('Chips von Kim')).toHaveValue('17000');
  await button(page,'Ergebnis prüfen').click();
  await button(page,'Ergebnis bestätigen und Runde beenden').click();
  await expect(page.getByText('Sieg des Abends')).toBeVisible();
});

test('DE · two-device display, public message and no private fields',async({page})=>{
  await open(page);
  await names(page);
  await page.getByLabel('Name des Abends').fill('Alpenrunde');
  await page.getByLabel('Hausregeln').fill('PRIVATE_NOTE');
  await button(page,'Mehr Funktionen').click();
  await tab(page,'display');
  await page.getByLabel('Hinweis auf dem TV').fill('Start im Saal');
  const opened=page.waitForEvent('popup');
  await button(page,'TV-Fenster öffnen').click();
  const tv=await opened;
  await expect(tv.getByText('Start im Saal')).toBeVisible();
  await expect(tv.locator('body')).not.toContainText('PRIVATE_NOTE');
  await tv.getByLabel('Bildschirmprofil').selectOption('seatPlan');
  await expect(tv.locator('body')).toContainText('Kim');
  await button(page,'TV-Übertragung beenden').click();
  await expect(tv.getByText(/Warte auf die Turnierleitung/)).toBeVisible();
  await tv.close();
});

test('EN · all views at phone width, game formats and demo do not create results',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.addInitScript(()=>localStorage.setItem('poker-timer-language','en'));
  await open(page);
  await page.getByText(/Controls · Simple/).click();
  await button(page,'Advanced').click();
  await expect(page.getByTestId('night-format').locator('option')).toHaveCount(7);
  for (const id of ['play','plan','clock','cases','display','portal','results','play']){
    await tab(page,id);
    await fits(page);
    expect(await page.locator('body').innerText()).not.toMatch(/\b(Spielabend|Spieler|Turnier|Runde|Ergebnis|Geräte|Wertung)\b/);
  }
  await button(page,'Watch demo').click();
  await expect(page.getByRole('slider')).toBeVisible();
  await tab(page,'results');
  await expect(button(page,'Watch demo')).toBeVisible();
  await expect(page.getByRole('slider')).toHaveCount(0);
});

test('DE · release next hand after all active tables, skip bye, reset on knockout',async({page})=>{
  await open(page);
  await names(page,'Anna, Ben, Chris, Dana, Eva');
  await tab(page,'play');
  await page.getByTestId('night-format').selectOption('headsUp');
  await page.getByTestId('night-start').click();
  await page.getByText(/Hand für Hand · Hand/).click();
  const release=button(page,'Nächste Hand freigeben');
  await expect(release).toBeDisabled();
  const ready=page.locator('details[open] button[aria-pressed=false]:enabled');
  await expect(ready).toHaveCount(1);
  await ready.first().click();
  await expect(release).toBeEnabled();
  await release.click();
  await expect(release).toBeDisabled();
  await page.getByRole('button',{name:/Gewonnen ·/}).first().click();
  await expect(page.locator('details[open] button[aria-pressed=true]')).toHaveCount(0);
  await expect(page.getByTestId('night-bracket')).toBeVisible();
});
