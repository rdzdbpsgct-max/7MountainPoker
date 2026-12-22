import { test, expect, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

async function club(page: Page, tv = false) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(enabled => {
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{ id: 'club', name: 'Club',
      activeSeasonId: 's1', seasons: [{ id: 's1', name: '2026', startDate: '2026-01-01' }],
      createdAt: '2025-01-01', pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 6 }] } }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify([1, 2, 3].map(n => ({
      id: 'day' + n, leagueId: 'club', seasonId: n === 3 ? 's1' : undefined,
      date: n === 3 ? '2026-01-02' : '2025-12-0' + n,
      totalPrizePool: 30, totalBuyIns: 30, cashBalance: 0,
      participants: (n === 3 ? ['Alpha', 'Beta', 'Gamma'] : ['Beta', 'Alpha', 'Gamma']).map((name, i) => ({
        name, place: i+1, points: 0, buyIn: 10, rebuys: 0, addOnCost: 0,
        payout: i ? 0 : 30, netBalance: i ? -10 : 20 })),
    }))));
    if (enabled) localStorage.setItem('poker-timer-settings', JSON.stringify({
      displayScreens: ['players', 'stats', 'payout', 'schedule', 'chips', 'seating', 'league'].map(id => ({ id, enabled: id === 'players' })),
    }));
  }, tv);
  await goToSetup(page);
}

test('phone league separates season records and lifetime duels', async ({ page }) => {
  await club(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
  const book = page.getByTestId('record-book');
  await book.locator('summary').click();
  await expect(book.getByTestId('record-wins')).toContainText('Alpha');
  await book.getByRole('button', { name: 'Gesamte Liga' }).click();
  await expect(book.getByTestId('record-wins')).toContainText('Beta');
  await page.getByRole('button', { name: 'Alpha', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saisonvergleich' })).toHaveCount(0);
  const duel = page.getByTestId('career-duel');
  await expect(duel).toContainText('1 gemeinsames Turnier');
  await page.getByRole('checkbox', { name: 'Gesamte Liga' }).check();
  await expect(duel).toContainText('3 gemeinsame Turniere');
  await duel.locator('select').selectOption({ label: 'Gamma' });
  await expect(duel).toContainText('Platz 1 gegen 3');
  await page.getByTestId('career-profile').locator('summary').click();
  await expect(page.getByText('Platz 2 von 3')).toHaveCount(2);
  expect(await duel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('TV highlights only show completed active season records', async ({ page }) => {
  await club(page, true);
  await page.getByTestId('next-game').click();
  await page.getByRole('button', { name: 'Entwurf laden' }).click();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByTestId('setup-tab-3').click();
  await page.getByRole('button', { name: /Spiel starten/ }).click();
  await expect(page.getByTestId('play-pause')).toBeVisible();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'TV / Display' }).click();
  const toggle = page.getByRole('switch', { name: 'Saisonhighlights' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'TV-Fenster öffnen (T)' }).click();
  const tv = await popup;
  await tv.getByRole('button', { name: /Saisonhighlights/ }).click();
  const slide = tv.getByTestId('season-highlights');
  await expect(slide).toContainText('Alpha');
  await expect(slide).not.toContainText(/Beta|EUR|€|Gamma/);
  expect(await slide.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test('share preview matches text sent to the system and profiles work without a league', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => sessionStorage.setItem('copied', text),
    } });
    Object.defineProperty(navigator, 'share', { value: async (data: ShareData) => {
      sessionStorage.setItem('shared', JSON.stringify(data));
    } });
  });
  await goToSetup(page);
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  const out = page.getByText('Raus', { exact: true });
  await expect(out).toHaveCount(8);
  for (let i = 0; i < 7; i++) await out.first().click();
  await page.getByRole('button', { name: 'Turnier abschließen' }).click();
  const recap = page.getByTestId('evening-recap');
  await recap.locator('summary').click();
  const text = await recap.getByTestId('recap-text').textContent();
  expect(text).toContain('8 Spieler');
  expect(text).not.toMatch(/€|EUR|Kasse/);
  await recap.getByRole('button', { name: 'Teilen …' }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('shared'))).toEqual(JSON.stringify({ text }));
  await page.evaluate(() => localStorage.setItem('poker-timer-language', 'en'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-history').click();
  await page.getByRole('button', { name: /Winner.*8 players/i }).click();
  await recap.locator('summary').click();
  await recap.getByRole('button', { name: 'Copy recap' }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('copied'))).toEqual(await recap.getByTestId('recap-text').textContent());
  await page.keyboard.press('Escape');
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-stats').click();
  await page.getByTestId('stats-profiles').click();
  await expect(page.getByTestId('career-duel')).toContainText('Tournaments together · 1');
  await expect(page.getByTestId('career-profile')).not.toContainText(/Turniere|Karriere|Platz|\{\w+\}/);
});


function seedSeasons(en: boolean) {
  if (sessionStorage.getItem('seasons-ready')) return;
  sessionStorage.setItem('seasons-ready', '1');
  localStorage.setItem('poker-timer-language', en ? 'en' : 'de');
  localStorage.setItem('poker-timer-leagues', JSON.stringify([{
    id: 'club', name: 'Club', activeSeasonId: 'b', createdAt: '2025-01-01', countBestResults: 2,
    seasons: [{ id: 'a', name: '2025', startDate: '2025-01-01', endDate: '2025-12-31' },
      { id: 'b', name: '2026', startDate: '2026-01-01' },
      { id: 'c', name: '2027 Summer Championship International', startDate: '2027-01-01' }],
    pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 7 }] },
  }]));
  const fixtures = [['Al', 'Cy'], ['Cy', 'Al'], ['Al', 'Bo'], ['Bo', 'De'],
    ['Al', 'Bo'], ['Bo', 'Al'], ['Bo', 'Al'], ['Al', 'Bo']];
  localStorage.setItem('poker-timer-gamedays', JSON.stringify(fixtures.map((names, i) => ({
    id: 'g' + i, label: i === 4 ? 'Evening Championship 5' : 'Round ' + (i + 1), leagueId: 'club',
    seasonId: i < 2 ? 'a' : i === 7 ? undefined : 'b', date: (i < 2 ? '2025' : '2026') + '-01-0' + (i + 1),
    currency: i === 5 ? 'USD' : 'EUR', totalPrizePool: 20, totalBuyIns: 20, cashBalance: 0,
    participants: names.map((name, j) => ({ name, place: j + 1, points: j ? 7 : i === 2 ? 12 : 10,
      knockouts: j || i < 2 ? 0 : 1, buyIn: 10, rebuys: 0, addOnCost: 0, payout: j ? 0 : 20, netBalance: j ? -10 : 10 })),
  }))));
}

