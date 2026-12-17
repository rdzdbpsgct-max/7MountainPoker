import { test, expect, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

// Deliberately use a browser locale that differs from the app language.
test.use({ locale: 'de-DE', viewport: { width: 390, height: 844 } });

async function english(page: Page) {
  await page.addInitScript(() => localStorage.setItem('poker-timer-language', 'en'));
  await goToSetup(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
}

async function checkText(page: Page) {
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/\b(Spieler|Turnier|Zurück|Hilfe|Einstellungen|Schnellstart|Turnierleitung|Tische|Kasse|Weiß|Grün|Schwarz|Schließen|Anmeldung|Datensicherung|Spieltag|Vorlagen)\b/);
  expect(text).not.toMatch(/\b(?:app|setup|desk|home|final|help|display|backup)\.[a-zA-Z]+|\{\w+\}/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test('English setup, preset colours and switching back without reloading', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await english(page);
  for (const index of [0, 1, 3, 2]) {
    await page.getByTestId('setup-tab-' + index).click();
    await checkText(page);
  }
  const chips = page.locator('#setup-chips');
  await chips.locator('button').first().click();
  await page.getByText('Enable Chip Values', { exact: true }).click();
  await expect(chips).toContainText('White');
  await expect(chips).toContainText('Green');
  await checkText(page);
  await page.getByTitle('Deutsch', { exact: true }).click();
  await expect(chips).toContainText('Weiß');
  await page.getByTitle('English', { exact: true }).click();
  await expect(chips).toContainText('White');
});

test('English guide, search, FAQ and shortcuts on a phone', async ({ page }) => {
  await english(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-help').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Search...').fill('monthly league');
  await dialog.getByText('Monthly league and season final', { exact: true }).click();
  await expect(dialog).toContainText('€1.05');
  await checkText(page);
  await dialog.getByText('FAQ', { exact: true }).click();
  await dialog.getByText('What changes when I switch language?').click();
  await expect(dialog).toContainText('decimal point');
  await dialog.getByText('Shortcuts', { exact: true }).click();
  await expect(dialog).toContainText('Switch TV screens');
});

test('English cashier, errors and director tabs', async ({ page }) => {
  await english(page);
  await page.getByTestId('quick-start-toggle-turbo').click();
  const players = page.getByRole('spinbutton', { name: 'Players', exact: true });
  await players.fill('24');
  await players.blur();
  await page.getByTestId('quick-start-go-turbo').click();
  const seats = page.getByRole('dialog');
  await expect(seats.getByText('Player 24', { exact: true })).toBeVisible();
  await seats.getByRole('button', { name: 'Start Tournament' }).click();
  await page.getByRole('button', { name: 'Tournament director', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tournament director' });
  await dialog.getByLabel('Amount').fill('0.567');
  await expect(dialog.getByRole('alert')).toContainText('two decimal places');
  await dialog.getByLabel('Amount').fill('0.60');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(dialog.getByText(/Expected cash/)).toContainText('0.60');
  for (const name of ['Registration', 'Tables', 'Rules', 'Ledger']) {
    await dialog.getByRole('button', { name, exact: true }).click();
    await checkText(page);
  }
});

test('English local TV shows translated controls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await english(page);
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  await expect(page.getByTestId('play-pause')).toBeVisible();
  const popup = page.waitForEvent('popup');
  await page.keyboard.press('t');
  const tv = await popup;
  await expect(tv.getByTestId('display-root')).toBeVisible();
  await expect(tv.getByTestId('display-rotation-toggle')).toHaveAttribute('aria-label', 'Pause rotation');
  await checkText(tv);
  await tv.setViewportSize({ width: 320, height: 568 });
  const next = tv.getByRole('button', { name: 'Next display page' });
  await expect(next).toBeInViewport({ ratio: 0.99 });
  await next.click();
  await expect(tv.getByRole('button', { name: 'Exit TV Mode (T)' })).toBeInViewport({ ratio: 0.99 });
  await expect(tv.getByTestId('tv-time')).toBeInViewport({ ratio: 0.99 });
  await expect(tv.getByTestId('tv-blinds')).toBeInViewport({ ratio: 0.99 });
  await tv.close();
});

test('English league and season final in a phone viewport', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{ id: 'club', name: 'Club', qualificationSpots: 2,
      createdAt: '2026-01-01', pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 6 }] } }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify([{ id: 'day', leagueId: 'club', date: '2026-01-02',
      currency: 'USD', totalPrizePool: 30, totalBuyIns: 30, cashBalance: 0, participants: ['Alpha','Beta','Gamma'].map((name,i) => ({
        name, place: i+1, points: 0, buyIn: 10, rebuys: 0, addOnCost: 0, payout: i ? 0 : 30, netBalance: i ? -10 : 20 })) }]));
  });
  await english(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
  await page.locator('summary').filter({ hasText: 'Season final' }).click();
  await page.getByLabel('Contribution per appearance').fill('0.35');
  await expect(page.getByText(/1\.05 USD/)).toBeVisible();
  await checkText(page);
});
