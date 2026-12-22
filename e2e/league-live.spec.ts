import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { completeWizard } from './helpers';

async function startLeague(page: Page) {
  // 6 players via wizard
  await completeWizard(page);

  // League mode → create league
  await page.locator('[data-tour="leagues"]').first().click();
  const createLeagueButton = page.locator('button:has-text("Neue Liga"), button:has-text("New League")').first();
  await expect(createLeagueButton).toBeVisible({ timeout: 8000 });
  await createLeagueButton.click();
  const modal = page.locator('.fixed.inset-0.z-50');
  await expect(modal).toBeVisible({ timeout: 5000 });
  await modal.locator('input').first().fill(`Jahresliga ${Date.now()}`);
  await modal.locator('button').last().click();

  // Quick start a league tournament
  const quickStartButton = page.locator('button:has-text("Schnellstart"), button:has-text("Quick Start")').first();
  await expect(quickStartButton).toBeVisible({ timeout: 10000 });
  await quickStartButton.click();
  await expect(page.locator('.font-mono.font-bold.tabular-nums').first()).toBeVisible({ timeout: 15000 });
}

test.describe('League live table', () => {
  test('elimination updates the league table live during the tournament', async ({ page }) => {
    await startLeague(page);
    // Live league button is available for league tournaments
    const liveButton = page.getByTestId('league-live-button');
    await expect(liveButton).toBeVisible({ timeout: 5000 });

    // Eliminate the first player
    const eliminateButton = page.locator('button:has-text("Raus")').first();
    await expect(eliminateButton).toBeVisible({ timeout: 5000 });
    await eliminateButton.click();

    // Open live table
    await liveButton.click();
    const dialog = page.getByRole('dialog', { name: 'Liga-Tabelle live' });
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(dialog.getByText('Live', { exact: true })).toBeVisible();

    // 6 players: first out finishes 6th, the other 5 are still in play
    await expect(dialog.getByText('Platz 6')).toHaveCount(1);
    await expect(dialog.getByText('im Spiel')).toHaveCount(5);
    // All players are new in this league (first game day)
    await expect(dialog.getByText('Neu', { exact: true })).toHaveCount(6);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    for (let i = 0; i < 4; i++) await eliminateButton.click();
    await page.getByRole('button', { name: 'Turnier abschließen' }).click();
    await expect(page.getByTestId('finished-tab-settle')).toBeVisible();
    await page.waitForTimeout(700);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.reload();
    await expect(page.getByTestId('header-backup')).toBeVisible();
    await page.reload();
    await page.getByTestId('header-backup').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
    const { stores } = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(stores.history).toHaveLength(1);
    expect(stores.gameDays).toHaveLength(1);
    expect(stores.gameDays[0].tournamentResultId).toBe(stores.history[0].id);
    expect(stores.checkpoint).toBeNull();
  });

  test('a failed league finish retries once with one payment and one game day after two reloads', async ({ page, context }) => {
    await startLeague(page);
    const id = (key: string) => page.getByTestId(key);
    await page.getByRole('button', { name: 'Turnierleitung', exact: true }).click();
    const desk = page.getByRole('dialog', { name: 'Turnierleitung' });
    await desk.getByLabel('Betrag').fill('1');
    await desk.getByRole('button', { name: 'Buchen', exact: true }).click();
    await expect(desk.getByText('Beleg drucken')).toHaveCount(1);
    await desk.getByRole('button', { name: 'Schließen' }).click();
    const out = page.getByText('Raus', { exact: true });
    for (let i = 0; i < 4; i++) await out.first().click();
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        const request = put.apply(this, args);
        if (this.name === 'gameDays') {
          IDBObjectStore.prototype.put = put;
          this.transaction.abort();
        }
        return request;
      };
    });
    await out.first().click();
    await page.getByRole('button', { name: 'Turnier abschließen' }).click();
    const retry = page.getByRole('button', { name: 'Erneut versuchen', exact: true });
    await expect(retry).toBeVisible();
    await expect(id('result-back')).toBeDisabled();
    const other = await context.newPage();
    await other.goto('/');
    await expect(other.getByTestId('another-window')).toBeVisible();
    await retry.click();
    await expect(id('result-back')).toBeEnabled();
    await id('result-back').click();
    for (let n = 0; n < 2; n++) {
      await expect(id('header-backup')).toBeVisible();
      await page.reload();
      await expect(id('header-backup')).toBeVisible();
      await expect(page.getByText('Turnier fortsetzen', { exact: true })).toHaveCount(0);
    }
    await id('header-backup').click();
    const [download] = await Promise.all([page.waitForEvent('download'), id('backup-export').click()]);
    const { stores } = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(stores.checkpoint).toBeNull();
    expect(stores.history).toHaveLength(1);
    expect(stores.history[0].desk.rows).toMatchObject([{ amount: 100 }]);
    expect(stores.gameDays).toMatchObject([{ tournamentResultId: stores.history[0].id }]);
    await expect(other.getByTestId('another-window')).toBeVisible();
    await other.close();
  });
});