async function openSeasons(page: Page, en = false) {
  await page.addInitScript(seedSeasons, en);
  await goToSetup(page);
  if (en) await page.locator('[data-tour="leagues"]').click();
  else {
    await page.getByTestId('header-more').click();
    await page.getByTestId('header-menu-league').click();
  }
}

for (const en of [false, true]) {
  test('compare completed seasons on ' + (en ? 'an English laptop' : 'a narrow German phone'), async ({ page }) => {
    await page.setViewportSize(en ? { width: 1280, height: 720 } : { width: 320, height: 568 });
    await openSeasons(page, en);
    const filter = page.getByRole('combobox', { name: en ? 'All Seasons' : 'Alle Saisons' });
    await expect(filter).toHaveValue('b');
    const player = page.getByRole('button', { name: 'Al', exact: true });
    await player.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Al' });
    const toggle = dialog.getByRole('button', { name: en ? 'Compare seasons' : 'Saisonvergleich' });
    await expect(toggle).toBeVisible();
    // The title can already be above the viewport while the switch is still reachable.
    await dialog.evaluate(el => { el.scrollTop = 64; });
    await toggle.press('Enter');
    const panel = dialog.getByTestId('season-comparison');
    const a = panel.getByLabel(en ? 'Season A' : 'Saison A');
    const b = panel.getByLabel(en ? 'Season B' : 'Saison B');
    await expect.soft(dialog.getByRole('heading', { name: 'Al' })).toBeInViewport({ ratio: 1 });
    await expect(a).toHaveValue('a');
    await expect(b).toHaveValue('b');
    const values = (label: string) => panel.getByRole('rowheader', { name: label, exact: true })
      .locator('..').getByRole('cell');
    await expect(values(en ? 'Win Rate' : 'Siegquote')).toHaveText([/50\s*%/, /50\s*%/]);
    await expect(values(en ? 'Wins' : 'Siege')).toHaveText(['1', '2']);
    await expect(values(en ? 'Appearances' : 'Teilnahmen')).toHaveText(['2', '4']);
    await expect(values(en ? 'Points' : 'Punkte')).toHaveText(['17', '20']);
    await expect(values(en ? 'Recorded points' : 'Erfasste Punkte')).toHaveText(['17', '36']);
    await expect(values(en ? 'Current scale' : 'Heutige Skala')).toHaveText(['17', '34']);
    await expect(values(en ? 'Dropped points' : 'Gestrichene Punkte')).toHaveText(['0', '14']);
    await expect(panel.getByTestId('season-delta')).toContainText('+3');
    await expect(panel).toContainText(en ? 'current league rules' : 'aktuellen Ligaregeln');
    await expect(panel).toContainText(en ? 'best 2' : 'besten 2');
    await expect(panel).not.toContainText(/€|EUR|USD|\$|\{\w+\}/);
    const streak = values(en ? 'Longest winning streak' : 'Längste Siegesserie').nth(1);
    await expect(streak).toContainText('Evening Championship 5');
    await expect(streak.locator('time')).toHaveAttribute('datetime', '2026-01-05');
    if (en) await expect(panel).not.toContainText(/Saison|Punkte|Siege|Platz|Spieltag/);
    const size = () => dialog.evaluate(el => el.scrollWidth - el.clientWidth);
    expect(await size()).toBeLessThanOrEqual(1);
    for (const control of [toggle, a, b]) expect(await control.evaluate(el => el.offsetHeight)).toBeGreaterThanOrEqual(44);
    await a.selectOption('b');
    await expect(b).toHaveValue('a');
    await expect(panel.getByTestId('season-delta')).toContainText(/[-−]3/);
    await b.selectOption('c');
    await expect(panel).toContainText(en ? 'Did not play' : 'Nicht teilgenommen');
    await expect(panel.getByTestId('season-delta')).toHaveCount(0);
    expect(await size()).toBeLessThanOrEqual(1);
    if (!en) {
      const missing = panel.getByText('Nicht teilgenommen', { exact: true });
      // Two words on two lines, even in a 320 px viewport with a scrollbar.
      expect(await missing.evaluate(el => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight))).toBeLessThanOrEqual(2);
      await page.setViewportSize({ width: 844, height: 390 });
    }
    await expect(b).toHaveValue('c');
    expect(await size()).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect(filter).toHaveValue('b');
    await expect(player).toBeFocused();
  });
}

