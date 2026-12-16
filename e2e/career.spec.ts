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