test('compare a former player from all seasons without assigning a rank for an absence', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeasons(page);
  const filter = page.getByRole('combobox', { name: 'Alle Saisons' });
  await filter.selectOption('all');
  await page.getByRole('button', { name: 'Cy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cy' });
  await dialog.getByRole('button', { name: 'Saisonvergleich' }).click();
  const panel = dialog.getByTestId('season-comparison');
  await expect(panel).toContainText('Nicht teilgenommen');
  await expect(panel.getByRole('rowheader', { name: 'Rang', exact: true }).locator('..').getByRole('cell')).toHaveText(['2', '—']);
  await expect(panel.getByTestId('season-delta')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Profil', exact: true }).click();
  await expect(dialog.getByTestId('career-profile')).toContainText('Teilnahmen');
  await page.keyboard.press('Escape');
  await expect(filter).toHaveValue('all');
  await page.reload();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
  await expect(filter).toHaveValue('b');
  await expect(page.getByRole('button', { name: 'Cy', exact: true })).toHaveCount(0);
});


test('compare identically named seasons and keep missing game details readable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const seasons = ['one', 'two'].map(id => ({ id, name: 'Liga', startDate: '2026-01-01' }));
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{
      id: 'legacy', name: 'Club', seasons, activeSeasonId: 'two', createdAt: '2026-01-01',
      pointSystem: { entries: [{ place: 1, points: 10 }] },
    }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify(seasons.map(({ id }, index) => ({
      id: 'g' + id, leagueId: 'legacy', seasonId: id, date: index ? '' : '2026-01-02', label: 'Round ' + id,
      totalPrizePool: 20, totalBuyIns: 20, cashBalance: 0,
      participants: ['Al', 'Bo'].map((name, i) => ({ name, place: i + 1,
        points: index ? undefined : i ? 0 : 10, buyIn: 10, rebuys: 0, addOnCost: 0,
        payout: i ? 0 : 20, netBalance: i ? -10 : 10 })),
    }))));
  });
  await goToSetup(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
  await page.getByRole('button', { name: 'Al', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Al' });
  await expect(dialog.getByTestId('career-profile')).toBeVisible();
  expect.soft(await dialog.innerText()).not.toMatch(/NaN|Invalid Date/);
  await dialog.getByRole('button', { name: 'Saisonvergleich' }).click();
  const panel = dialog.getByTestId('season-comparison');
  await expect(panel).toBeVisible();
  const options = await panel.getByLabel('Saison A').getByRole('option').allTextContents();
  expect.soft(new Set(options).size).toBe(2);
  const headers = await panel.getByRole('columnheader').allTextContents();
  expect.soft(headers[1]).not.toBe(headers[2]);
  expect.soft(await panel.innerText()).not.toMatch(/NaN|Invalid Date/);
  await expect(panel.getByRole('rowheader', { name: 'Bester Platz' }).locator('..')).toContainText('Round two');
});

test('compare seasons across currencies while league payments stay separate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeasons(page);
  const currency = page.getByTestId('stats-currency');
  const player = page.getByRole('row').filter({ has: page.getByRole('button', { name: 'Al', exact: true }) });
  await expect(currency).toBeVisible();
  await currency.selectOption('EUR');
  await expect(player).toContainText('30,00 €');
  await expect(player).toContainText('+10,00 €');
  await currency.selectOption('USD');
  await expect(player).toContainText('-10,00 $');
  await expect(player).not.toContainText('€');
  await player.getByRole('button', { name: 'Al', exact: true }).click();
  await page.getByRole('button', { name: 'Saisonvergleich' }).click();
  await expect(page.getByTestId('season-delta')).toContainText('+3');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Finanzen', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Round 6' })).toContainText('20,00 $');
  await expect(page.getByRole('row').filter({ hasText: 'Round 7' })).toHaveCount(0);
  await currency.selectOption('EUR');
  await expect(page.getByRole('row').filter({ hasText: 'Round 7' })).toContainText('20,00 €');
  await expect(page.getByRole('row').filter({ hasText: 'Round 6' })).toHaveCount(0);
});


test('editing a game in the all-seasons view keeps its original season and currency', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeasons(page);
  const scope = page.getByRole('combobox', { name: 'Alle Saisons' });
  await scope.selectOption('all');
  await page.getByRole('button', { name: 'Spieltage', exact: true }).click();
  const dollars = page.getByRole('button', { name: /Round 6/ });
  await dollars.click();
  const edit = page.getByRole('button', { name: 'Bearbeiten', exact: true });
  const save = page.getByRole('button', { name: 'Spieltag speichern' });
  await edit.click();
  await expect(save).toBeVisible();
  expect.soft(await page.getByRole('dialog').innerText()).toContain('$');
  await save.click();
  await expect.soft(dollars).toContainText('20,00 $');
  await page.getByRole('button', { name: /Round 1/ }).click();
  await edit.click();
  await save.click();
  await scope.selectOption('a');
  await expect.soft(page.getByRole('button', { name: /Round 1/ })).toBeVisible();
  await scope.selectOption('b');
  await page.getByRole('button', { name: /Round 3/ }).click();
  await edit.click();
  await save.click();
  await page.getByRole('button', { name: 'Tabelle', exact: true }).click();
  await page.getByRole('button', { name: 'Al', exact: true }).click();
  await page.getByRole('button', { name: 'Saisonvergleich' }).click();
  const recorded = page.getByRole('rowheader', { name: 'Erfasste Punkte' }).locator('..');
  await expect(recorded.getByRole('cell')).toHaveText(['17', '36']);
});
